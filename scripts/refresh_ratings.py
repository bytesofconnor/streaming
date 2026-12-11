#!/usr/bin/env python3
"""Join real ratings onto titles we already know.

IMDb average and vote count come from the public non-commercial dataset
https://datasets.imdbws.com/title.ratings.tsv.gz, matched on the IMDb id.

Rotten Tomatoes and Metacritic come from Wikidata P444 when qualifier P447 is
Q105584 or Q150248. The point-in-time qualifier P585 is stored. A Rotten
Tomatoes value is kept only when it is a percent or a score out of 100. A
7.9/10 average is not turned into a percent. If two different scores share the
latest date, neither is stored.

OMDb is consulted only when OMDB_API_KEY is set, and only for a score the
other two sources did not provide.
"""

from __future__ import annotations

import gzip
import io
import json
import os
import re
import time
import urllib.parse
import urllib.request
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

from wd_query import batches, quote_ids, sparql

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "ratings" / "ratings.json"
RELEASES = ROOT / "data" / "releases" / "new-releases.json"
IMDB_URL = "https://datasets.imdbws.com/title.ratings.tsv.gz"
RT = "http://www.wikidata.org/entity/Q105584"
MC = "http://www.wikidata.org/entity/Q150248"
VSEE = "https://watchonvseebox.com/api/v1/"


def captured_day() -> str:
    return datetime.now(ZoneInfo("America/Chicago")).date().isoformat()


def load_films() -> dict[str, dict]:
    films = {}
    awards = json.loads((ROOT / "data" / "awards" / "awards.json").read_text())
    graph = json.loads((ROOT / "data" / "graph" / "graph.json").read_text())
    for film in awards["films"] + graph["titles"]:
        films[film["id"]] = film
    return films


def extra_imdb_ids() -> set[str]:
    found = set()
    if RELEASES.exists():
        doc = json.loads(RELEASES.read_text())
        for title in doc.get("titles") or []:
            if title.get("imdbId"):
                found.add(title["imdbId"])
    req_headers = {"User-Agent": "StreamCity/1.0 (ratings refresh)", "Accept": "application/json"}
    for path in ("titles?type=movie&sort=popular&per_page=48", "titles?type=show&sort=popular&per_page=48"):
        try:
            request = urllib.request.Request(VSEE + path, headers=req_headers)
            with urllib.request.urlopen(request, timeout=40) as response:
                payload = json.load(response)
        except Exception as exc:  # noqa: BLE001
            print("popular list skipped", path, exc, flush=True)
            continue
        for row in payload.get("results") or []:
            link = ((row.get("links") or {}).get("imdb") or "")
            match = re.search(r"tt\d+", link)
            if match:
                found.add(match.group(0))
    return found


def download_imdb() -> dict[str, tuple[float, int]]:
    request = urllib.request.Request(IMDB_URL, headers={"User-Agent": "StreamCity/1.0 (ratings refresh)"})
    with urllib.request.urlopen(request, timeout=120) as response:
        blob = response.read()
    table = {}
    with gzip.GzipFile(fileobj=io.BytesIO(blob)) as handle:
        text = handle.read().decode("utf-8").splitlines()
    header = text[0].split("\t")
    if header[:3] != ["tconst", "averageRating", "numVotes"]:
        raise SystemExit(f"Unexpected IMDb header: {header}")
    for line in text[1:]:
        tconst, rating, votes = line.split("\t")
        table[tconst] = (float(rating), int(votes))
    return table


def parse_percent(raw: str) -> int | None:
    match = re.fullmatch(r"(\d{1,3})%", raw.strip()) or re.fullmatch(r"(\d{1,3})/100", raw.strip())
    if not match:
        return None
    value = int(match.group(1))
    if 0 <= value <= 100:
        return value
    return None


def parse_metacritic(raw: str) -> int | None:
    text = raw.strip()
    match = re.fullmatch(r"(\d{1,3})/100", text) or re.fullmatch(r"(\d{1,3})", text)
    if not match:
        return None
    value = int(match.group(1))
    if 0 <= value <= 100:
        return value
    return None


def choose(options: list[tuple[int, str | None]]) -> tuple[int, str | None] | None:
    if not options:
        return None
    dated = [item for item in options if item[1]]
    pool = dated or options
    pool.sort(key=lambda item: item[1] or "", reverse=True)
    latest = pool[0][1]
    same = [item for item in pool if item[1] == latest]
    values = {item[0] for item in same}
    if len(values) != 1:
        return None
    return same[0]


def wikidata_scores(imdb_ids: list[str]) -> dict[str, dict]:
    grouped: dict[str, dict[str, list[tuple[int, str | None]]]] = {}
    qids: dict[str, str] = {}
    total = (len(imdb_ids) + 39) // 40
    for index, chunk in enumerate(batches(sorted(set(imdb_ids)), 40), start=1):
        query = f"""
        SELECT ?imdb ?item ?score ?reviewer ?pit WHERE {{
          VALUES ?imdb {{ {quote_ids(chunk)} }}
          ?item wdt:P345 ?imdb .
          ?item p:P444 ?stmt .
          ?stmt ps:P444 ?score .
          ?stmt pq:P447 ?reviewer .
          FILTER(?reviewer IN (wd:Q105584, wd:Q150248))
          OPTIONAL {{ ?stmt pq:P585 ?pit }}
        }}
        """
        print("wikidata scores", index, "of", total, flush=True)
        for row in sparql(query):
            imdb = row["imdb"]["value"]
            qids[imdb] = row["item"]["value"].rsplit("/", 1)[-1]
            reviewer = row["reviewer"]["value"]
            raw = row["score"]["value"]
            pit = row.get("pit", {}).get("value")
            reviewed = pit[:10] if pit else None
            parsed = parse_percent(raw) if reviewer == RT else parse_metacritic(raw)
            if parsed is None:
                continue
            slot = "rottenTomatoes" if reviewer == RT else "metacritic"
            grouped.setdefault(imdb, {}).setdefault(slot, []).append((parsed, reviewed))
        time.sleep(0.8)
    chosen = {}
    for imdb, slots in grouped.items():
        record = {"wikidataId": qids.get(imdb)}
        for slot, options in slots.items():
            best = choose(options)
            if best:
                record[slot] = {"value": best[0], "reviewedAt": best[1]}
        if "rottenTomatoes" in record or "metacritic" in record:
            chosen[imdb] = record
    return chosen


def omdb_fill(imdb: str, key: str) -> dict:
    url = f"https://www.omdbapi.com/?i={imdb}&apikey={urllib.parse.quote(key)}"
    request = urllib.request.Request(url, headers={"User-Agent": "StreamCity/1.0 (ratings refresh)"})
    with urllib.request.urlopen(request, timeout=30) as response:
        payload = json.load(response)
    if payload.get("Response") == "False":
        return {}
    filled = {}
    rating = payload.get("imdbRating")
    votes = str(payload.get("imdbVotes") or "").replace(",", "")
    if re.fullmatch(r"\d+(\.\d)?", str(rating)) and votes.isdigit():
        value = float(rating)
        if 0 <= value <= 10:
            filled["imdb"] = {"value": value, "votes": int(votes)}
    for item in payload.get("Ratings") or []:
        source = item.get("Source")
        raw = item.get("Value") or ""
        if source == "Rotten Tomatoes":
            parsed = parse_percent(raw)
            if parsed is not None:
                filled["rottenTomatoes"] = {"value": parsed, "reviewedAt": None}
        elif source == "Metacritic":
            parsed = parse_metacritic(raw)
            if parsed is not None:
                filled["metacritic"] = {"value": parsed, "reviewedAt": None}
    metascore = payload.get("Metascore")
    if "metacritic" not in filled and isinstance(metascore, str) and metascore.isdigit():
        parsed = parse_metacritic(metascore)
        if parsed is not None:
            filled["metacritic"] = {"value": parsed, "reviewedAt": None}
    return filled


def main() -> None:
    day = captured_day()
    films = load_films()
    imdb_to_films: dict[str, list[str]] = {}
    for film_id, film in films.items():
        imdb = film.get("imdbId")
        if isinstance(imdb, str) and imdb.startswith("tt"):
            imdb_to_films.setdefault(imdb, []).append(film_id)
            if film.get("wikidataId"):
                pass
    wanted = set(imdb_to_films)
    wanted.update(extra_imdb_ids())
    print("imdb ids", len(wanted), flush=True)
    table = download_imdb()
    print("imdb dataset rows", len(table), flush=True)
    wiki = wikidata_scores(sorted(wanted))
    print("wikidata scored", len(wiki), flush=True)
    omdb_key = os.environ.get("OMDB_API_KEY", "").strip()
    by_imdb = {}
    omdb_used = 0
    for imdb in sorted(wanted):
        record = {"imdbId": imdb}
        qid = None
        for film_id in imdb_to_films.get(imdb, []):
            qid = films[film_id].get("wikidataId") or qid
        if wiki.get(imdb, {}).get("wikidataId"):
            qid = wiki[imdb]["wikidataId"]
        if qid:
            record["wikidataId"] = qid
        if imdb in table:
            value, votes = table[imdb]
            if 0 <= value <= 10 and votes >= 0:
                record["imdb"] = {
                    "value": value,
                    "votes": votes,
                    "source": "imdb-dataset",
                    "sourceUrl": IMDB_URL,
                    "capturedAt": day,
                }
        for slot in ("rottenTomatoes", "metacritic"):
            picked = (wiki.get(imdb) or {}).get(slot)
            if not picked:
                continue
            record[slot] = {
                "value": picked["value"],
                "source": "wikidata",
                "sourceUrl": f"https://www.wikidata.org/wiki/{qid}" if qid else "https://www.wikidata.org/",
                "capturedAt": day,
                "reviewedAt": picked.get("reviewedAt"),
            }
        missing = [slot for slot in ("imdb", "rottenTomatoes", "metacritic") if slot not in record]
        if omdb_key and missing:
            try:
                filled = omdb_fill(imdb, omdb_key)
            except Exception as exc:  # noqa: BLE001
                print("omdb miss", imdb, exc, flush=True)
                filled = {}
            time.sleep(0.2)
            for slot in missing:
                if slot not in filled:
                    continue
                omdb_used += 1
                record[slot] = {
                    **filled[slot],
                    "source": "omdb",
                    "sourceUrl": "https://www.omdbapi.com/",
                    "capturedAt": day,
                }
        if any(slot in record for slot in ("imdb", "rottenTomatoes", "metacritic")):
            by_imdb[imdb] = record
    dataset_imdb = 0
    dataset_rt = 0
    dataset_mc = 0
    for film in films.values():
        record = by_imdb.get(film.get("imdbId") or "")
        if not record:
            continue
        dataset_imdb += "imdb" in record
        dataset_rt += "rottenTomatoes" in record
        dataset_mc += "metacritic" in record
    notes = [
        "IMDb averageRating and numVotes are copied from title.ratings.tsv.gz and joined on the IMDb id.",
        "Rotten Tomatoes (P447 Q105584) and Metacritic (P447 Q150248) are Wikidata P444 values. Only a percent or a score out of 100 is stored. The latest P585 point-in-time wins. A conflicting pair on that date is dropped.",
        "A Rotten Tomatoes score written as 7.9/10 is not converted into a percent.",
        "OMDb was not called." if not omdb_key else "OMDb filled gaps only, because OMDB_API_KEY was set.",
        "Titles with no score are absent. Nothing in this file is estimated.",
    ]
    doc = {
        "version": 1,
        "generatedAt": day + "T00:00:00-06:00",
        "notes": notes,
        "coverage": {
            "datasetTitles": len(films),
            "datasetWithImdbRating": dataset_imdb,
            "datasetWithRottenTomatoes": dataset_rt,
            "datasetWithMetacritic": dataset_mc,
        },
        "byImdb": by_imdb,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(doc, ensure_ascii=False) + "\n")
    print(
        "wrote",
        len(by_imdb),
        "ratings;",
        "dataset",
        len(films),
        "imdb",
        dataset_imdb,
        "rt",
        dataset_rt,
        "mc",
        dataset_mc,
        "omdb fills",
        omdb_used,
        flush=True,
    )


if __name__ == "__main__":
    main()
