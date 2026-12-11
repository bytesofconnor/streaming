#!/usr/bin/env python3
"""Stop one narrative location from being tagged as every modern country.

A Wikidata place with several P1366 successors, or a sea or region whose
parents are many countries, was stored as a country tag for each of them.
Those tags are replaced with one historical place named from the note or
from the Wikidata label.
"""

from __future__ import annotations

import json
import re
import time
import urllib.parse
import urllib.request
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
GRAPH = ROOT / "data" / "graph" / "graph.json"


def slug(name: str) -> str:
    return "historical:" + re.sub(r"[^a-z0-9]+", "-", name.casefold()).strip("-")


def labels(qids: list[str]) -> dict[str, str]:
    found = {}
    for i in range(0, len(qids), 40):
        url = "https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode({
            "action": "wbgetentities",
            "ids": "|".join(qids[i : i + 40]),
            "props": "labels",
            "languages": "en",
            "format": "json",
        })
        req = urllib.request.Request(url, headers={"User-Agent": "vSeeBoxRemote/1.0 (geo repair)", "Accept-Encoding": "identity"})
        with urllib.request.urlopen(req, timeout=60) as res:
            data = json.loads(res.read().decode())
        for qid, ent in (data.get("entities") or {}).items():
            found[qid] = ((ent.get("labels") or {}).get("en") or {}).get("value") or qid
        time.sleep(0.3)
    return found


def main():
    graph = json.loads(GRAPH.read_text())
    places = {place["id"]: place for place in graph["places"]}
    tags = graph["geoTags"]
    groups = defaultdict(list)
    for index, tag in enumerate(tags):
        if str(tag["placeId"]).startswith("country:"):
            groups[(tag["titleId"], tag["source"], tag["role"])].append(index)

    need = []
    multi = []
    for key, indexes in groups.items():
        countries = {tags[i]["placeId"] for i in indexes}
        if len(countries) <= 1:
            continue
        note = next((tags[i].get("note") or "" for i in indexes if (tags[i].get("note") or "").startswith("Historical state: ")), "")
        source = key[1]
        qid = source.split(":")[-1] if source.startswith("wikidata:") else ""
        multi.append((key, indexes, note, qid))
        if not note and qid.startswith("Q"):
            need.append(qid)

    names = labels(sorted(set(need))) if need else {}
    drop = set()
    extra = []
    seen = {(tag["titleId"], tag["placeId"], tag["role"], tag["source"]) for tag in tags}
    for (title_id, source, role), indexes, note, qid in multi:
        for index in indexes:
            drop.add(index)
        if note.startswith("Historical state: "):
            name = note.split(": ", 1)[1]
            why = note + ". Not expanded onto every successor country."
        else:
            name = names.get(qid) or qid or "Unnamed place"
            why = f"Wikidata {qid} resolved to more than one country, so none of those countries was kept."
        place_id = slug(name)
        if place_id not in places:
            places[place_id] = {
                "id": place_id,
                "name": name,
                "level": "historical",
                "parentId": None,
                "note": why,
            }
        row = {
            "titleId": title_id,
            "placeId": place_id,
            "role": role,
            "source": source,
            "note": why,
        }
        key = (title_id, place_id, role, source)
        if key not in seen:
            seen.add(key)
            extra.append(row)

    graph["geoTags"] = [tag for index, tag in enumerate(tags) if index not in drop] + extra
    graph["places"] = list(places.values())

    country_counts = defaultdict(set)
    for tag in graph["geoTags"]:
        if str(tag["placeId"]).startswith("country:"):
            country_counts[tag["placeId"]].add(tag["titleId"])
    graph["coverage"]["geoTags"] = len(graph["geoTags"])
    graph["coverage"]["countriesWith1"] = sum(1 for ids in country_counts.values() if len(ids) >= 1)
    graph["coverage"]["countriesWith10"] = sum(1 for ids in country_counts.values() if len(ids) >= 10)
    graph["coverage"]["countriesWith50"] = sum(1 for ids in country_counts.values() if len(ids) >= 50)
    graph["coverage"]["countryCounts"] = {key: len(ids) for key, ids in country_counts.items()}
    note = "A place with more than one modern country was kept as a historical place instead of being copied onto every country."
    if note not in graph["notes"]:
        graph["notes"].append(note)
    GRAPH.write_text(json.dumps(graph, ensure_ascii=False))
    print("dropped", len(drop), "added", len(extra), "geo", len(graph["geoTags"]))
    print("countries", graph["coverage"]["countriesWith1"], graph["coverage"]["countriesWith10"], graph["coverage"]["countriesWith50"])


if __name__ == "__main__":
    main()
