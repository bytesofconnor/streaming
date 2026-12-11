#!/usr/bin/env python3
"""Fill thin history eras from Wikidata statements, and drop the pirate-genre mapping.

A film is tagged only when a statement says so:
  P2408 set in a period whose own dates sit inside the era,
  P921 main subject is that era's subject,
  or P840 narrative location is Silicon Valley and a period statement
  on the same film falls in 1970–1989.
Release year alone is never used.
"""

from __future__ import annotations

import json
import re
import time
import urllib.parse
import urllib.request
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
GRAPH = ROOT / "data" / "graph" / "graph.json"
UA = {"User-Agent": "StreamCity/1.0 (history eras)", "Accept-Encoding": "identity"}

FILM_TYPES = {
    "Q11424",  # film
    "Q24856",  # film series is not a film; excluded on purpose
    "Q202866",  # animated film
    "Q229390",  # 3D film
    "Q29168811",  # animated feature film
    "Q506240",  # television film
    "Q21191270",  # television film
    "Q5398426",  # television series
    "Q24862",  # short film
}
FILM_TYPES.discard("Q24856")

# (era id, property, target QID, why this QID is that era)
QUERIES = [
    ("american-revolution", "P2408", "Q40949", "American Revolutionary War, 1775–1783"),
    ("american-revolution", "P921", "Q40949", "main subject is the American Revolutionary War"),
    ("space-race", "P921", "Q1932", "main subject is the space race"),
    ("space-race", "P2408", "Q1932", "set in the space race"),
    ("dot-com", "P921", "Q79721", "main subject is the dot-com bubble"),
    ("war-on-terror", "P921", "Q10806", "main subject is the September 11 attacks"),
    ("war-on-terror", "P921", "Q185729", "main subject is the War on Terrorism"),
    ("space-colonization", "P921", "Q686876", "main subject is space colonization"),
    ("twentieth", "P2408", "Q6927", "set in the 20th century"),
    ("ancient-world", "P2408", "Q41493", "set in ancient history"),
    ("biblical", "P2408", "Q193748", "set in ancient Israel and Judah"),
    ("pc-internet", "P921", "Q16338", "main subject is the personal computer"),
    ("silicon-valley", "P840", "Q163820", "narrative location Silicon Valley, kept only with a 1970–1989 period"),
]


CACHE = Path("/tmp/stream-city-entities.json")


def get(url: str):
    delay = 3
    last = None
    for _ in range(8):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=60) as res:
                return json.loads(res.read().decode())
        except Exception as exc:
            last = exc
            time.sleep(delay)
            delay = min(delay * 2, 40)
    raise last


def load_cache() -> dict:
    if CACHE.exists():
        return json.loads(CACHE.read_text())
    return {}


def save_cache(cache: dict):
    CACHE.write_text(json.dumps(cache))


def search_qids(query: str, limit: int) -> tuple[list[str], int | None]:
    found = []
    offset = 0
    total = None
    while len(found) < limit:
        data = get("https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode({
            "action": "query",
            "list": "search",
            "srsearch": query,
            "srnamespace": "0",
            "srlimit": "50",
            "sroffset": str(offset),
            "format": "json",
        }))
        info = data.get("query", {}).get("searchinfo", {})
        if total is None:
            total = info.get("totalhits")
        hits = data.get("query", {}).get("search", [])
        if not hits:
            break
        for hit in hits:
            if hit.get("title", "").startswith("Q"):
                found.append(hit["title"])
        offset += len(hits)
        if total is not None and offset >= total:
            break
        time.sleep(0.2)
    return found[:limit], total


def entities(qids: list[str]) -> dict:
    cache = load_cache()
    missing = [qid for qid in qids if qid not in cache]
    for i in range(0, len(missing), 40):
        data = get("https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode({
            "action": "wbgetentities",
            "ids": "|".join(missing[i : i + 40]),
            "props": "claims|labels",
            "languages": "en",
            "format": "json",
        }))
        cache.update(data.get("entities") or {})
        save_cache(cache)
        time.sleep(0.4)
    return {qid: cache[qid] for qid in qids if qid in cache}


def claim_ids(ent: dict, prop: str) -> list[str]:
    found = []
    for claim in (ent.get("claims") or {}).get(prop, []):
        value = claim.get("mainsnak", {}).get("datavalue", {}).get("value")
        if isinstance(value, dict) and value.get("id"):
            found.append(value["id"])
    return found


def claim_years(ent: dict, prop: str) -> list[int]:
    years = []
    for claim in (ent.get("claims") or {}).get(prop, []):
        value = claim.get("mainsnak", {}).get("datavalue", {}).get("value") or {}
        if isinstance(value, dict) and value.get("time"):
            match = re.search(r"([+-]?\d+)", value["time"])
            if match:
                years.append(int(match.group(1)))
    return years


def is_film(ent: dict) -> bool:
    return bool(set(claim_ids(ent, "P31")) & FILM_TYPES)


def film_record(qid: str, ent: dict) -> dict:
    label = ((ent.get("labels") or {}).get("en") or {}).get("value") or qid
    imdb = None
    for claim in (ent.get("claims") or {}).get("P345", []):
        value = claim.get("mainsnak", {}).get("datavalue", {}).get("value")
        if isinstance(value, str) and value.startswith("tt"):
            imdb = value
            break
    year = None
    years = claim_years(ent, "P577")
    if years:
        year = years[0]
    return {
        "id": qid,
        "wikidataId": qid,
        "imdbId": imdb,
        "title": label,
        "year": year,
        "altTitles": [],
        "type": "movie",
    }


def drop_pirate(graph) -> int:
    kept = []
    dropped = 0
    for tag in graph["eraTags"]:
        if tag["eraId"] == "exploration" and tag["source"] == "wikipedia-category:Pirate films":
            dropped += 1
            continue
        kept.append(tag)
    graph["eraTags"] = kept
    return dropped


def period_overlaps(ent: dict, start: int, end: int) -> bool:
    years = claim_years(ent, "P580") + claim_years(ent, "P582") + claim_years(ent, "P585")
    if not years:
        return False
    return any(start <= year <= end for year in years)


def main():
    sparql_note = "not run"
    try:
        query = "SELECT ?film WHERE { ?film wdt:P840 wd:Q163820 . ?film wdt:P31 wd:Q11424 . } LIMIT 20"
        url = "https://query.wikidata.org/sparql?" + urllib.parse.urlencode({"query": query, "format": "json"})
        req = urllib.request.Request(url, headers={**UA, "Accept": "application/sparql-results+json"})
        with urllib.request.urlopen(req, timeout=40) as res:
            body = json.loads(res.read().decode())
        sparql_note = f"ok {len(body.get('results', {}).get('bindings', []))} silicon valley films"
    except Exception as exc:
        sparql_note = f"failed: {exc}"
    print("sparql", sparql_note)
    graph = json.loads(GRAPH.read_text())
    before = Counter(tag["eraId"] for tag in graph["eraTags"])
    dropped = drop_pirate(graph)
    print("dropped pirate-genre exploration tags", dropped)

    era_span = {row["id"]: (row["start"], row["end"]) for row in graph["eras"]}
    titles = {row["id"]: row for row in graph["titles"]}
    have = {(tag["titleId"], tag["eraId"], tag["source"]) for tag in graph["eraTags"]}
    added = Counter()
    skipped_not_film = Counter()
    skipped_no_period = []
    report = []

    for era_id, prop, target, why in QUERIES:
        if prop == "P2408":
            target_ent = entities([target]).get(target) or {}
            start, end = era_span[era_id]
            if not period_overlaps(target_ent, start, end):
                report.append({
                    "era": era_id,
                    "property": prop,
                    "target": target,
                    "why": why,
                    "searchHits": 0,
                    "added": 0,
                    "skippedNotFilm": 0,
                    "skippedReason": "The target has no start, end, or point-in-time inside this era, so it was not used.",
                })
                print("skip", era_id, target, "dates do not overlap", flush=True)
                continue
        limit = 600 if era_id == "twentieth" else 250
        qids, total = search_qids(f"haswbstatement:{prop}={target}", limit)
        print(era_id, prop, target, "hits", total, "fetched", len(qids), flush=True)
        ents = entities(qids)
        if era_id == "silicon-valley":
            period_ids = set()
            for ent in ents.values():
                period_ids.update(claim_ids(ent, "P2408"))
            periods = entities(sorted(period_ids)) if period_ids else {}
        else:
            periods = {}
        for qid in qids:
            ent = ents.get(qid) or {}
            if ent.get("type") != "item" or not is_film(ent):
                skipped_not_film[era_id] += 1
                continue
            source = f"wikidata:{prop}:{target}"
            if era_id == "silicon-valley":
                matched = None
                for period_id in claim_ids(ent, "P2408"):
                    if period_overlaps(periods.get(period_id) or {}, 1970, 1989):
                        matched = period_id
                        break
                if not matched:
                    label = ((ent.get("labels") or {}).get("en") or {}).get("value") or qid
                    skipped_no_period.append(label)
                    continue
                source = f"wikidata:P840:{target}+P2408:{matched}"
            key = (qid, era_id, source)
            if key in have:
                continue
            have.add(key)
            if qid not in titles:
                titles[qid] = film_record(qid, ent)
            graph["eraTags"].append({"titleId": qid, "eraId": era_id, "source": source})
            added[era_id] += 1
        report.append({
            "era": era_id,
            "property": prop,
            "target": target,
            "why": why,
            "searchHits": total,
            "fetched": len(qids),
            "added": added[era_id],
            "skippedNotFilm": skipped_not_film[era_id],
        })
        print("  added so far", added[era_id], flush=True)

    # A specific future or tech era still wins over the general parent.
    by_title = defaultdict(set)
    for tag in graph["eraTags"]:
        by_title[tag["titleId"]].add(tag["eraId"])
    specific_future = {"near-future", "far-future", "space-colonization", "post-apocalyptic", "distant-future"}
    specific_tech = {"silicon-valley", "pc-internet", "dot-com", "social-media", "ai-era"}
    graph["eraTags"] = [
        tag for tag in graph["eraTags"]
        if not (tag["eraId"] == "future" and by_title[tag["titleId"]] & specific_future)
        and not (tag["eraId"] == "technology" and by_title[tag["titleId"]] & specific_tech)
    ]

    graph["titles"] = list(titles.values())
    after = Counter(tag["eraId"] for tag in graph["eraTags"])
    graph["coverage"]["titles"] = len(graph["titles"])
    graph["coverage"]["eraTags"] = len(graph["eraTags"])
    graph["coverage"]["perEra"] = {key: after[key] for key in sorted(after, key=lambda item: -after[item])}
    note = "Thin eras were filled from Wikidata P2408, P921, and P840. Pirate films is not an Age of Exploration tag. A Silicon Valley setting is kept only when the film also has a 1970–1989 period."
    if note not in graph["notes"]:
        graph["notes"].append(note)
    graph["notes"].append(f"Narrative-location SPARQL (P840 Silicon Valley): {sparql_note}. The same lookup also used the Wikidata search haswbstatement index.")
    graph["notes"] = list(dict.fromkeys(graph["notes"]))
    GRAPH.write_text(json.dumps(graph, ensure_ascii=False))
    watched = {row[0] for row in QUERIES}
    changed = {key: (before[key], after[key]) for key in sorted(set(before) | set(after)) if before[key] != after.get(key, 0) or key in watched}
    print("CHANGED", changed)
    eras = {row["id"]: row["name"] for row in graph["eras"]}
    print("COUNTS")
    for era_id in [row[0] for row in QUERIES]:
        print(f"  {eras.get(era_id, era_id)}: {before[era_id]} -> {after[era_id]}")
    print("exploration", before["exploration"], "->", after["exploration"])
    print("silicon skipped, no 1970-1989 period:", skipped_no_period)
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
