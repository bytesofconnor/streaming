#!/usr/bin/env python3
"""Publish only titles that match a vSeeBox catalog row.

This is the source-of-truth filter. A title stays in the graph or the awards
file only when match_film records an IMDb id, a TMDB id, or an exact title
and year. Rows that were not checked, or that missed, are not written.
Works that are not a film, television series, or miniseries are removed.
Eras, countries, regions, and award bodies with no remaining title are removed.
"""

from __future__ import annotations

import json
import random
import re
import sys
import time
import urllib.parse
import urllib.request
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from fill_history import (  # noqa: E402
    ENTITIES,
    JUNK_TITLE,
    clean_title,
    fetch_entities,
    is_work,
    label_of,
    qualifier_years,
)
from vsee_match import load_catalog, match_film, search_match  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
GRAPH_PATH = ROOT / "data" / "graph" / "graph.json"
AWARDS_PATH = ROOT / "data" / "awards" / "awards.json"
MATCH_PATH = ROOT / "data" / "catalog" / "matches.json"
BASELINE_PATH = ROOT / "data" / "audit" / "baseline.json"
BEFORE_PATH = ROOT / "data" / "audit" / "era-before.json"
NEW_TAGS = Path("/tmp/stream-city-new-era-tags.json")
DETAIL_CACHE = Path("/tmp/vsee-detail")
REPORT_PATH = ROOT / "data" / "audit" / "verified-pass.json"
UA = {"User-Agent": "StreamCity/1.0 (catalog match)", "Accept": "application/json"}
KEY_RE = re.compile(r"^(imdb:tt\d+|tmdb:\d+|title:.+\|\d{1,4})$")
QID_TITLE = re.compile(r"^Q\d+$")


def name_from_sitelinks(qids: list[str]) -> dict[str, str]:
    """English Wikipedia title for a work whose Wikidata item has no English label."""
    found = {}
    for start in range(0, len(qids), 40):
        chunk = qids[start : start + 40]
        url = "https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode({
            "action": "wbgetentities",
            "ids": "|".join(chunk),
            "props": "labels|sitelinks",
            "languages": "en",
            "sitefilter": "enwiki",
            "format": "json",
        })
        delay = 1
        payload = {}
        for _ in range(4):
            try:
                req = urllib.request.Request(url, headers=UA)
                with urllib.request.urlopen(req, timeout=40) as res:
                    payload = json.loads(res.read().decode())
                break
            except Exception:
                time.sleep(delay)
                delay = min(delay * 2, 10)
        for qid, ent in (payload.get("entities") or {}).items():
            label = ((ent.get("labels") or {}).get("en") or {}).get("value") or ""
            page = ((ent.get("sitelinks") or {}).get("enwiki") or {}).get("title") or ""
            title = clean_title(label or page)
            if title and not QID_TITLE.match(title) and not title.casefold().startswith("category:"):
                found[qid] = title
        time.sleep(0.2)
    return found


def largest_poster(url):
    if not isinstance(url, str) or not url.startswith("https://"):
        return None
    match = re.match(r"https://(?:image\.tmdb\.org|www\.themoviedb\.org)/t/p/[^/]+/([^?#]+)", url)
    if match:
        return "https://image.tmdb.org/t/p/original/" + match.group(1)
    return url


def fetch_detail(item: dict) -> dict:
    DETAIL_CACHE.mkdir(parents=True, exist_ok=True)
    dest = DETAIL_CACHE / f"{item['type']}-{item['slug']}.json"
    if dest.exists() and dest.stat().st_size > 20:
        try:
            return json.loads(dest.read_text())
        except json.JSONDecodeError:
            pass
    url = f"https://watchonvseebox.com/api/v1/titles/{item['type']}/{item['slug']}"
    delay = 1
    last = None
    for _ in range(5):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=40) as res:
                payload = json.loads(res.read().decode())
            dest.write_text(json.dumps(payload))
            return payload
        except Exception as exc:  # noqa: BLE001
            last = exc
            time.sleep(delay)
            delay = min(delay * 2, 20)
    print(" detail fail", item["slug"], last, flush=True)
    return {}


def artwork_for(poster_url, backdrop_url, backdrop_field):
    poster = largest_poster(poster_url)
    artwork = {
        "poster": {
            "role": "poster",
            "url": poster,
            "source": "watchonvseebox",
            "sourceField": "poster",
        } if poster else None,
        "backdrop": {
            "role": "backdrop",
            "url": backdrop_url,
            "source": "watchonvseebox",
            "sourceField": backdrop_field,
        } if backdrop_url else None,
    }
    return artwork


def match_row(film_id: str, item: dict, match_key: str, detail: dict) -> dict:
    full = detail or {}
    apps = [
        {"key": app.get("key"), "name": app.get("name"), "quality": app.get("quality")}
        for app in (full.get("available_on") or [])
        if app.get("key") and app.get("name")
    ]
    scores = full.get("scores") or item.get("scores") or {}
    poster_url = largest_poster(full.get("poster") or item.get("poster"))
    backdrop_url = None
    backdrop_field = None
    for field in ("backdrop", "backdrop_url", "fanart"):
        if full.get(field):
            backdrop_url = full[field]
            backdrop_field = field
            break
    return {
        "filmId": film_id,
        "checked": True,
        "onVsee": True,
        "matchKey": match_key,
        "type": item.get("type"),
        "slug": item.get("slug"),
        "title": item.get("title"),
        "year": item.get("year"),
        "poster": poster_url,
        "artwork": artwork_for(full.get("poster") or item.get("poster"), backdrop_url, backdrop_field),
        "quality": full.get("quality") or item.get("quality"),
        "imdb": scores.get("imdb"),
        "rottenTomatoes": scores.get("rotten_tomatoes"),
        "apps": apps,
    }


def descendants(rows, parent_key, root):
    children = [row["id"] for row in rows if row.get(parent_key) == root]
    found = set(children)
    for child in children:
        found |= descendants(rows, parent_key, child)
    return found


def confirm_sample(sample, titles):
    """Recheck a handful of new tags against Wikidata or Wikipedia."""
    checked = []
    qids = sorted({tag["titleId"] for tag in sample if str(tag["titleId"]).startswith("Q")})
    if qids:
        fetch_entities(qids)
    for tag in sample:
        source = tag["source"]
        ent = ENTITIES.get(tag["titleId"]) or {}
        ok = False
        detail = ""
        try:
            ok, detail = _confirm_one(tag, ent, source)
        except Exception as exc:  # noqa: BLE001
            ok = None
            detail = f"check failed: {exc}"
        checked.append({
            "title": titles.get(tag["titleId"], {}).get("title") or tag.get("title"),
            "year": titles.get(tag["titleId"], {}).get("year"),
            "eraId": tag["eraId"],
            "source": source,
            "wikidataId": tag["titleId"],
            "ok": ok,
            "detail": detail,
        })
        time.sleep(0.2)
    return checked


def _confirm_one(tag, ent, source):
    if source.startswith("wikipedia-category:"):
        rest = source.split(":", 1)[1]
        sitelink = get_sitelink(tag["titleId"])
        cats = page_categories(sitelink) if sitelink else set()
        if rest.endswith("+Western (genre)"):
            category = rest[: -len("+Western (genre)")]
            western = any(
                "western (genre)" in cat.casefold() or cat.casefold().endswith("spaghetti western")
                for cat in cats
            )
            ok = f"Category:{category}" in cats and western
            return ok, sitelink or "no English Wikipedia page"
        if "+" in rest:
            left, right = rest.split("+", 1)
            ok = f"Category:{left}" in cats and f"Category:{right}" in cats
            return ok, sitelink or "no English Wikipedia page"
        ok = f"Category:{rest}" in cats
        return ok, sitelink or "no English Wikipedia page"
    if source.startswith("wikidata:"):
        if ent.get("type") != "item":
            return None, "entity unavailable"
        return confirm_wikidata(ent, source)
    return False, "unparsed source"


def get_sitelink(qid: str) -> str:
    data = urllib.request.Request(
        "https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode({
            "action": "wbgetentities",
            "ids": qid,
            "props": "sitelinks",
            "sitefilter": "enwiki",
            "format": "json",
        }),
        headers={"User-Agent": "StreamCity/1.0 (history eras)", "Accept-Encoding": "identity"},
    )
    with urllib.request.urlopen(data, timeout=40) as res:
        payload = json.loads(res.read().decode())
    return ((payload.get("entities") or {}).get(qid) or {}).get("sitelinks", {}).get("enwiki", {}).get("title") or ""


def page_categories(title: str) -> set[str]:
    names = set()
    cont = {}
    while True:
        params = {
            "action": "query",
            "prop": "categories",
            "titles": title,
            "cllimit": "max",
            "format": "json",
        }
        params.update(cont)
        req = urllib.request.Request(
            "https://en.wikipedia.org/w/api.php?" + urllib.parse.urlencode(params),
            headers={"User-Agent": "StreamCity/1.0 (history eras)", "Accept-Encoding": "identity"},
        )
        with urllib.request.urlopen(req, timeout=40) as res:
            payload = json.loads(res.read().decode())
        for page in payload.get("query", {}).get("pages", {}).values():
            for cat in page.get("categories") or []:
                names.add(cat.get("title") or "")
        cont = payload.get("continue") or {}
        if not cont:
            break
    return names


def confirm_wikidata(ent: dict, source: str) -> tuple[bool, str]:
    from fill_history import claim_ids

    body = source.split(":", 1)[1]
    parts = body.split("+")
    head, _, target = parts[0].partition(":")
    if head in {"P2408", "P921", "P840", "P674", "P180", "P144"} and not parts[1:]:
        ok = target in claim_ids(ent, head)
        return ok, f"{head} includes {target}" if ok else f"{head} does not include {target}"
    if len(parts) == 2 and head == "P921":
        subject = target
        link, _, anchor = parts[1].partition(":")
        if subject not in claim_ids(ent, "P921"):
            return False, f"P921 does not include {subject}"
        fetch_entities([subject])
        subject_ent = ENTITIES.get(subject) or {}
        if link == "P2408":
            ok = anchor in claim_ids(ent, "P2408")
            return ok, f"P921 {subject} and P2408 {anchor}"
        ok = anchor in claim_ids(subject_ent, link)
        return ok, f"{label_of(subject_ent, subject)} {link} {anchor}" if ok else f"{link} missing on {subject}"
    if len(parts) == 2 and head == "P840":
        place = target
        link, _, period = parts[1].partition(":")
        if link == "qualifier":
            year = int(period)
            for claim in (ent.get("claims") or {}).get("P840", []):
                value = claim.get("mainsnak", {}).get("datavalue", {}).get("value") or {}
                if isinstance(value, dict) and value.get("id") == place and year in qualifier_years(claim):
                    return True, f"P840 {place} qualifier {year}"
            return False, f"no {year} qualifier on P840 {place}"
        ok = place in claim_ids(ent, "P840") and period in claim_ids(ent, link)
        return ok, f"P840 {place} and {link} {period}"
    return False, "unparsed source"


def main():
    graph = json.loads(GRAPH_PATH.read_text())
    awards = json.loads(AWARDS_PATH.read_text())
    catalog = load_catalog()
    print("catalog rows", catalog["rows"], flush=True)

    films = {}
    for film in graph["titles"]:
        films[film["id"]] = film
    for film in awards["films"]:
        films.setdefault(film["id"], film)

    matched = {}
    for index, (film_id, film) in enumerate(films.items()):
        hit = match_film(film, catalog)
        if hit:
            item, key = hit
            if not KEY_RE.match(key):
                continue
            matched[film_id] = (item, key)
        if index and index % 1000 == 0:
            print(" matched scan", index, "hits", len(matched), flush=True)
    print("index hits", len(matched), "of", len(films), flush=True)

    # The movie list stops at page 1000. Search the catalog for the rest and
    # keep a hit only when it satisfies the same match key rule.
    misses = [
        (film_id, film)
        for film_id, film in films.items()
        if film_id not in matched
        and not JUNK_TITLE.search(film.get("title") or "")
        and ((film.get("imdbId") or "").startswith("tt") or film.get("year") is not None)
    ]

    def search_one(pair):
        film_id, film = pair
        return film_id, search_match(film)

    if misses:
        with ThreadPoolExecutor(max_workers=3) as pool:
            futures = [pool.submit(search_one, pair) for pair in misses]
            done = 0
            for future in as_completed(futures):
                film_id, hit = future.result()
                done += 1
                if hit:
                    item, key = hit
                    if KEY_RE.match(key):
                        matched[film_id] = (item, key)
                if done % 200 == 0:
                    print(" search", done, "/", len(misses), "hits", len(matched), flush=True)
    print("matched", len(matched), "of", len(films), flush=True)
    unnamed = []
    for film in films.values():
        if QID_TITLE.match(film.get("title") or ""):
            qid = film.get("wikidataId") or film.get("id")
            if isinstance(qid, str) and qid.startswith("Q"):
                unnamed.append(film)
    if unnamed:
        named = name_from_sitelinks(sorted({(film.get("wikidataId") or film["id"]) for film in unnamed}))
        for film in unnamed:
            qid = film.get("wikidataId") or film["id"]
            if named.get(qid):
                film["title"] = named[qid]
        print("named qid titles", sum(1 for film in unnamed if not QID_TITLE.match(film.get("title") or "")), flush=True)

    # List rows already carry the match key, poster, and best quality.
    # Detail calls are optional; a miss must not drop a confirmed catalog row.
    details = {}
    detail_targets = list(matched.items())
    if len(detail_targets) <= 400:
        def load_one(pair):
            film_id, (item, _key) = pair
            return film_id, fetch_detail(item)

        with ThreadPoolExecutor(max_workers=4) as pool:
            futures = [pool.submit(load_one, pair) for pair in detail_targets]
            for future in as_completed(futures):
                film_id, detail = future.result()
                details[film_id] = detail

    qids = [film_id for film_id in matched if str(films[film_id].get("wikidataId") or film_id).startswith("Q")]
    fetch_entities(qids)
    rejected_junk = []
    kept_ids = set()
    for film_id in matched:
        film = films[film_id]
        title = film.get("title") or ""
        if JUNK_TITLE.search(title) or JUNK_TITLE.search(clean_title(title)) or QID_TITLE.match(clean_title(title)):
            rejected_junk.append(title)
            continue
        poster = matched[film_id][0].get("poster")
        if not isinstance(poster, str) or not poster.startswith("https://"):
            rejected_junk.append(title)
            continue
        qid = film.get("wikidataId") or (film_id if str(film_id).startswith("Q") else "")
        ent = ENTITIES.get(qid) if qid else None
        if ent and ent.get("type") == "item":
            if not is_work(ent):
                rejected_junk.append(title)
                continue
        elif qid and ent and ent.get("type") == "item":
            rejected_junk.append(title)
            continue
        kept_ids.add(film_id)
    print("kept after work check", len(kept_ids), "rejected", len(rejected_junk), flush=True)

    era_tags = [
        tag for tag in graph["eraTags"]
        if tag["titleId"] in kept_ids
    ]
    geo_tags = [tag for tag in graph["geoTags"] if tag["titleId"] in kept_ids]

    def era_rollup(era_id, eras):
        ids = {era_id} | descendants(eras, "parentId", era_id)
        return {tag["titleId"] for tag in era_tags if tag["eraId"] in ids}

    eras = [era for era in graph["eras"] if era_rollup(era["id"], graph["eras"])]
    era_ids = {era["id"] for era in eras}
    era_tags = [tag for tag in era_tags if tag["eraId"] in era_ids]

    def place_rollup(place_id, places):
        ids = {place_id} | descendants(places, "parentId", place_id)
        return {tag["titleId"] for tag in geo_tags if tag["placeId"] in ids}

    places = [place for place in graph["places"] if place_rollup(place["id"], graph["places"])]
    place_ids = {place["id"] for place in places}
    geo_tags = [tag for tag in geo_tags if tag["placeId"] in place_ids]

    referenced = {tag["titleId"] for tag in era_tags} | {tag["titleId"] for tag in geo_tags}
    # Award-only titles are not required to have an era or a place.
    graph_titles = [films[film_id] for film_id in films if film_id in kept_ids and film_id in referenced and film_id in {row["id"] for row in graph["titles"]}]
    # Preserve graph title objects (they carry alt titles).
    graph_by_id = {row["id"]: row for row in graph["titles"]}
    graph_titles = [graph_by_id[film_id] for film_id in graph_by_id if film_id in kept_ids and film_id in referenced]
    graph_ids = {row["id"] for row in graph_titles}

    award_entries = [
        entry for entry in awards["entries"]
        if entry.get("result") in {"winner", "nominee"} and entry.get("filmId") in kept_ids
    ]
    award_film_ids = {entry["filmId"] for entry in award_entries}
    award_films = [film for film in awards["films"] if film["id"] in award_film_ids]
    for film in [*graph_titles, *award_films]:
        film["title"] = clean_title(film.get("title") or "")
        cleaned = []
        seen_alts = {film["title"].casefold()}
        for alt in film.get("altTitles") or []:
            value = clean_title(alt)
            key = value.casefold()
            if not value or key in seen_alts:
                continue
            seen_alts.add(key)
            cleaned.append(value)
        film["altTitles"] = cleaned
    body_ids = {entry["bodyId"] for entry in award_entries}
    bodies = [body for body in awards["bodies"] if body["id"] in body_ids]

    needed = graph_ids | award_film_ids
    rows = []
    for film_id in sorted(needed):
        item, key = matched[film_id]
        rows.append(match_row(film_id, item, key, details.get(film_id) or {}))

    era_title_counts = Counter()
    seen_era = set()
    for tag in era_tags:
        pair = (tag["eraId"], tag["titleId"])
        if pair in seen_era:
            continue
        seen_era.add(pair)
        era_title_counts[tag["eraId"]] += 1
    country_counts = defaultdict(set)
    for tag in geo_tags:
        if str(tag["placeId"]).startswith("country:"):
            country_counts[tag["placeId"]].add(tag["titleId"])

    note = (
        "Published titles match a vSeeBox catalog row by IMDb id, TMDB id, or exact title and year. "
        "Items that are not a film, television series, or miniseries are omitted. "
        "Eras and countries with no verified title are omitted."
    )
    notes = list(dict.fromkeys([*graph.get("notes", []), note]))
    graph_out = {
        "version": graph.get("version", 1),
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "todayYear": graph.get("todayYear", 2026),
        "notes": notes,
        "eras": eras,
        "places": places,
        "titles": graph_titles,
        "eraTags": era_tags,
        "geoTags": geo_tags,
        "coverage": {
            "titles": len(graph_titles),
            "eraTags": len(era_tags),
            "geoTags": len(geo_tags),
            "countriesWith1": sum(1 for ids in country_counts.values() if len(ids) >= 1),
            "countriesWith10": sum(1 for ids in country_counts.values() if len(ids) >= 10),
            "countriesWith50": sum(1 for ids in country_counts.values() if len(ids) >= 50),
            "perEra": {key: era_title_counts[key] for key in sorted(era_title_counts, key=lambda item: -era_title_counts[item])},
            "missingCategories": graph.get("coverage", {}).get("missingCategories", []),
            "countryCounts": {key: len(ids) for key, ids in sorted(country_counts.items(), key=lambda item: -len(item[1]))},
        },
    }
    winners = sum(1 for entry in award_entries if entry["result"] == "winner")
    nominees = sum(1 for entry in award_entries if entry["result"] == "nominee")
    awards_out = {
        "version": awards.get("version", 1),
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "notes": list(dict.fromkeys([
            *awards.get("notes", []),
            "Only winners and nominees that match a vSeeBox catalog row are published.",
        ])),
        "bodies": bodies,
        "films": award_films,
        "entries": award_entries,
        "omissions": awards.get("omissions", []),
        "coverage": {
            "films": len(award_films),
            "entries": len(award_entries),
            "winners": winners,
            "nominees": nominees,
            "competition": 0,
            "withImdb": sum(1 for film in award_films if film.get("imdbId")),
            "withQid": sum(1 for film in award_films if film.get("wikidataId")),
        },
    }
    matches_out = {
        "version": 1,
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "complete": True,
        "matches": rows,
    }

    new_tags = []
    if NEW_TAGS.exists():
        new_tags = json.loads(NEW_TAGS.read_text())
    surviving = [
        tag for tag in new_tags
        if any(row["titleId"] == tag["titleId"] and row["eraId"] == tag["eraId"] and row["source"] == tag["source"] for row in era_tags)
    ]
    rng = random.Random(20261211)
    sample_pool = surviving[:]
    rng.shuffle(sample_pool)
    sample = sample_pool[:10]
    title_lookup = {row["id"]: row for row in graph_titles}
    spot = confirm_sample(sample, title_lookup) if sample else []
    failed = [row for row in spot if row["ok"] is False]
    if failed:
        failed_keys = {(row["wikidataId"], row["eraId"], row["source"]) for row in failed}
        era_tags = [tag for tag in era_tags if (tag["titleId"], tag["eraId"], tag["source"]) not in failed_keys]
        eras = [era for era in graph["eras"] if era_rollup(era["id"], graph["eras"])]
        era_ids = {era["id"] for era in eras}
        era_tags = [tag for tag in era_tags if tag["eraId"] in era_ids]
        referenced = {tag["titleId"] for tag in era_tags} | {tag["titleId"] for tag in geo_tags}
        graph_titles = [row for row in graph_titles if row["id"] in referenced]
        graph_ids = {row["id"] for row in graph_titles}
        rows = [row for row in rows if row["filmId"] in graph_ids or row["filmId"] in award_film_ids]
        era_title_counts = Counter()
        seen_era = set()
        for tag in era_tags:
            pair = (tag["eraId"], tag["titleId"])
            if pair in seen_era:
                continue
            seen_era.add(pair)
            era_title_counts[tag["eraId"]] += 1
        graph_out["eras"] = eras
        graph_out["titles"] = graph_titles
        graph_out["eraTags"] = era_tags
        graph_out["coverage"]["titles"] = len(graph_titles)
        graph_out["coverage"]["eraTags"] = len(era_tags)
        graph_out["coverage"]["perEra"] = {
            key: era_title_counts[key] for key in sorted(era_title_counts, key=lambda item: -era_title_counts[item])
        }
        matches_out["matches"] = rows
        print("dropped spot-check failures", len(failed), flush=True)

    GRAPH_PATH.write_text(json.dumps(graph_out, ensure_ascii=False))
    AWARDS_PATH.write_text(json.dumps(awards_out, ensure_ascii=False))
    MATCH_PATH.write_text(json.dumps(matches_out))

    before = json.loads(BEFORE_PATH.read_text()) if BEFORE_PATH.exists() else {}
    names = {era["id"]: era["name"] for era in graph["eras"]}
    per_era = []
    all_era_ids = sorted(set(before.get("perEraTitles", {})) | set(era_title_counts), key=lambda item: names.get(item, item))
    for era_id in all_era_ids:
        per_era.append({
            "id": era_id,
            "name": names.get(era_id, era_id),
            "before": before.get("perEraTitles", {}).get(era_id, before.get("perEraTags", {}).get(era_id, 0)),
            "after": era_title_counts.get(era_id, 0),
            "published": era_id in era_ids,
        })
    report = {
        "beforeTitles": before.get("titles"),
        "beforeEraTags": before.get("eraTags"),
        "afterTitles": len(graph_titles),
        "afterEraTags": len(era_tags),
        "afterGeoTags": len(geo_tags),
        "afterEras": len(eras),
        "afterCountries": graph_out["coverage"]["countriesWith1"],
        "awardFilms": len(award_films),
        "awardEntries": len(award_entries),
        "awardWinners": winners,
        "matches": len(rows),
        "rejectedNotWork": rejected_junk[:40],
        "rejectedNotWorkCount": len(rejected_junk),
        "newTagsSurviving": len(surviving),
        "perEra": per_era,
        "spotcheck": spot,
        "matchKeys": dict(Counter(row["matchKey"].split(":", 1)[0] for row in rows)),
    }
    REPORT_PATH.write_text(json.dumps(report, indent=2, ensure_ascii=False))
    baseline = {
        "note": "Floors enforced by tests/data.test.mts. A pull request that lowers one of these numbers has to change this file and show the DATA_AUDIT.md diff.",
        "awards": {
            "films": len(award_films),
            "entries": len(award_entries),
            "winners": winners,
            "withImdb": awards_out["coverage"]["withImdb"],
            "withQid": awards_out["coverage"]["withQid"],
        },
        "graph": {
            "titles": len(graph_titles),
            "eraTags": len(era_tags),
            "geoTags": len(geo_tags),
            "countriesWith1": graph_out["coverage"]["countriesWith1"],
            "countriesWith10": graph_out["coverage"]["countriesWith10"],
            "countriesWith50": graph_out["coverage"]["countriesWith50"],
            "perEra": {era_id: count for era_id, count in era_title_counts.items() if count > 0},
            "pirateExplorationTags": sum(
                1 for tag in era_tags
                if tag["eraId"] == "exploration" and "Pirate films" in tag["source"]
            ),
        },
        "matches": {"rows": len(rows), "onVsee": len(rows)},
    }
    BASELINE_PATH.write_text(json.dumps(baseline, indent=2) + "\n")
    print("wrote graph", len(graph_titles), "awards", len(award_films), "matches", len(rows), flush=True)
    print("spot", json.dumps(spot, indent=2)[:2000], flush=True)


if __name__ == "__main__":
    main()
