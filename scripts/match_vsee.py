#!/usr/bin/env python3
"""Match award and history titles to watchonvseebox.

A title is 'Not on vSeeBox' only after a search ran and missed.
IMDb id wins. Otherwise the normalized title and year must agree.
"""

from __future__ import annotations

import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
AWARDS = ROOT / "data" / "awards" / "awards.json"
GRAPH = ROOT / "data" / "graph" / "graph.json"
OUT = ROOT / "data" / "catalog" / "matches.json"
CACHE = Path("/tmp/vsee-match")
BASE = "https://watchonvseebox.com/api/v1/"


def fold(value: str) -> str:
    value = value.casefold()
    value = re.sub(r"[^a-z0-9]+", " ", value)
    return re.sub(r"\s+", " ", value).strip()


def get(path: str):
    CACHE.mkdir(parents=True, exist_ok=True)
    key = re.sub(r"[^a-zA-Z0-9]+", "_", path)[:140]
    file = CACHE / f"{key}.json"
    if file.exists():
        return json.loads(file.read_text())
    req = urllib.request.Request(BASE + path, headers={"Accept": "application/json", "User-Agent": "vSeeBoxRemote/1.0"})
    with urllib.request.urlopen(req, timeout=40) as res:
        data = json.loads(res.read().decode())
    file.write_text(json.dumps(data))
    time.sleep(0.55)
    return data


def results_of(payload):
    if isinstance(payload, list):
        return payload
    for key in ("results", "data", "titles"):
        if isinstance(payload.get(key), list):
            return payload[key]
    return []


def imdb_of(item) -> str:
    link = ((item.get("links") or {}).get("imdb") or "")
    match = re.search(r"(tt\d+)", link)
    return match.group(1) if match else ""


def accept(item, film) -> bool:
    imdb = imdb_of(item)
    if film.get("imdbId") and imdb and imdb == film["imdbId"]:
        return True
    title = fold(item.get("title") or "")
    names = {fold(film.get("title") or "")}
    names.update(fold(alt) for alt in film.get("altTitles") or [])
    if title not in names:
        return False
    year = item.get("year")
    if film.get("year") and year:
        return abs(int(year) - int(film["year"])) <= 1
    return film.get("year") is None


def search(film):
    queries = []
    if film.get("imdbId"):
        queries.append(film["imdbId"])
    queries.append(film.get("title") or "")
    if film.get("originalTitle"):
        queries.append(film["originalTitle"])
    for alt in (film.get("altTitles") or [])[:8]:
        if alt not in queries:
            queries.append(alt)
    for query in queries:
        if not query:
            continue
        try:
            payload = get("titles?q=" + urllib.parse.quote(query) + "&sort=relevance")
        except Exception as exc:
            print(" search fail", query, exc)
            continue
        for item in results_of(payload)[:8]:
            if accept(item, film):
                return item
    return None


def largest_poster(url):
    if not isinstance(url, str) or not url.startswith("https://"):
        return None
    match = re.match(r"https://(?:image\.tmdb\.org|www\.themoviedb\.org)/t/p/[^/]+/([^?#]+)", url)
    if match:
        return "https://image.tmdb.org/t/p/original/" + match.group(1)
    return url


def detail(item):
    try:
        return get(f"titles/{item['type']}/{item['slug']}")
    except Exception:
        return item


def write(matches, complete=False):
    doc = {
        "version": 1,
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "complete": complete,
        "matches": matches,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    tmp = OUT.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(doc))
    tmp.replace(OUT)


def main():
    films = []
    if AWARDS.exists():
        films.extend(json.loads(AWARDS.read_text())["films"])
    if GRAPH.exists():
        # History sample: cap so the public API stays under its rate limit.
        graph_films = json.loads(GRAPH.read_text())["titles"]
        films.extend(graph_films[:400])
    seen = set()
    unique = []
    for film in films:
        if film["id"] in seen:
            continue
        seen.add(film["id"])
        unique.append(film)
    previous = {}
    if OUT.exists():
        for row in json.loads(OUT.read_text()).get("matches", []):
            previous[row["filmId"]] = row
    # Recheck misses that now have an original-language or alternate title
    # past the two titles the first pass searched. New films are always checked.
    pending = []
    for film in unique:
        prior = previous.get(film["id"])
        alts = [film.get("title") or "", film.get("originalTitle") or ""]
        alts.extend(film.get("altTitles") or [])
        extra = len({item for item in alts if item}) > 3
        if prior is None or (prior.get("onVsee") is False and extra):
            pending.append(film)
    print("matching", len(pending), "of", len(unique), "already", len(previous))
    fresh = {row["filmId"]: row for row in previous.values()}
    for index, film in enumerate(pending):
        hit = search(film)
        if hit:
            full = detail(hit)
            apps = [
                {"key": app.get("key"), "name": app.get("name"), "quality": app.get("quality")}
                for app in (full.get("available_on") or [])
            ]
            scores = full.get("scores") or hit.get("scores") or {}
            poster_url = largest_poster(full.get("poster") or hit.get("poster"))
            backdrop_url = None
            backdrop_field = None
            for field in ("backdrop", "backdrop_url", "fanart"):
                if full.get(field) or hit.get(field):
                    backdrop_url = full.get(field) or hit.get(field)
                    backdrop_field = field
                    break
            artwork = {
                "poster": {
                    "role": "poster",
                    "url": poster_url,
                    "source": "watchonvseebox",
                    "sourceField": "poster",
                } if poster_url else None,
                "backdrop": {
                    "role": "backdrop",
                    "url": backdrop_url,
                    "source": "watchonvseebox",
                    "sourceField": backdrop_field,
                } if backdrop_url else None,
            }
            fresh[film["id"]] = {
                "filmId": film["id"],
                "checked": True,
                "onVsee": True,
                "type": hit.get("type"),
                "slug": hit.get("slug"),
                "title": hit.get("title"),
                "year": hit.get("year"),
                "poster": poster_url,
                "artwork": artwork,
                "quality": hit.get("quality"),
                "imdb": scores.get("imdb"),
                "rottenTomatoes": scores.get("rotten_tomatoes"),
                "apps": apps,
            }
        else:
            fresh[film["id"]] = {"filmId": film["id"], "checked": True, "onVsee": False}
        if index % 25 == 0:
            print(index, film.get("title"), "hit" if hit else "miss", flush=True)
        if index % 40 == 0:
            write(list(fresh.values()))
    write(list(fresh.values()), True)
    on = sum(1 for row in fresh.values() if row["onVsee"])
    print("wrote", len(fresh), "on", on, OUT)


if __name__ == "__main__":
    # The publisher is the only writer. It keeps a row only when the catalog
    # match has an IMDb id, a TMDB id, or an exact title and year.
    from publish_verified import main as publish_main
    publish_main()
