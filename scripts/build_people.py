#!/usr/bin/env python3
"""Directors, credits, and title facts for vSeeBox-verified films.

Reads data/catalog/matches.json and the film records. Does not edit them.
Writes:
  data/catalog/details.json  — watchonvseebox title payloads (scores, overview, dates)
  data/people/people.json    — Wikidata directors (P57, P18, P27), writers, cast,
                               and per-film places, language, series, and Wikipedia leads

Portraits are kept only when Commons reports a free license.
"""

from __future__ import annotations

import hashlib
import json
import re
import time
import unicodedata
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "data" / ".cache"
UA = {"User-Agent": "StreamCity/1.0 (personal watch guide; catalog enrichment)"}
FREE = re.compile(r"\b(public domain|cc0|cc-zero|cc by-sa|cc-by-sa|cc by|cc-by|pd)\b", re.I)
BLOCK = re.compile(r"non-?free|fair use|all rights reserved", re.I)
FILM_TYPES = {
    "Q11424",
    "Q24869",
    "Q506240",
    "Q226730",
    "Q202866",
    "Q18011172",
    "Q1261214",
    "Q336144",
    "Q29168811",
    "Q5398426",
    "Q581714",
    "Q93204",
}
MINUTE = "Q7727"
SECOND = "Q11574"


def slugify(value: str) -> str:
    text = value.replace("&", " and ")
    for mark in ("'", "’", "`", "´"):
        text = text.replace(mark, "")
    text = unicodedata.normalize("NFKD", text)
    text = "".join(ch for ch in text if not unicodedata.combining(ch))
    text = text.lower()
    text = re.sub(r"[^a-z0-9]+", "-", text).strip("-")
    return text


def get(url: str, attempts: int = 5):
    delay = 2
    last = None
    for _ in range(attempts):
        req = urllib.request.Request(url, headers={**UA, "Accept": "application/json", "Accept-Encoding": "identity"})
        try:
            with urllib.request.urlopen(req, timeout=60) as res:
                return json.loads(res.read().decode())
        except Exception as exc:  # noqa: BLE001 — retry network and HTTP errors
            last = exc
            time.sleep(delay)
            delay = min(delay * 2, 30)
    raise last


def cached(key: str, url: str):
    path = CACHE / key
    if path.exists():
        return json.loads(path.read_text())
    data = get(url)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data))
    return data


def qids(entity: dict, prop: str) -> list[str]:
    found = []
    for claim in entity.get("claims", {}).get(prop, []):
        snak = claim.get("mainsnak") or {}
        if snak.get("snaktype") != "value":
            continue
        value = (snak.get("datavalue") or {}).get("value")
        if isinstance(value, dict) and isinstance(value.get("id"), str):
            found.append(value["id"])
    return found


def label_of(entity: dict | None) -> str:
    if not entity:
        return ""
    labels = entity.get("labels") or {}
    en = labels.get("en") or {}
    if isinstance(en.get("value"), str):
        return en["value"].strip()
    return ""


def enwiki(entity: dict | None) -> str:
    if not entity:
        return ""
    title = ((entity.get("sitelinks") or {}).get("enwiki") or {}).get("title")
    return title.strip() if isinstance(title, str) else ""


def first_time(entity: dict, prop: str) -> str | None:
    for claim in entity.get("claims", {}).get(prop, []):
        value = ((claim.get("mainsnak") or {}).get("datavalue") or {}).get("value")
        if not isinstance(value, dict):
            continue
        raw = str(value.get("time") or "")
        match = re.search(r"([+-]?\d+)-(\d{2})-(\d{2})", raw)
        if not match:
            continue
        year, month, day = int(match.group(1)), int(match.group(2)), int(match.group(3))
        precision = int(value.get("precision") or 11)
        if precision >= 11 and month and day:
            return f"{year:04d}-{month:02d}-{day:02d}"
        if precision == 10 and month:
            return f"{year:04d}-{month:02d}"
        if precision <= 9:
            return f"{year:04d}"
    return None


def year_of(entity: dict) -> int | None:
    stamp = first_time(entity, "P577")
    if not stamp:
        return None
    return int(stamp[:4])


def duration_minutes(entity: dict) -> int | None:
    for claim in entity.get("claims", {}).get("P2047", []):
        value = ((claim.get("mainsnak") or {}).get("datavalue") or {}).get("value")
        if not isinstance(value, dict):
            continue
        try:
            amount = float(value.get("amount"))
        except (TypeError, ValueError):
            continue
        unit = str(value.get("unit") or "")
        if unit.endswith(SECOND):
            amount = amount / 60
        elif unit.endswith(MINUTE) or not unit:
            pass
        else:
            continue
        if 1 <= amount <= 1000:
            return int(round(amount))
    return None


def load_films() -> dict[str, dict]:
    awards = json.loads((ROOT / "data/awards/awards.json").read_text())
    graph = json.loads((ROOT / "data/graph/graph.json").read_text())
    films: dict[str, dict] = {}
    for film in awards["films"] + graph["titles"]:
        films[film["id"]] = film
    return films


def digest_key(prefix: str, parts: list[str]) -> str:
    raw = "\n".join(parts).encode()
    return prefix + "-" + hashlib.sha1(raw).hexdigest()[:16] + ".json"


def entities(ids: list[str], props: str) -> dict[str, dict]:
    out: dict[str, dict] = {}
    unique = []
    seen = set()
    for item in ids:
        if item and item not in seen and re.fullmatch(r"Q\d+", item):
            seen.add(item)
            unique.append(item)
    for index in range(0, len(unique), 40):
        chunk = unique[index : index + 40]
        key = digest_key("wd-" + props.replace("|", "-"), chunk)
        url = "https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode({
            "action": "wbgetentities",
            "ids": "|".join(chunk),
            "props": props,
            "languages": "en",
            "sitefilter": "enwiki",
            "format": "json",
        })
        data = cached(key, url)
        out.update(data.get("entities") or {})
        print(f"  wikidata {index + len(chunk)}/{len(unique)}", flush=True)
        time.sleep(0.15)
    return out


def resolve_missing(film_id: str, title: str, year: int | None) -> str | None:
    if not title:
        return None
    key = "search-" + slugify(title) + "-" + str(year or "") + ".json"
    url = "https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode({
        "action": "wbsearchentities",
        "search": title,
        "language": "en",
        "type": "item",
        "limit": 6,
        "format": "json",
    })
    try:
        data = cached(key, url)
    except Exception as exc:  # noqa: BLE001
        print("  search failed", film_id, exc)
        return None
    ids = [row.get("id") for row in data.get("search") or [] if row.get("id")]
    if not ids:
        return None
    found = entities(ids, "labels|claims|sitelinks")
    target = slugify(title)
    hits = []
    for qid in ids:
        entity = found.get(qid) or {}
        if slugify(label_of(entity)) != target:
            continue
        kinds = set(qids(entity, "P31"))
        directed = bool(qids(entity, "P57"))
        if kinds.isdisjoint(FILM_TYPES) and not directed:
            continue
        filmed = year_of(entity)
        if year and filmed and abs(filmed - year) > 1:
            continue
        if year and filmed != year:
            continue
        hits.append(qid)
    if len(hits) == 1:
        print("  resolved", film_id, "->", hits[0], title)
        return hits[0]
    return None


def meta_value(meta: dict, name: str) -> str:
    item = meta.get(name) or {}
    if isinstance(item, dict):
        return str(item.get("value") or "")
    return ""


def license_ok(meta: dict) -> tuple[bool, str]:
    name = meta_value(meta, "LicenseShortName")
    blob = " ".join([name, meta_value(meta, "UsageTerms"), meta_value(meta, "License")])
    if not blob.strip() or BLOCK.search(blob):
        return False, name
    return bool(FREE.search(blob)), name


def imageinfo(names: list[str]) -> dict[str, dict]:
    out = {}
    unique = []
    seen = set()
    for name in names:
        if name and name not in seen:
            seen.add(name)
            unique.append(name)
    for index in range(0, len(unique), 20):
        chunk = unique[index : index + 20]
        url = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode({
            "action": "query",
            "titles": "|".join("File:" + name for name in chunk),
            "prop": "imageinfo",
            "iiprop": "url|size|extmetadata|mime",
            "format": "json",
        })
        data = cached(digest_key("commons", chunk), url)
        for page in (data.get("query") or {}).get("pages", {}).values():
            title = page.get("title") or ""
            info = (page.get("imageinfo") or [None])[0]
            if title.startswith("File:") and info:
                out[title[5:]] = info
        time.sleep(0.2)
    return out


def portrait(info: dict | None) -> dict | None:
    if not info:
        return None
    meta = info.get("extmetadata") or {}
    ok, license_name = license_ok(meta)
    if not ok or not license_name:
        return None
    mime = info.get("mime") or ""
    if mime not in {"image/jpeg", "image/png", "image/webp", "image/gif", "image/svg+xml"}:
        return None
    url = (info.get("url") or "").split("?")[0]
    if not url.startswith("https://upload.wikimedia.org/"):
        return None
    credit = re.sub(r"<[^>]+>", "", meta_value(meta, "Artist"))
    credit = re.sub(r"\s+", " ", credit).strip()
    return {
        "url": url,
        "width": info.get("width"),
        "height": info.get("height"),
        "source": "wikimedia",
        "sourceField": "P18",
        "license": license_name,
        "credit": credit[:180] or None,
    }


def wiki_extracts(titles: list[str]) -> dict[str, dict]:
    out = {}
    unique = []
    seen = set()
    for title in titles:
        if title and title not in seen:
            seen.add(title)
            unique.append(title)
    for index in range(0, len(unique), 16):
        chunk = unique[index : index + 16]
        url = "https://en.wikipedia.org/w/api.php?" + urllib.parse.urlencode({
            "action": "query",
            "prop": "extracts",
            "exintro": 1,
            "explaintext": 1,
            "exchars": 520,
            "redirects": 1,
            "titles": "|".join(chunk),
            "format": "json",
        })
        data = cached(digest_key("wp", chunk), url)
        for page in (data.get("query") or {}).get("pages", {}).values():
            title = page.get("title")
            extract = (page.get("extract") or "").strip()
            if not title or not extract or "may refer to" in extract[:80].lower():
                continue
            paragraph = extract.split("\n")[0].strip()
            if len(paragraph) < 40:
                continue
            out[title] = {
                "title": title,
                "url": "https://en.wikipedia.org/wiki/" + urllib.parse.quote(title.replace(" ", "_")),
                "extract": paragraph[:520],
                "license": "CC BY-SA 4.0",
            }
        time.sleep(0.2)
    return out


def imdb_of(payload: dict) -> str | None:
    link = str((payload.get("links") or {}).get("imdb") or "")
    match = re.search(r"tt\d+", link)
    return match.group(0) if match else None


def score_block(value, source: str, url: str | None, votes=None) -> dict | None:
    if not isinstance(value, (int, float)):
        return None
    block = {"value": value, "source": source}
    if isinstance(votes, int) and votes > 0:
        block["votes"] = votes
    if isinstance(url, str) and url.startswith("https://"):
        block["url"] = url
    return block


def simplify_title(payload: dict) -> dict:
    links = payload.get("links") or {}
    scores = payload.get("scores") or {}
    out = {}
    runtime = payload.get("runtime_minutes")
    if isinstance(runtime, int) and runtime > 0:
        out["runtimeMinutes"] = runtime
    genres = [item for item in payload.get("genres") or [] if isinstance(item, str) and item.strip()]
    if genres:
        out["genres"] = genres
    language = payload.get("language")
    if isinstance(language, str) and language.strip():
        out["language"] = language.strip()
    release = payload.get("release_date")
    if isinstance(release, str) and re.fullmatch(r"\d{4}-\d{2}-\d{2}", release):
        out["releaseDate"] = release
    overview = (payload.get("overview") or "").strip()
    if overview:
        out["overview"] = overview
        page = links.get("page")
        if isinstance(page, str) and page.startswith("https://"):
            out["catalogUrl"] = page
    cast = [item.strip() for item in payload.get("cast") or [] if isinstance(item, str) and item.strip()]
    if cast:
        out["cast"] = cast[:12]
    countries = [item for item in payload.get("countries") or [] if isinstance(item, str) and item.strip()]
    if countries:
        out["countryCodes"] = countries
    quality = payload.get("quality")
    if isinstance(quality, str) and quality.strip():
        out["quality"] = quality.strip()
    poster = payload.get("poster")
    if isinstance(poster, str) and poster.startswith("https://"):
        out["poster"] = poster
    apps = []
    for app in payload.get("available_on") or []:
        if not isinstance(app, dict) or not app.get("name"):
            continue
        apps.append({"key": app.get("key") or "", "name": app["name"], "quality": app.get("quality")})
    if apps:
        out["apps"] = apps
    rating = {}
    imdb = score_block(scores.get("imdb"), "IMDb", links.get("imdb"), scores.get("imdb_votes"))
    tomatoes = score_block(scores.get("rotten_tomatoes"), "Rotten Tomatoes", links.get("rotten_tomatoes"))
    meta = score_block(scores.get("metacritic"), "Metacritic", links.get("metacritic"))
    if imdb:
        rating["imdb"] = imdb
    if tomatoes:
        rating["rottenTomatoes"] = tomatoes
    if meta:
        rating["metacritic"] = meta
    if rating:
        out["scores"] = rating
    return out


def fetch_catalog(matches: list[dict]) -> dict[str, dict]:
    payloads = {}
    keys = []
    for match in matches:
        if match.get("type") in {"movie", "show"} and match.get("slug"):
            key = (match["type"], match["slug"])
            if key not in payloads:
                payloads[key] = None
                keys.append(key)
    for index, (kind, slug) in enumerate(keys, start=1):
        cache_key = f"vsee-{kind}-{slug}.json"
        url = f"https://watchonvseebox.com/api/v1/titles/{kind}/{urllib.parse.quote(slug)}"
        try:
            payloads[(kind, slug)] = cached(cache_key, url)
        except Exception as exc:  # noqa: BLE001
            print("  catalog miss", kind, slug, exc)
            payloads[(kind, slug)] = None
        if index % 40 == 0:
            print(f"  catalog {index}/{len(keys)}", flush=True)
        time.sleep(0.35)
    details = {}
    films = load_films()
    for match in matches:
        payload = payloads.get((match.get("type"), match.get("slug")))
        if not payload:
            continue
        film = films.get(match["filmId"]) or {}
        payload_imdb = imdb_of(payload)
        film_imdb = film.get("imdbId")
        if payload_imdb and film_imdb and payload_imdb != film_imdb:
            continue
        simplified = simplify_title(payload)
        if simplified:
            details[match["filmId"]] = simplified
    return details


def named(entity_map: dict[str, dict], qid: str) -> dict | None:
    entity = entity_map.get(qid)
    name = label_of(entity)
    if not name:
        return None
    return {"wikidataId": qid, "name": name}


def country_record(entity_map: dict[str, dict], qid: str) -> dict | None:
    base = named(entity_map, qid)
    if not base:
        return None
    entity = entity_map.get(qid) or {}
    iso = ""
    for claim in entity.get("claims", {}).get("P297", []):
        value = ((claim.get("mainsnak") or {}).get("datavalue") or {}).get("value")
        if isinstance(value, str) and re.fullmatch(r"[A-Z]{2}", value):
            iso = value
            break
    if iso:
        base["iso2"] = iso
    return base


def main():
    CACHE.mkdir(parents=True, exist_ok=True)
    films = load_films()
    matches = json.loads((ROOT / "data/catalog/matches.json").read_text())["matches"]
    verified = [match for match in matches if match.get("onVsee") and match.get("filmId")]
    print("verified", len(verified))

    print("catalog")
    details = fetch_catalog(verified)

    qid_by_film = {}
    for match in verified:
        film = films.get(match["filmId"]) or {}
        qid = film.get("wikidataId")
        if isinstance(qid, str) and qid.startswith("Q"):
            qid_by_film[match["filmId"]] = qid
        elif str(match["filmId"]).startswith("Q"):
            qid_by_film[match["filmId"]] = match["filmId"]

    print("resolve missing qids")
    for match in verified:
        if match["filmId"] in qid_by_film:
            continue
        qid = resolve_missing(match["filmId"], match.get("title") or "", match.get("year"))
        if qid:
            qid_by_film[match["filmId"]] = qid
            details.setdefault(match["filmId"], {})["wikidataId"] = qid
        elif match["filmId"] in details:
            pass

    print("film entities", len(set(qid_by_film.values())))
    film_entities = entities(list(qid_by_film.values()), "labels|claims|sitelinks")

    referenced = []
    for entity in film_entities.values():
        if entity.get("missing"):
            continue
        for prop in ("P57", "P58", "P161", "P840", "P495", "P364", "P144", "P179", "P136"):
            referenced.extend(qids(entity, prop))
    print("related entities", len(set(referenced)))
    related = entities(referenced, "labels|claims|sitelinks")
    # Countries of citizenship may not be in the first hop.
    countries = []
    for entity in related.values():
        countries.extend(qids(entity, "P27"))
        countries.extend(qids(entity, "P297"))
    extra_ids = [qid for qid in countries if qid not in related]
    if extra_ids:
        related.update(entities(extra_ids, "labels|claims"))

    credits = []
    film_extra = {}
    director_ids = set()
    for film_id, qid in qid_by_film.items():
        entity = film_entities.get(qid) or {}
        if entity.get("missing"):
            continue
        directors = qids(entity, "P57")
        writers = qids(entity, "P58")[:6]
        cast = qids(entity, "P161")[:8]
        for order, person_id in enumerate(directors):
            person = named(related, person_id)
            if not person:
                continue
            director_ids.add(person_id)
            credits.append({"filmId": film_id, "personId": person_id, "name": person["name"], "role": "director", "order": order})
        for order, person_id in enumerate(writers):
            person = named(related, person_id)
            if not person:
                continue
            credits.append({"filmId": film_id, "personId": person_id, "name": person["name"], "role": "writer", "order": order})
        for order, person_id in enumerate(cast):
            person = named(related, person_id)
            if not person:
                continue
            credits.append({"filmId": film_id, "personId": person_id, "name": person["name"], "role": "cast", "order": order})

        extra = {}
        places = []
        for place_id in qids(entity, "P840"):
            place = named(related, place_id)
            if place:
                places.append(place)
        if places:
            extra["narrativePlaces"] = places
        origins = []
        for origin_id in qids(entity, "P495"):
            origin = country_record(related, origin_id)
            if origin:
                origins.append(origin)
        if origins:
            extra["originCountries"] = origins
        languages = []
        for lang_id in qids(entity, "P364"):
            lang = named(related, lang_id)
            if lang:
                languages.append(lang["name"])
        if languages:
            extra["languages"] = languages
        based = qids(entity, "P144")
        if based:
            item = named(related, based[0])
            if item:
                extra["basedOn"] = item
        series = qids(entity, "P179")
        if series:
            item = named(related, series[0])
            if item:
                extra["series"] = item
        runtime = duration_minutes(entity)
        if runtime:
            extra["runtimeMinutes"] = runtime
        if extra:
            film_extra[film_id] = extra

    print("portraits", len(director_ids))
    filenames = {}
    for person_id in director_ids:
        entity = related.get(person_id) or {}
        files = []
        for claim in entity.get("claims", {}).get("P18", []):
            value = ((claim.get("mainsnak") or {}).get("datavalue") or {}).get("value")
            if isinstance(value, str) and value.strip():
                files.append(value.strip())
        if files:
            filenames[person_id] = files[0]
    infos = imageinfo(list(filenames.values()))

    print("wikipedia")
    wiki_titles = []
    director_wiki = {}
    for person_id in director_ids:
        title = enwiki(related.get(person_id))
        if title:
            director_wiki[person_id] = title
            wiki_titles.append(title)
    film_wiki = {}
    for film_id, qid in qid_by_film.items():
        if (details.get(film_id) or {}).get("overview"):
            continue
        title = enwiki(film_entities.get(qid))
        if title:
            film_wiki[film_id] = title
            wiki_titles.append(title)
    extracts = wiki_extracts(wiki_titles)
    for film_id, title in film_wiki.items():
        article = extracts.get(title)
        if not article:
            continue
        film_extra.setdefault(film_id, {})["wikipedia"] = article

    by_person_films: dict[str, list[str]] = {}
    for credit in credits:
        if credit["role"] != "director":
            continue
        by_person_films.setdefault(credit["personId"], [])
        if credit["filmId"] not in by_person_films[credit["personId"]]:
            by_person_films[credit["personId"]].append(credit["filmId"])

    used_slugs: dict[str, str] = {}
    directors = []
    for person_id in sorted(director_ids, key=lambda item: label_of(related.get(item)).lower()):
        name = label_of(related.get(person_id))
        if not name or not by_person_films.get(person_id):
            continue
        base = slugify(name) or person_id.lower()
        slug = base
        if slug in used_slugs and used_slugs[slug] != person_id:
            slug = f"{base}-{person_id.lower()}"
        used_slugs[slug] = person_id
        record = {
            "id": person_id,
            "wikidataId": person_id,
            "slug": slug,
            "name": name,
            "role": "director",
            "filmIds": by_person_films[person_id],
        }
        countries = []
        seen_countries = set()
        for country_id in qids(related.get(person_id) or {}, "P27"):
            country = country_record(related, country_id)
            if not country or country["wikidataId"] in seen_countries:
                continue
            seen_countries.add(country["wikidataId"])
            countries.append(country)
        if countries:
            record["countries"] = countries
        photo = portrait(infos.get(filenames.get(person_id, "")))
        if photo:
            record["portrait"] = photo
        article = extracts.get(director_wiki.get(person_id, ""))
        if article:
            record["wikipedia"] = article
        directors.append(record)

    slug_by_person = {director["id"]: director["slug"] for director in directors}
    for credit in credits:
        person_slug = slug_by_person.get(credit["personId"])
        if not person_slug:
            base = slugify(credit["name"]) or credit["personId"].lower()
            person_slug = base if base not in used_slugs or used_slugs.get(base) == credit["personId"] else f"{base}-{credit['personId'].lower()}"
            used_slugs[person_slug] = credit["personId"]
            slug_by_person[credit["personId"]] = person_slug
        credit["slug"] = person_slug

    people = {
        "version": 1,
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "source": "Wikidata P57, P58, P161, P18, P27, P840, P495, P364, P144, P179 and English Wikipedia leads. Credits are vSeeBox-verified titles only.",
        "index": {
            "kind": "directors",
            "slugField": "slug",
            "nameField": "name",
            "idField": "wikidataId",
            "filmsField": "filmIds",
        },
        "directors": directors,
        "credits": credits,
        "films": film_extra,
    }
    detail_doc = {
        "version": 1,
        "generatedAt": people["generatedAt"],
        "source": "https://watchonvseebox.com/api/v1 title payloads for vSeeBox-verified matches.",
        "titles": details,
    }
    people_path = ROOT / "data" / "people" / "people.json"
    detail_path = ROOT / "data" / "catalog" / "details.json"
    people_path.parent.mkdir(parents=True, exist_ok=True)
    people_path.write_text(json.dumps(people, ensure_ascii=False, separators=(",", ":")))
    detail_path.write_text(json.dumps(detail_doc, ensure_ascii=False, separators=(",", ":")))
    print("directors", len(directors), "credits", len(credits), "details", len(details), "film extras", len(film_extra))


if __name__ == "__main__":
    main()
