"""Copy English Wikipedia REST summaries for films that appear on cards.

The extract is the Wikipedia page-summary text, reached through the Wikidata
enwiki sitelink. Nothing here is rewritten or estimated.
"""

from __future__ import annotations

import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from wd_query import batches, sparql  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "synopses" / "synopses.json"
UA = "StreamCity/1.0 (https://github.com/bytesofconnor/streaming; film synopses)"
CAPTURED = time.strftime("%Y-%m-%d", time.gmtime())


def load_json(path: Path) -> dict:
    return json.loads(path.read_text())


def wanted_qids() -> list[str]:
    awards = load_json(ROOT / "data" / "awards" / "awards.json")
    matches = load_json(ROOT / "data" / "catalog" / "matches.json")
    releases = load_json(ROOT / "data" / "releases" / "new-releases.json")
    on_box = {row["filmId"] for row in matches["matches"] if row.get("checked") and row.get("onVsee")}
    qids: set[str] = set()
    for film in awards["films"]:
        qid = film.get("wikidataId")
        if film.get("id") in on_box and isinstance(qid, str) and qid.startswith("Q"):
            qids.add(qid)
    for title in releases["titles"]:
        qid = title.get("wikidataId")
        if isinstance(qid, str) and qid.startswith("Q"):
            qids.add(qid)
    return sorted(qids, key=lambda item: int(item[1:]))


def sitelinks(qids: list[str]) -> dict[str, str]:
    found: dict[str, str] = {}
    for batch in batches(qids, 60):
        values = " ".join(f"wd:{qid}" for qid in batch)
        query = f"""
SELECT ?item ?title WHERE {{
  VALUES ?item {{ {values} }}
  ?article schema:about ?item ;
           schema:isPartOf <https://en.wikipedia.org/> ;
           schema:name ?title .
}}
"""
        for row in sparql(query):
            qid = row["item"]["value"].rsplit("/", 1)[-1]
            found[qid] = row["title"]["value"]
        time.sleep(0.4)
    return found


def summary(title: str) -> dict | None:
    url = "https://en.wikipedia.org/api/rest_v1/page/summary/" + urllib.parse.quote(title, safe="")
    request = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
    last = "no attempt"
    for attempt in range(4):
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                payload = json.load(response)
            if payload.get("type") == "disambiguation":
                return None
            extract = " ".join(str(payload.get("extract") or "").split())
            page = ((payload.get("content_urls") or {}).get("desktop") or {}).get("page")
            if not extract or not isinstance(page, str) or not page.startswith("https://en.wikipedia.org/"):
                return None
            return {"extract": extract, "url": page}
        except urllib.error.HTTPError as exc:
            last = f"HTTP {exc.code}"
            if exc.code == 404:
                return None
            time.sleep(min(40, 5 * (attempt + 1)))
        except Exception as exc:  # noqa: BLE001 - public endpoint
            last = str(exc)
            time.sleep(min(40, 5 * (attempt + 1)))
    print(f"skip {title}: {last}", file=sys.stderr)
    return None


def main() -> None:
    qids = wanted_qids()
    print(f"requesting {len(qids)} films", flush=True)
    links = sitelinks(qids)
    print(f"sitelinks {len(links)}", flush=True)
    by_qid: dict[str, dict] = {}
    if OUT.exists():
        previous = json.loads(OUT.read_text())
        for qid, row in (previous.get("byQid") or {}).items():
            if qid in links and row.get("extract") and row.get("source") == "wikipedia-rest-summary":
                by_qid[qid] = row
        print(f"resumed {len(by_qid)} extracts", flush=True)
    missing = {qid: title for qid, title in links.items() if qid not in by_qid}
    done = 0
    with ThreadPoolExecutor(max_workers=2) as pool:
        futures = {pool.submit(summary, title): qid for qid, title in missing.items()}
        for future in as_completed(futures):
            qid = futures[future]
            done += 1
            row = future.result()
            if row:
                by_qid[qid] = {
                    "qid": qid,
                    "title": links[qid],
                    "extract": row["extract"],
                    "url": row["url"],
                    "source": "wikipedia-rest-summary",
                    "capturedAt": CAPTURED,
                }
            if done % 50 == 0 or done == len(missing):
                print(f"summaries {done}/{len(missing)} kept {len(by_qid)}", flush=True)
    document = {
        "version": 1,
        "generatedAt": CAPTURED,
        "notes": [
            "English Wikipedia REST page summary, joined through the Wikidata enwiki sitelink. The extract is copied, not rewritten.",
        ],
        "source": "https://en.wikipedia.org/api/rest_v1/page/summary/",
        "coverage": {
            "requested": len(qids),
            "withSitelink": len(links),
            "withExtract": len(by_qid),
        },
        "byQid": dict(sorted(by_qid.items(), key=lambda item: int(item[0][1:]))),
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(document, ensure_ascii=False, indent=2) + "\n")
    print(
        f"wrote {document['coverage']['withExtract']} extracts "
        f"of {document['coverage']['requested']} requested "
        f"({document['coverage']['withSitelink']} sitelinks)",
        flush=True,
    )


if __name__ == "__main__":
    main()
