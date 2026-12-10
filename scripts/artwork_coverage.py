#!/usr/bin/env python3
"""Coverage of real artwork. No image is counted unless a source recorded it."""

from __future__ import annotations

import json
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def load(rel: str, fallback):
    path = ROOT / rel
    if not path.exists():
        return fallback
    return json.loads(path.read_text())


def main():
    films = {}
    for film in load("data/awards/awards.json", {}).get("films", []):
        films[film["id"]] = film
    for film in load("data/graph/graph.json", {}).get("titles", []):
        films.setdefault(film["id"], film)
    matches = {row["filmId"]: row for row in load("data/catalog/matches.json", {}).get("matches", [])}
    commons = load("data/artwork/commons.json", {}).get("images", {})
    poster = backdrop = 0
    for film_id in films:
        art = (matches.get(film_id) or {}).get("artwork") or {}
        common = commons.get(film_id) or {}
        if (art.get("poster") or {}).get("url") or (common.get("poster") or {}).get("url"):
            poster += 1
        if (art.get("backdrop") or {}).get("url") or (common.get("backdrop") or {}).get("url"):
            backdrop += 1
    total = len(films) or 1

    crests = 0
    crest_total = 0
    leagues = ["eng.1", "eng.2", "uefa.champions", "uefa.europa", "esp.1", "ita.1", "ger.1", "fra.1", "usa.1"]
    for league in leagues:
        url = f"https://site.api.espn.com/apis/site/v2/sports/soccer/{league}/scoreboard"
        req = urllib.request.Request(url, headers={"User-Agent": "vSeeBoxRemote/1.0", "Accept": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=30) as res:
                payload = json.loads(res.read().decode())
        except Exception:
            continue
        for event in payload.get("events") or []:
            comp = ((event.get("competitions") or [None])[0]) or {}
            for side in comp.get("competitors") or []:
                team = side.get("team") or {}
                crest_total += 1
                logos = team.get("logos") or []
                if team.get("logo") or any(item.get("href") for item in logos):
                    crests += 1
    report = {
        "titles": len(films),
        "withPoster": poster,
        "withBackdrop": backdrop,
        "posterPercent": round(100 * poster / total, 1),
        "backdropPercent": round(100 * backdrop / total, 1),
        "crestSides": crest_total,
        "crests": crests,
        "crestPercent": round(100 * crests / crest_total, 1) if crest_total else 0,
        "notes": [
            "Poster and backdrop percentages are of award films plus history titles.",
            "A poster counts only when watchonvseebox or a licensed Commons file supplied one.",
            "The watchonvseebox title payload has a poster field and no backdrop field.",
            "Crests are ESPN team logos on the current scoreboards for the leagues this app shows.",
            "TMDB is not included unless TMDB_API_KEY was set while matching, which it is not in this build.",
        ],
    }
    path = ROOT / "data" / "artwork" / "coverage.json"
    path.write_text(json.dumps(report, indent=2))
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
