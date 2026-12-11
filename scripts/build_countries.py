#!/usr/bin/env python3
"""Sourced countries for every on-vSeeBox title.

Made-in is a production country. Set-in is a narrative location rolled up to
one modern country. Filmed-in (Wikidata P915) is stored separately and is not
made-in. Nothing is inferred from language or the title string.

Order for made-in:
  1. Wikidata P495, or a city/region on that statement walked through P17 or P131.
     A historical state is kept only when P1366 names one successor.
  2. English Wikipedia infobox country parameter.
  3. The vSeeBox `countries` field already used by the catalog pipeline.
     The title payload has no region field. SU and other non-ISO codes are dropped.

Set-in is Wikidata P840 only, with the same country walk. Gaps are left for
the reviewed Wikipedia-text labels in data/countries/ai-labels.json.
"""

from __future__ import annotations

import hashlib
import html
import importlib.util
import json
import re
import time
import urllib.parse
import urllib.request
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys_path = ROOT / "scripts"
spec = importlib.util.spec_from_file_location("build_metadata", sys_path / "build_metadata.py")
bm = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bm)

MATCHES_PATH = ROOT / "data" / "catalog" / "matches.json"
GRAPH_PATH = ROOT / "data" / "graph" / "graph.json"
AWARDS_PATH = ROOT / "data" / "awards" / "awards.json"
META_PATH = ROOT / "data" / "catalog" / "metadata.json"
DETAILS_PATH = ROOT / "data" / "catalog" / "details.json"
OUT_DIR = ROOT / "data" / "countries"
CACHE = Path("/tmp/stream-city-countries")
UA = {
    "User-Agent": "StreamCity/1.0 (https://github.com/bytesofconnor/streaming; country labels)",
    "Accept": "application/json",
}
WIKI_UA = {
    "User-Agent": "StreamCity/1.0 (https://github.com/bytesofconnor/streaming; country labels) python-urllib",
    "Accept": "application/json",
}
SKIP_ISO = {"SU", "YU", "CS", "DD", "BU", "RH", "XI", "UK"}
FILM_TYPES = set(bm.FILM_TYPES)
SHOW_TYPES = set(bm.SHOW_TYPES) | {"Q1259759"}
SETTING_CUES = re.compile(
    r"\b(set in|takes place|set primarily|set mainly|set mostly|story is set|film is set|series is set|miniseries is set)\b",
    re.I,
)


def get_json(url: str, headers: dict, pause: float = 0.05, attempts: int = 5):
    CACHE.mkdir(parents=True, exist_ok=True)
    key = hashlib.sha256(url.encode()).hexdigest()
    path = CACHE / "http" / f"{key}.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists() and path.stat().st_size > 2:
        return json.loads(path.read_text())
    delay = 1.5
    last = None
    for _ in range(attempts):
        try:
            req = urllib.request.Request(url, headers=headers)
            with urllib.request.urlopen(req, timeout=90) as res:
                data = json.loads(res.read().decode())
            if isinstance(data, dict) and data.get("error"):
                raise RuntimeError(str(data["error"])[:300])
            path.write_text(json.dumps(data))
            if pause:
                time.sleep(pause)
            return data
        except Exception as exc:  # noqa: BLE001
            last = exc
            time.sleep(delay)
            delay = min(delay * 2, 20)
    raise RuntimeError(last)


def slim(ent: dict) -> dict:
    claims = ent.get("claims") or {}
    keep = {}
    for pid in ("P31", "P495", "P840", "P915", "P577", "P345", "P17", "P131", "P1366", "P297"):
        if pid in claims:
            keep[pid] = claims[pid]
    label = ((ent.get("labels") or {}).get("en") or {}).get("value")
    wiki = (ent.get("sitelinks") or {}).get("enwiki") or {}
    out = {"id": ent.get("id"), "claims": keep}
    if label:
        out["labels"] = {"en": {"value": label}}
    if wiki.get("title"):
        out["sitelinks"] = {"enwiki": {"title": wiki["title"]}}
    return out


def fetch_entities(qids: list[str]) -> dict[str, dict]:
    found = {}
    entity_dir = CACHE / "entities"
    entity_dir.mkdir(parents=True, exist_ok=True)
    missing = []
    for qid in dict.fromkeys(q for q in qids if q and str(q).startswith("Q")):
        path = entity_dir / f"{qid}.json"
        if path.exists() and path.stat().st_size > 2:
            found[qid] = json.loads(path.read_text())
        else:
            missing.append(qid)
    print(f"entities cached {len(found)} to fetch {len(missing)}", flush=True)
    for index in range(0, len(missing), 40):
        batch = missing[index : index + 40]
        url = "https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode({
            "action": "wbgetentities",
            "ids": "|".join(batch),
            "props": "claims|labels|sitelinks",
            "languages": "en",
            "sitefilter": "enwiki",
            "format": "json",
        })
        data = get_json(url, UA, pause=0.08)
        for qid in batch:
            ent = (data.get("entities") or {}).get(qid) or {}
            if ent.get("missing") or ent.get("id") != qid:
                stored = {"id": qid, "missing": True, "claims": {}}
            else:
                stored = slim(ent)
            (entity_dir / f"{qid}.json").write_text(json.dumps(stored))
            found[qid] = stored
        print(f"  fetched {min(index + 40, len(missing))}/{len(missing)}", flush=True)
    return found


def load_lookup(path: Path, key: str) -> dict:
    if not path.exists():
        return {}
    doc = json.loads(path.read_text())
    rows = doc.get(key) or doc.get("titles") or doc.get("films") or []
    if isinstance(rows, dict):
        return rows
    return {row["id"]: row for row in rows if row.get("id")}


def imdb_of(match: dict, *sources: dict) -> str | None:
    key = match.get("matchKey") or ""
    found = re.search(r"tt\d+", key)
    if found:
        return found.group(0)
    for source in sources:
        row = source.get(match["filmId"]) or {}
        imdb = row.get("imdbId")
        if isinstance(imdb, str) and imdb.startswith("tt"):
            return imdb
    return None


def existing_qid(match: dict, *sources: dict) -> str | None:
    if str(match["filmId"]).startswith("Q"):
        return match["filmId"]
    for source in sources:
        row = source.get(match["filmId"]) or {}
        qid = row.get("wikidataId")
        if isinstance(qid, str) and qid.startswith("Q"):
            return qid
    return None


def ids_of(ent: dict, pid: str) -> list[str]:
    return [qid for _, qid in bm.entity_ids(ent, pid)]


def successor_ids(ent: dict) -> list[str]:
    """Every non-deprecated P1366 value. A preferred rank does not hide the others."""
    found = []
    for claim in ((ent or {}).get("claims") or {}).get("P1366") or []:
        if claim.get("rank") == "deprecated":
            continue
        if (claim.get("mainsnak") or {}).get("snaktype") != "value":
            continue
        value = (claim.get("mainsnak") or {}).get("datavalue", {}).get("value")
        if isinstance(value, dict) and str(value.get("id", "")).startswith("Q"):
            found.append(value["id"])
    return list(dict.fromkeys(found))


def expand_places(seeds: list[str], entities: dict[str, dict]) -> None:
    frontier = [qid for qid in dict.fromkeys(seeds) if qid]
    for hop in range(6):
        missing = [qid for qid in frontier if qid not in entities or entities[qid].get("missing")]
        if missing:
            entities.update(fetch_entities(missing))
        nxt = []
        for qid in frontier:
            ent = entities.get(qid) or {}
            if ent.get("missing"):
                continue
            for pid in ("P17", "P131", "P1366"):
                nxt.extend(ids_of(ent, pid)[:6])
        frontier = [qid for qid in dict.fromkeys(nxt) if qid not in entities]
        print(f"  place hop {hop} next {len(frontier)}", flush=True)
        if not frontier:
            break


def country_of(qid: str, entities: dict[str, dict], depth: int = 0, seen: set | None = None):
    if not qid or depth > 6:
        return None
    seen = set(seen or ())
    if qid in seen:
        return None
    seen.add(qid)
    ent = entities.get(qid)
    if not ent or ent.get("missing"):
        return None
    if bm.is_modern_country(ent):
        iso = bm.iso_of(ent)
        if not iso or iso in SKIP_ISO:
            return None
        return {"qid": qid, "name": bm.label_of(ent) or qid, "iso2": iso, "via": None}
    parents = ids_of(ent, "P17")
    if len(parents) == 1:
        found = country_of(parents[0], entities, depth + 1, seen)
        if found:
            found["via"] = found.get("via") or "wikidata:P17"
            return found
        return None
    if len(parents) > 1:
        return None
    for parent in ids_of(ent, "P131")[:4]:
        found = country_of(parent, entities, depth + 1, seen)
        if found:
            found["via"] = found.get("via") or "wikidata:P131"
            return found
    if bm.p31(ent) & bm.HISTORICAL:
        successors = successor_ids(ent)
        if len(successors) == 1:
            found = country_of(successors[0], entities, depth + 1, seen)
            if found:
                found["via"] = found.get("via") or "wikidata:P1366"
                return found
    return None


def historical_tag(qid: str, entities: dict, source: str) -> dict | None:
    """A historical state we refuse to copy onto one modern country."""
    if country_of(qid, entities):
        return None
    ent = entities.get(qid)
    if not ent or ent.get("missing"):
        return None
    if not (bm.p31(ent) & bm.HISTORICAL) or bm.is_modern_country(ent):
        return None
    name = bm.label_of(ent)
    if not name:
        return None
    return {"qid": qid, "name": name, "source": source}


def value_of(place_qid: str, entities: dict, source: str) -> dict | None:
    found = country_of(place_qid, entities)
    if not found:
        return None
    ent = entities.get(place_qid) or {}
    place_name = bm.label_of(ent) if ent and not ent.get("missing") else None
    tag = {
        "iso2": found["iso2"],
        "name": found["name"],
        "qid": found["qid"],
        "source": source,
        "place": place_name if place_name and place_qid != found["qid"] else None,
        "placeQid": place_qid if place_qid != found["qid"] else None,
        "rollup": found.get("via"),
    }
    return tag


def dedupe_historical(tags: list[dict]) -> list[dict]:
    kept = []
    seen = set()
    for tag in tags:
        if not tag or tag["qid"] in seen:
            continue
        seen.add(tag["qid"])
        kept.append(tag)
    kept.sort(key=lambda tag: tag["name"])
    return kept


def dedupe(tags: list[dict]) -> list[dict]:
    kept = []
    seen = set()
    for tag in tags:
        if not tag or tag["iso2"] in seen:
            continue
        seen.add(tag["iso2"])
        kept.append(tag)
    kept.sort(key=lambda tag: tag["name"])
    return kept


def strip_templates(text: str) -> str:
    out = []
    i = 0
    while i < len(text):
        if text.startswith("{{", i):
            depth = 1
            j = i + 2
            while j < len(text) and depth:
                if text.startswith("{{", j):
                    depth += 1
                    j += 2
                elif text.startswith("}}", j):
                    depth -= 1
                    j += 2
                else:
                    j += 1
            i = j
            continue
        out.append(text[i])
        i += 1
    return "".join(out)


def wiki_to_text(raw: str) -> str:
    text = raw.replace("\xa0", " ")
    text = re.sub(r"<!--.*?-->", " ", text, flags=re.S)
    text = re.sub(r"<ref[^>]*>.*?</ref>", " ", text, flags=re.S | re.I)
    text = re.sub(r"<ref[^>/]*/>", " ", text, flags=re.I)
    text = re.sub(r"<[^>]+>", " ", text)
    text = strip_templates(text)
    text = re.sub(r"\[\[(?:[^|\]]+\|)?([^\]]+)\]\]", r"\1", text)
    text = re.sub(r"\[https?://[^\s\]]+\s+([^\]]+)\]", r"\1", text)
    text = re.sub(r"'{2,}", "", text)
    text = html.unescape(text)
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def infobox_span(wikitext: str) -> str | None:
    start = re.search(r"\{\{\s*[Ii]nfobox\s", wikitext)
    if not start:
        return None
    i = start.start()
    depth = 0
    j = i
    while j < len(wikitext):
        if wikitext.startswith("{{", j):
            depth += 1
            j += 2
        elif wikitext.startswith("}}", j):
            depth -= 1
            j += 2
            if depth == 0:
                return wikitext[i:j]
        else:
            j += 1
    return None


def param_value(box: str, name: str) -> str | None:
    match = re.search(rf"(?m)^\|\s*{name}\s*=", box)
    if not match:
        return None
    i = match.end()
    depth_curly = 0
    depth_square = 0
    out = []
    while i < len(box):
        if box.startswith("{{", i):
            depth_curly += 1
            out.append("{{")
            i += 2
            continue
        if box.startswith("}}", i):
            if depth_curly == 0 and depth_square == 0:
                break
            depth_curly = max(0, depth_curly - 1)
            out.append("}}")
            i += 2
            continue
        if box.startswith("[[", i):
            depth_square += 1
            out.append("[[")
            i += 2
            continue
        if box.startswith("]]", i):
            depth_square = max(0, depth_square - 1)
            out.append("]]")
            i += 2
            continue
        if box[i] == "\n" and depth_curly == 0 and depth_square == 0:
            nxt = box[i + 1 : i + 2]
            if nxt == "|":
                break
            if nxt == "}":
                break
        out.append(box[i])
        i += 1
    return "".join(out).strip() or None


def fold_name(value: str) -> str:
    value = html.unescape(value).casefold().replace("’", "'")
    value = re.sub(r"[^a-z0-9]+", " ", value)
    return re.sub(r"\s+", " ", value).strip()


def names_in_country_field(raw: str) -> list[str]:
    found = []
    for link in re.findall(r"\[\[([^|\]]+)(?:\|[^\]]*)?\]\]", raw):
        found.append(link)
    for template in re.findall(r"\{\{([^{}|]+)", raw):
        found.append(template.strip())
    plain = strip_templates(re.sub(r"\[\[[^|\]]+\|([^\]]+)\]\]", r"\1", raw))
    plain = re.sub(r"\[\[|\]\]", " ", plain)
    plain = re.sub(r"<[^>]+>", " ", plain)
    for part in re.split(r"[\n,;/]+", plain):
        part = re.sub(r"\s+", " ", part).strip(" *")
        if part and not part.startswith("|") and len(part) < 60:
            found.append(part)
    return found


def section_text(wikitext: str, names: set[str]) -> str:
    chunks = []
    pattern = re.compile(r"(?m)^==+\s*([^=]+?)\s*==+\s*$")
    matches = list(pattern.finditer(wikitext))
    for index, match in enumerate(matches):
        title = match.group(1).strip().casefold()
        if title not in names:
            continue
        end = matches[index + 1].start() if index + 1 < len(matches) else len(wikitext)
        chunks.append(wikitext[match.end() : end])
    return "\n".join(chunks)


def lead_wikitext(wikitext: str) -> str:
    match = re.search(r"(?m)^==+", wikitext)
    return wikitext[: match.start()] if match else wikitext[:8000]


def fetch_wikipedia(titles: list[str]) -> dict[str, dict]:
    found = {}
    wiki_dir = CACHE / "wiki"
    wiki_dir.mkdir(parents=True, exist_ok=True)
    missing = []
    for title in dict.fromkeys(titles):
        key = hashlib.sha256(title.encode()).hexdigest()
        path = wiki_dir / f"{key}.json"
        if path.exists() and path.stat().st_size > 2:
            row = json.loads(path.read_text())
            if row.get("title") == title:
                found[title] = row
                continue
        missing.append(title)
    print(f"wikipedia cached {len(found)} to fetch {len(missing)}", flush=True)
    for index in range(0, len(missing), 4):
        batch = missing[index : index + 4]
        url = "https://en.wikipedia.org/w/api.php?" + urllib.parse.urlencode({
            "action": "query",
            "format": "json",
            "redirects": 1,
            "prop": "revisions",
            "rvprop": "ids|content",
            "rvslots": "main",
            "titles": "|".join(batch),
        })
        try:
            data = get_json(url, WIKI_UA, pause=0.12)
        except Exception as exc:  # noqa: BLE001
            print(" wiki batch failed", exc, flush=True)
            continue
        redirects = {}
        for row in (data.get("query") or {}).get("redirects") or []:
            redirects[row.get("from")] = row.get("to")
        pages = (data.get("query") or {}).get("pages") or {}
        by_title = {}
        for page in pages.values():
            if page.get("missing") is not None:
                continue
            revs = page.get("revisions") or []
            if not revs:
                continue
            slot = (revs[0].get("slots") or {}).get("main") or {}
            content = slot.get("content") or slot.get("*") or ""
            by_title[page.get("title")] = {
                "title": page.get("title"),
                "revisionId": revs[0].get("revid"),
                "wikitext": content,
            }
        for title in batch:
            target = redirects.get(title, title)
            row = by_title.get(target) or by_title.get(title)
            stored = row or {"title": title, "missing": True}
            key = hashlib.sha256(title.encode()).hexdigest()
            (wiki_dir / f"{key}.json").write_text(json.dumps(stored))
            found[title] = stored
        print(f"  wiki {min(index + 4, len(missing))}/{len(missing)}", flush=True)
    return found


def sentences_of(text: str) -> list[str]:
    parts = re.split(r"(?<=[.!?])\s+", text)
    return [re.sub(r"\s+", " ", part).strip() for part in parts if part.strip()]


def evidence_lines(text: str, made_gap: bool) -> list[str]:
    lines = []
    for sentence in sentences_of(text):
        if len(sentence) > 500:
            continue
        if SETTING_CUES.search(sentence):
            lines.append(sentence)
        elif made_gap and re.search(r"\b(film|series|miniseries|television|movie|produced|co-production|coproduction)\b", sentence, re.I):
            lines.append(sentence)
    return lines[:8]


def vsee_countries(kind: str, slug: str) -> list[str]:
    url = f"https://watchonvseebox.com/api/v1/titles/{kind}/{urllib.parse.quote(slug)}"
    try:
        data = get_json(url, UA, pause=0.35)
    except Exception as exc:  # noqa: BLE001
        print(" vsee miss", slug, exc, flush=True)
        return []
    codes = []
    for code in data.get("countries") or []:
        if isinstance(code, str) and re.fullmatch(r"[A-Z]{2}", code):
            codes.append(code)
    return codes


def qids_for_imdb(imdbs: list[str]) -> dict[str, list[str]]:
    found = defaultdict(list)
    for index in range(0, len(imdbs), 40):
        batch = imdbs[index : index + 40]
        values = " ".join(json.dumps(item) for item in batch)
        query = f"SELECT ?item ?imdb WHERE {{ VALUES ?imdb {{ {values} }} ?item wdt:P345 ?imdb . }}"
        url = "https://query.wikidata.org/sparql?" + urllib.parse.urlencode({"query": query, "format": "json"})
        try:
            data = get_json(url, {**UA, "Accept": "application/sparql-results+json"}, pause=0.4)
        except Exception as exc:  # noqa: BLE001
            print(" p345 query failed", exc, flush=True)
            continue
        for row in data.get("results", {}).get("bindings", []):
            imdb = row["imdb"]["value"]
            qid = row["item"]["value"].rsplit("/", 1)[-1]
            found[imdb].append(qid)
    return found


def search_title(title: str) -> list[str]:
    url = "https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode({
        "action": "wbsearchentities",
        "search": title,
        "language": "en",
        "type": "item",
        "limit": "8",
        "format": "json",
    })
    try:
        data = get_json(url, UA, pause=0.15)
    except Exception:
        return []
    return [row["id"] for row in data.get("search") or [] if str(row.get("id", "")).startswith("Q")]


def right_type(ent: dict, kind: str) -> bool:
    types = bm.p31(ent)
    if kind == "show":
        return bool(types & SHOW_TYPES) or bool(types & FILM_TYPES)
    return bool(types & FILM_TYPES) or bool(types & SHOW_TYPES)


def pick_qid(candidates: list[str], entities: dict, title: str, year, kind: str) -> str | None:
    matched = []
    wanted = fold_name(title)
    for qid in candidates:
        ent = entities.get(qid)
        if not ent or ent.get("missing") or not right_type(ent, kind):
            continue
        label = fold_name(bm.label_of(ent) or "")
        if label != wanted:
            continue
        got = bm.year_of(ent)
        if year and got and abs(int(year) - int(got)) > 1:
            continue
        matched.append(qid)
    if len(matched) == 1:
        return matched[0]
    return None


def country_table(entities: dict[str, dict]) -> dict[str, dict]:
    query = """
    SELECT ?item ?itemLabel ?iso WHERE {
      ?item wdt:P297 ?iso .
      VALUES ?type { wd:Q6256 wd:Q3624078 }
      ?item wdt:P31 ?type .
      FILTER(STRLEN(?iso) = 2)
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
    }
    """
    url = "https://query.wikidata.org/sparql?" + urllib.parse.urlencode({"query": query, "format": "json"})
    data = get_json(url, {**UA, "Accept": "application/sparql-results+json"}, pause=0.2)
    qids = []
    rows = []
    for row in data.get("results", {}).get("bindings", []):
        qid = row["item"]["value"].rsplit("/", 1)[-1]
        iso = row["iso"]["value"]
        name = (row.get("itemLabel") or {}).get("value") or iso
        if iso in SKIP_ISO or re.fullmatch(r"Q\d+", name):
            continue
        qids.append(qid)
        rows.append((qid, iso, name))
    entities.update(fetch_entities(qids))
    table = {}
    for qid, iso, name in rows:
        ent = entities.get(qid) or {}
        if ent.get("missing") or not bm.is_modern_country(ent):
            continue
        official = bm.iso_of(ent) or iso
        if official in SKIP_ISO:
            continue
        label = bm.label_of(ent) or name
        current = table.get(official)
        if current and current["qid"] != qid:
            continue
        table[official] = {"qid": qid, "name": label, "iso2": official}
    return table


def resolve_name(raw: str, by_name: dict[str, str]) -> str | None:
    key = fold_name(raw)
    if not key or key in {"film", "country", "yes", "no"}:
        return None
    return by_name.get(key)


def main():
    matches = json.loads(MATCHES_PATH.read_text())["matches"]
    graph = load_lookup(GRAPH_PATH, "titles")
    awards = load_lookup(AWARDS_PATH, "films")
    meta = load_lookup(META_PATH, "titles")
    details = json.loads(DETAILS_PATH.read_text()).get("titles") or {} if DETAILS_PATH.exists() else {}
    on = [row for row in matches if row.get("onVsee") and row.get("slug") and row.get("title")]
    print("on box", len(on), flush=True)

    entities: dict[str, dict] = {}
    records = []
    need_imdb = []
    for match in on:
        qid = existing_qid(match, graph, awards, meta)
        imdb = imdb_of(match, graph, awards, meta)
        how = "existing" if qid else "unmatched"
        records.append({
            "id": match["filmId"],
            "type": "show" if match.get("type") == "show" else "movie",
            "title": match["title"],
            "year": match.get("year") if isinstance(match.get("year"), int) else None,
            "slug": match["slug"],
            "poster": match.get("poster") if isinstance(match.get("poster"), str) and match["poster"].startswith("https://") else None,
            "wikidataId": qid,
            "imdbId": imdb,
            "qidMatch": how,
        })
        if not qid and imdb:
            need_imdb.append(imdb)
    print("existing qid", sum(1 for row in records if row["wikidataId"]), "imdb without qid", len(need_imdb), flush=True)

    by_imdb = qids_for_imdb(sorted(set(need_imdb)))
    extra = [qid for qids in by_imdb.values() for qid in qids]
    entities.update(fetch_entities(extra))
    for row in records:
        if row["wikidataId"] or not row["imdbId"]:
            continue
        chosen = pick_qid(by_imdb.get(row["imdbId"]) or [], entities, row["title"], row["year"], row["type"])
        if not chosen:
            candidates = by_imdb.get(row["imdbId"]) or []
            typed = []
            for qid in candidates:
                ent = entities.get(qid) or {}
                if ent and not ent.get("missing") and right_type(ent, row["type"]):
                    typed.append(qid)
            if len(typed) == 1:
                chosen = typed[0]
        if chosen:
            row["wikidataId"] = chosen
            row["qidMatch"] = "imdb-p345"

    still = [row for row in records if not row["wikidataId"]]
    print("title-year search", len(still), flush=True)
    searched = []
    for row in still:
        searched.extend(search_title(row["title"]))
    entities.update(fetch_entities(searched))
    for row in still:
        chosen = pick_qid(search_title(row["title"]), entities, row["title"], row["year"], row["type"])
        if chosen:
            row["wikidataId"] = chosen
            row["qidMatch"] = "title-year"

    work_ids = [row["wikidataId"] for row in records if row["wikidataId"]]
    entities.update(fetch_entities(work_ids))
    place_ids = []
    for qid in work_ids:
        ent = entities.get(qid) or {}
        for pid in ("P495", "P840", "P915"):
            place_ids.extend(ids_of(ent, pid))
    expand_places(place_ids, entities)
    countries = country_table(entities)
    print("modern countries", len(countries), flush=True)
    by_name = {}
    aliases = {
        "us": "US", "usa": "US", "u s": "US", "u s a": "US", "united states of america": "US", "america": "US",
        "uk": "GB", "u k": "GB", "great britain": "GB", "britain": "GB", "united kingdom": "GB",
        "south korea": "KR", "republic of korea": "KR", "korea": "KR",
        "russia": "RU", "russian federation": "RU",
        "czech republic": "CZ", "czechia": "CZ",
        "holland": "NL",
        "republic of ireland": "IE",
        "people s republic of china": "CN", "prc": "CN",
        "republic of china": "TW",
        "uae": "AE", "united arab emirates": "AE",
        "china": "CN",
        "england": "GB", "scotland": "GB", "wales": "GB",
        "american": "US",
        "ukrainian": "UA",
    }
    for iso, country in countries.items():
        by_name[fold_name(country["name"])] = iso
        by_name[iso.casefold()] = iso
    for alias, iso in aliases.items():
        if iso in countries:
            by_name[alias] = iso

    places = {}
    ambiguous = set()

    def remember_place(name: str | None, iso: str, qid: str | None, source: str):
        if not name:
            return
        key = fold_name(name)
        if not key or key in by_name:
            return
        prev = places.get(key)
        if prev and prev["iso2"] != iso:
            ambiguous.add(key)
            return
        places[key] = {"name": name, "iso2": iso, "qid": qid, "source": source}

    sourced_rows = []
    made_gap_wiki = []
    for row in records:
        ent = entities.get(row["wikidataId"] or "") if row["wikidataId"] else None
        made, setting, filmed, historical = [], [], [], []
        if ent and not ent.get("missing"):
            for place in ids_of(ent, "P495"):
                tag = value_of(place, entities, "wikidata:P495")
                made.append(tag)
                if not tag:
                    historical.append(historical_tag(place, entities, "wikidata:P495"))
            for place in ids_of(ent, "P840"):
                setting.append(value_of(place, entities, "wikidata:P840"))
            for place in ids_of(ent, "P915"):
                filmed.append(value_of(place, entities, "wikidata:P915"))
            for tag in made + setting + filmed:
                if tag and tag.get("place"):
                    remember_place(tag["place"], tag["iso2"], tag.get("placeQid"), tag.get("rollup") or tag["source"])
        wiki_title = ((ent or {}).get("sitelinks") or {}).get("enwiki", {}).get("title") if ent else None
        item = {
            **row,
            "wikipedia": wiki_title,
            "madeIn": dedupe([tag for tag in made if tag]),
            "setIn": dedupe([tag for tag in setting if tag]),
            "filmedIn": dedupe([tag for tag in filmed if tag]),
            "historicalMadeIn": dedupe_historical([tag for tag in historical if tag]),
        }
        sourced_rows.append(item)
        if not item["madeIn"] or not item["setIn"]:
            made_gap_wiki.append(item)

    wiki_titles = [row["wikipedia"] for row in made_gap_wiki if row.get("wikipedia")]
    pages = fetch_wikipedia(wiki_titles) if wiki_titles else {}
    snapshots = {}
    evidence = []
    for row in sourced_rows:
        page_title = row.get("wikipedia")
        page = pages.get(page_title) if page_title else None
        if not page or page.get("missing") or not page.get("wikitext"):
            continue
        wikitext = page["wikitext"]
        box = infobox_span(wikitext) or ""
        country_raw = ""
        for param in ("country", "country of origin", "origin", "countries"):
            country_raw = param_value(box, param) or ""
            if country_raw:
                break
        if not row["madeIn"] and country_raw:
            tags = []
            for name in names_in_country_field(country_raw):
                iso = resolve_name(name, by_name)
                country = countries.get(iso) if iso else None
                if country:
                    tags.append({
                        "iso2": country["iso2"],
                        "name": country["name"],
                        "qid": country["qid"],
                        "source": "wikipedia:infobox:country",
                        "place": None,
                        "placeQid": None,
                        "rollup": None,
                    })
            row["madeIn"] = dedupe(tags)
        if row["madeIn"] and row["setIn"]:
            continue
        lead = wiki_to_text(lead_wikitext(wikitext))[:4000]
        plot = wiki_to_text(section_text(wikitext, {"plot", "synopsis", "premise", "summary", "plot summary"}))[:6000]
        text = lead
        if plot:
            text = f"{lead}\n\n{plot}".strip()
        if country_raw:
            text = f"{text}\n\nInfobox country: {wiki_to_text(country_raw)}".strip()
        url = "https://en.wikipedia.org/wiki/" + urllib.parse.quote(page["title"].replace(" ", "_"))
        snapshots[row["id"]] = {
            "titleId": row["id"],
            "wikipediaTitle": page["title"],
            "url": url,
            "revisionId": page.get("revisionId"),
            "text": text,
        }
        lines = evidence_lines(text, made_gap=not row["madeIn"])
        if lines:
            evidence.append({
                "id": row["id"],
                "title": row["title"],
                "year": row["year"],
                "type": row["type"],
                "missingMade": not row["madeIn"],
                "missingSet": not row["setIn"],
                "url": url,
                "revisionId": page.get("revisionId"),
                "lines": lines,
            })

    need_vsee = [row for row in sourced_rows if not row["madeIn"]]
    print("vsee country fallback", len(need_vsee), flush=True)
    for row in need_vsee:
        codes = []
        detail = details.get(row["id"]) or {}
        for code in detail.get("countryCodes") or []:
            if isinstance(code, str):
                codes.append(code)
        if not codes:
            kind = "show" if row["type"] == "show" else "movie"
            codes = vsee_countries(kind, row["slug"])
        tags = []
        for code in codes:
            country = countries.get(code)
            if not country or code in SKIP_ISO:
                continue
            tags.append({
                "iso2": country["iso2"],
                "name": country["name"],
                "qid": country["qid"],
                "source": "watchonvseebox:countries",
                "place": None,
                "placeQid": None,
                "rollup": None,
            })
        row["madeIn"] = dedupe(tags)

    for row in sourced_rows:
        row.pop("wikipedia", None)

    def stat(rows, field, kind=None):
        pool = rows if kind is None else [row for row in rows if row["type"] == kind]
        return sum(1 for row in pool if row[field])

    countries_made = {tag["iso2"] for row in sourced_rows for tag in row["madeIn"]}
    countries_set = {tag["iso2"] for row in sourced_rows for tag in row["setIn"]}
    qid_matched = sum(1 for row in sourced_rows if row["wikidataId"])
    coverage = {
        "titles": len(sourced_rows),
        "films": sum(1 for row in sourced_rows if row["type"] == "movie"),
        "shows": sum(1 for row in sourced_rows if row["type"] == "show"),
        "withQid": qid_matched,
        "qidMatchRate": round(1000 * qid_matched / len(sourced_rows)) / 10 if sourced_rows else 0,
        "qidBy": {
            "existing": sum(1 for row in sourced_rows if row["qidMatch"] == "existing"),
            "imdb-p345": sum(1 for row in sourced_rows if row["qidMatch"] == "imdb-p345"),
            "title-year": sum(1 for row in sourced_rows if row["qidMatch"] == "title-year"),
            "unmatched": sum(1 for row in sourced_rows if row["qidMatch"] == "unmatched"),
        },
        "madeIn": {
            "titles": stat(sourced_rows, "madeIn"),
            "films": stat(sourced_rows, "madeIn", "movie"),
            "shows": stat(sourced_rows, "madeIn", "show"),
            "countries": len(countries_made),
        },
        "setIn": {
            "titles": stat(sourced_rows, "setIn"),
            "films": stat(sourced_rows, "setIn", "movie"),
            "shows": stat(sourced_rows, "setIn", "show"),
            "countries": len(countries_set),
        },
        "filmedIn": stat(sourced_rows, "filmedIn"),
        "either": sum(1 for row in sourced_rows if row["madeIn"] or row["setIn"]),
        "historicalMadeIn": {
            "titles": sum(1 for row in sourced_rows if row["historicalMadeIn"]),
            "states": sorted({tag["name"] for row in sourced_rows for tag in row["historicalMadeIn"]}),
        },
    }
    sourced_rows.sort(key=lambda row: row["id"])
    doc = {
        "version": 1,
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "notes": [
            "One row per title matched to a vSeeBox catalog row.",
            "madeIn is Wikidata P495, then the English Wikipedia infobox country parameter, then the vSeeBox countries field.",
            "setIn is Wikidata P840 rolled to a country through P17, a P131 walk, or one P1366 successor.",
            "filmedIn is Wikidata P915. It is not made-in and it is not set-in.",
            "A historical state with more than one successor, or none, is kept as historicalMadeIn and is not copied onto a modern country.",
            "Language, cast nationality, and the title string are not used.",
            "The vSeeBox payload field is countries. There is no region field. SU, YU, and XI are not stored.",
        ],
        "coverage": coverage,
        "titles": sourced_rows,
    }
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    (OUT_DIR / "sourced.json").write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")))
    snap_doc = {
        "version": 1,
        "generatedAt": doc["generatedAt"],
        "notes": [
            "English Wikipedia lead, plot, and infobox country line for titles still missing made-in or set-in after Wikidata.",
            "The validator matches evidence quotes against this text.",
        ],
        "pages": snapshots,
    }
    (OUT_DIR / "snapshots.json").write_text(json.dumps(snap_doc, ensure_ascii=False, separators=(",", ":")))
    for key in ambiguous:
        places.pop(key, None)
    place_doc = {
        "version": 1,
        "generatedAt": doc["generatedAt"],
        "countries": {
            iso: {
                "name": country["name"],
                "qid": country["qid"],
                "aliases": sorted({fold_name(country["name"]), iso.casefold(), *[alias for alias, code in aliases.items() if code == iso]}),
            }
            for iso, country in sorted(countries.items())
        },
        "places": {key: places[key] for key in sorted(places)},
    }
    (OUT_DIR / "places.json").write_text(json.dumps(place_doc, ensure_ascii=False, indent=2) + "\n")
    (CACHE / "evidence.json").write_text(json.dumps(evidence, ensure_ascii=False, indent=2))
    print(json.dumps(coverage, indent=2), flush=True)
    print("snapshots", len(snapshots), "evidence rows", len(evidence), flush=True)


if __name__ == "__main__":
    main()
