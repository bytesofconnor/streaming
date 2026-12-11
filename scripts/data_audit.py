#!/usr/bin/env python3
"""Numbers for DATA_AUDIT.md. Reads the generated JSON and rechecks a sample live."""

from __future__ import annotations

import json
import os
import random
import time
import urllib.parse
import urllib.request
from collections import Counter, defaultdict
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
UA = {"User-Agent": "vSeeBoxRemote/1.0 (data audit)", "Accept": "application/json", "Accept-Encoding": "identity"}
CHICAGO = ZoneInfo("America/Chicago")

# Prize slots the pipeline is built to collect when the ceremony awards them.
# Festivals whose slate changes size are listed as None and reported as found-only.
EXPECTED_SLOTS = {
    "oscars": 11,
    "globes": 12,
    "bafta": 11,
    "cannes": 8,
    "venice": 6,
    "sundance": 12,
    "berlin": 7,
    "afa": 5,
    "horse": 5,
    "busan": None,
    "tokyo": 4,
    "ariel": 5,
    "guadalajara": 2,
    "morelia": 2,
    "platino": 4,
    "mar-del-plata": 1,
    "fenavid": None,
    "ifta": 5,
    "galway": None,
    "dublin": None,
}
SLOT_NOTES = {
    "oscars": "Picture, directing, four acting awards, original and adapted screenplay, international, animated, documentary.",
    "globes": "Drama and musical/comedy pictures, animated picture, non-English picture, director, screenplay, four lead acting awards, two supporting awards. Documentary is not in the allow-list.",
    "bafta": "Best film, director, four acting awards, original and adapted screenplay, film not in English, animated, documentary.",
    "cannes": "Palme d'Or, Grand Prix, Jury Prize, director, actor, actress, screenplay, Caméra d'Or. Competition titles are not in this count.",
    "venice": "Golden Lion, Grand Jury Prize, Silver Lion, both Volpi Cups, screenplay.",
    "sundance": "Jury and audience for U.S. dramatic, U.S. documentary, world dramatic, and world documentary, plus four directing awards.",
    "berlin": "Golden Bear, Grand Jury Prize, Jury Prize, director, leading performance, supporting performance, screenplay.",
    "afa": "Best film, director, actor, actress, screenplay.",
    "horse": "Best narrative feature, director, leading actor, leading actress, original screenplay.",
    "busan": "New Currents and Kim Jiseok. The page often names more than one film. No fixed slot count.",
    "tokyo": "Grand Prix, director, actor, actress.",
    "ariel": "Best picture, director, actor, actress, original screenplay.",
    "guadalajara": "Mezcal best Mexican feature and the Ibero-American feature prize.",
    "morelia": "Top Mexican feature and top Mexican documentary.",
    "platino": "Best Ibero-American film, director, actor, actress.",
    "mar-del-plata": "Golden Ástor for best film.",
    "fenavid": "Feature prizes only. A full year was not verified, so there is no expected slot count.",
    "ifta": "Best film, director, lead actor, lead actress, script.",
    "galway": "Best Irish Feature every year we could verify, plus the Audience Award only when the archive names it.",
    "dublin": "Audience Award and Dublin Film Critics' Circle Best Irish Film, only when a page names them.",
}
SPECIFIC_FUTURE = {"near-future", "far-future", "distant-future", "post-apocalyptic", "space-colonization"}
SPECIFIC_TECH = {"silicon-valley", "pc-internet", "dot-com", "social-media", "ai-era"}
SOCCER = [
    ("eng.1", "Premier League"),
    ("eng.2", "Championship"),
    ("uefa.champions", "Champions League"),
    ("uefa.europa", "Europa League"),
    ("eng.fa", "FA Cup"),
    ("eng.league_cup", "Carabao Cup"),
    ("esp.1", "La Liga"),
    ("ita.1", "Serie A"),
    ("ger.1", "Bundesliga"),
    ("fra.1", "Ligue 1"),
    ("usa.1", "MLS"),
]


def load(rel, fallback):
    path = ROOT / rel
    if not path.exists():
        return fallback
    return json.loads(path.read_text())


def get_json(url: str):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=45) as res:
        return json.loads(res.read().decode())


def awards_section(awards, matches):
    films = {film["id"]: film for film in awards.get("films", [])}
    by_match = {row["filmId"]: row for row in matches.get("matches", [])}
    rows = []
    bodies = {body["id"]: body["name"] for body in awards.get("bodies", [])}
    grouped = defaultdict(list)
    for entry in awards.get("entries", []):
        if entry.get("result") == "winner":
            grouped[(entry["bodyId"], entry["year"])].append(entry)
    grouped_all = defaultdict(list)
    for entry in awards.get("entries", []):
        grouped_all[(entry["bodyId"], entry["year"])].append(entry)
    for body_id, name in bodies.items():
        for year in range(2011, 2027):
            winners = grouped.get((body_id, year), [])
            year_rows = grouped_all.get((body_id, year), [])
            nominees = [row for row in year_rows if row.get("result") == "nominee"]
            competition = [row for row in year_rows if row.get("result") == "competition"]
            film_ids = sorted({row["filmId"] for row in year_rows})
            winner_ids = sorted({row["filmId"] for row in winners})
            checked = [film_id for film_id in film_ids if by_match.get(film_id, {}).get("checked")]
            on = [film_id for film_id in checked if by_match.get(film_id, {}).get("onVsee")]
            winner_on = [
                film_id for film_id in winner_ids
                if by_match.get(film_id, {}).get("checked") and by_match.get(film_id, {}).get("onVsee")
            ]
            on_box_ids = sorted({
                row["filmId"] for row in year_rows if row.get("availability") == "on-vseebox"
            })
            expected = EXPECTED_SLOTS.get(body_id)
            rows.append({
                "bodyId": body_id,
                "body": name,
                "year": year,
                "winners": len(winners),
                "nominees": len(nominees),
                "competition": len(competition),
                "winnersFound": len(winners),
                "expected": expected,
                "uniqueFilms": len(film_ids),
                "winnerFilms": len(winner_ids),
                "checked": len(checked),
                "onVsee": len(on),
                "onBoxTitles": len(on_box_ids),
                "winnerFilmsOnVsee": len(winner_on),
                "matchPercentOfChecked": round(100 * len(on) / len(checked), 1) if checked else None,
                "categories": sorted({row["category"] for row in winners}),
            })
    return {
        "films": len(films),
        "entries": len(awards.get("entries", [])),
        "winners": sum(1 for row in awards.get("entries", []) if row.get("result") == "winner"),
        "nominees": sum(1 for row in awards.get("entries", []) if row.get("result") == "nominee"),
        "competition": sum(1 for row in awards.get("entries", []) if row.get("result") == "competition"),
        "withImdb": awards.get("coverage", {}).get("withImdb"),
        "withQid": awards.get("coverage", {}).get("withQid"),
        "omissions": awards.get("omissions", []),
        "matchComplete": bool(matches.get("complete")),
        "matchRows": len(matches.get("matches", [])),
        "years": rows,
        "slotNotes": SLOT_NOTES,
    }


def graph_section(graph):
    titles = {row["id"]: row for row in graph.get("titles", [])}
    eras = {row["id"]: row for row in graph.get("eras", [])}
    places = {row["id"]: row for row in graph.get("places", [])}
    era_counts = Counter(tag["eraId"] for tag in graph.get("eraTags", []))
    per_era = []
    for era in graph.get("eras", []):
        per_era.append({
            "id": era["id"],
            "name": era["name"],
            "parentId": era.get("parentId"),
            "titles": era_counts.get(era["id"], 0),
        })
    thinnest = sorted(per_era, key=lambda row: (row["titles"], row["name"]))[:10]

    by_title_eras = defaultdict(set)
    for tag in graph.get("eraTags", []):
        by_title_eras[tag["titleId"]].add(tag["eraId"])

    suspicious = []
    for tag in graph.get("eraTags", []):
        reasons = []
        src = tag["source"]
        era_id = tag["eraId"]
        owned = by_title_eras[tag["titleId"]]
        if era_id == "future" and owned & SPECIFIC_FUTURE:
            reasons.append("general Future is still on a title that also has a specific future era")
        if era_id == "technology" and owned & SPECIFIC_TECH:
            reasons.append("general Technology is still on a title that also has a specific tech era")
        if "Films about the Internet" in src and era_id != "technology":
            reasons.append("the Internet category was filed under a specific decade")
        if "Films about computers" in src and era_id != "technology":
            reasons.append("the computers category was filed under a specific decade")
        if "Pirate films" in src:
            reasons.append("Pirate films was mapped to Age of Exploration; the category is broader than that era")
        if "Western (genre)" in src or src.startswith("wikidata:P136"):
            if era_id == "wild-west":
                reasons.append("a Western genre label was used as a Wild West setting")
        if reasons:
            film = titles.get(tag["titleId"], {})
            suspicious.append({
                "title": film.get("title"),
                "year": film.get("year"),
                "qid": film.get("wikidataId"),
                "era": eras.get(era_id, {}).get("name", era_id),
                "source": src,
                "reasons": reasons,
            })
    # One example per reason family, then the rest, capped later by the report.
    suspicious.sort(key=lambda row: (row["reasons"][0], row["title"] or ""))

    # Unique titles per place, then roll countries up through parentId.
    direct = defaultdict(set)
    for tag in graph.get("geoTags", []):
        direct[tag["placeId"]].add(tag["titleId"])

    def chain(place_id):
        seen = []
        while place_id and place_id in places and place_id not in seen:
            seen.append(place_id)
            place_id = places[place_id].get("parentId")
        return seen

    rolled = defaultdict(set)
    for place_id, title_ids in direct.items():
        for ancestor in chain(place_id):
            rolled[ancestor].update(title_ids)

    def place_rows(level):
        rows = []
        for place in graph.get("places", []):
            if place["level"] != level:
                continue
            rows.append({
                "id": place["id"],
                "name": place["name"],
                "parentId": place.get("parentId"),
                "titles": len(rolled.get(place["id"], ())),
                "direct": len(direct.get(place["id"], ())),
            })
        rows.sort(key=lambda row: (-row["titles"], row["name"]))
        return rows

    regions = place_rows("region")
    continents = place_rows("continent")
    countries = place_rows("country")
    return {
        "titles": len(titles),
        "eraTags": len(graph.get("eraTags", [])),
        "geoTags": len(graph.get("geoTags", [])),
        "perEra": sorted(per_era, key=lambda row: (-row["titles"], row["name"])),
        "thinnestEras": thinnest,
        "continents": continents,
        "regions": regions,
        "thinnestRegions": sorted(regions, key=lambda row: (row["titles"], row["name"]))[:10],
        "countriesWith1": sum(1 for row in countries if row["titles"] >= 1),
        "countriesWith10": sum(1 for row in countries if row["titles"] >= 10),
        "countriesWith50": sum(1 for row in countries if row["titles"] >= 50),
        "topCountries": countries[:15],
        "missingCategories": graph.get("coverage", {}).get("missingCategories", []),
        "suspicious": suspicious,
        "titlesById": titles,
        "places": places,
    }


def sample_links(graph, seed=20261210):
    rng = random.Random(seed)
    titles = {row["id"]: row for row in graph["titles"]}
    era_pool = [tag for tag in graph["eraTags"] if tag["titleId"] in titles and titles[tag["titleId"]].get("wikidataId")]
    country_pool = [
        tag for tag in graph["geoTags"]
        if str(tag["placeId"]).startswith("country:") and tag["titleId"] in titles and titles[tag["titleId"]].get("wikidataId")
    ]
    return rng.sample(era_pool, 10), rng.sample(country_pool, 10)


_ENTITY_CACHE: dict[str, dict] = {}


def entity(qid: str) -> dict:
    if qid in _ENTITY_CACHE:
        return _ENTITY_CACHE[qid]
    data = get_json("https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode({
        "action": "wbgetentities",
        "ids": qid,
        "props": "claims",
        "format": "json",
    }))
    found = (data.get("entities") or {}).get(qid) or {}
    _ENTITY_CACHE[qid] = found
    time.sleep(0.35)
    return found


def claim_ids(qid: str, prop: str) -> list[str]:
    found = []
    for claim in (entity(qid).get("claims") or {}).get(prop, []):
        value = claim.get("mainsnak", {}).get("datavalue", {}).get("value")
        if isinstance(value, dict) and value.get("id"):
            found.append(value["id"])
        elif isinstance(value, str):
            found.append(value)
    return found


def country_iso(qid: str) -> str | None:
    for value in claim_ids(qid, "P297"):
        if len(value) == 2:
            return value.upper()
    return None


def country_iso_from_place(qid: str, depth: int = 0) -> str | None:
    if depth > 6:
        return None
    direct = country_iso(qid)
    if direct:
        return direct
    for parent in claim_ids(qid, "P17")[:1]:
        code = country_iso(parent)
        if code:
            return code
    for admin in claim_ids(qid, "P131")[:1]:
        code = country_iso_from_place(admin, depth + 1)
        if code:
            return code
    return None


def verify(graph, era_sample, country_sample):
    titles = {row["id"]: row for row in graph["titles"]}
    qids = []
    for tag in era_sample + country_sample:
        qid = titles[tag["titleId"]].get("wikidataId")
        if qid:
            qids.append(qid)
    qids = sorted(set(qids))
    entities = get_json("https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode({
        "action": "wbgetentities",
        "ids": "|".join(qids),
        "props": "claims|sitelinks",
        "format": "json",
    })).get("entities", {})
    time.sleep(0.4)

    pages = []
    for qid in qids:
        title = ((entities.get(qid) or {}).get("sitelinks") or {}).get("enwiki", {}).get("title")
        if title:
            pages.append(title)
    categories = {}
    for page_title in pages:
        names = set()
        cont = {}
        while True:
            data = get_json("https://en.wikipedia.org/w/api.php?" + urllib.parse.urlencode({
                "action": "query",
                "prop": "categories",
                "cllimit": "max",
                "titles": page_title,
                "format": "json",
                **cont,
            }))
            for page in data.get("query", {}).get("pages", {}).values():
                names.update(row["title"].removeprefix("Category:") for row in page.get("categories", []))
            cont = data.get("continue") or {}
            if not cont:
                break
        categories[page_title] = names
        time.sleep(0.2)

    def claims(qid, prop):
        found = []
        for claim in ((entities.get(qid) or {}).get("claims") or {}).get(prop, []):
            value = claim.get("mainsnak", {}).get("datavalue", {}).get("value")
            if isinstance(value, dict) and value.get("id"):
                found.append(value["id"])
        return found

    def page_title(qid):
        return ((entities.get(qid) or {}).get("sitelinks") or {}).get("enwiki", {}).get("title")

    checked = []
    for kind, tag in [("era", row) for row in era_sample] + [("country", row) for row in country_sample]:
        film = titles[tag["titleId"]]
        qid = film["wikidataId"]
        src = tag["source"]
        verdict = "not-verifiable"
        detail = ""
        if src.startswith("wikipedia-category:"):
            cat = src.split(":", 1)[1]
            page = page_title(qid)
            if not page:
                verdict = "not-verifiable"
                detail = "No English Wikipedia sitelink on the Wikidata item."
            elif cat in categories.get(page, set()):
                verdict = "supported"
                detail = f"English Wikipedia still lists Category:{cat}."
            else:
                verdict = "wrong"
                detail = f"Category:{cat} is not on the English Wikipedia page {page}."
        elif src.startswith("wikidata:"):
            parts = src.split(":")
            prop = parts[1] if len(parts) > 1 else ""
            target = parts[2] if len(parts) > 2 else ""
            have = claims(qid, prop)
            if target and target in have:
                verdict = "supported"
                detail = f"{prop} still points at {target}."
                if kind == "country":
                    iso = str(tag.get("placeId") or "").removeprefix("country:")
                    resolved = country_iso(target) if prop == "P495" else country_iso_from_place(target)
                    if resolved and iso and resolved != iso:
                        verdict = "wrong"
                        detail = f"{prop} {target} resolves to {resolved}, not {iso}."
                    elif resolved:
                        detail += f" That item's country code is {resolved}."
                    else:
                        detail += " The country code could not be read from Wikidata, so the rollup was not rechecked."
            elif target:
                verdict = "wrong"
                detail = f"{prop} on {qid} does not include {target}."
            else:
                verdict = "not-verifiable"
                detail = "Source did not name a statement id."
        checked.append({
            "kind": kind,
            "title": film.get("title"),
            "year": film.get("year"),
            "qid": qid,
            "link": tag.get("eraId") or tag.get("placeId"),
            "role": tag.get("role"),
            "source": src,
            "verdict": verdict,
            "detail": detail,
        })
    return checked


def soccer_section():
    start = datetime.now(CHICAGO).date()
    days = [start + timedelta(days=offset) for offset in range(7)]
    stamps = [day.strftime("%Y%m%d") for day in days]
    leagues = []
    crest_sides = 0
    crests = 0
    for league_id, name in SOCCER:
        fixtures = []
        seen = set()
        errors = []
        for stamp in stamps:
            try:
                payload = get_json(f"https://site.api.espn.com/apis/site/v2/sports/soccer/{league_id}/scoreboard?dates={stamp}")
            except Exception as exc:
                errors.append(f"{stamp}: {exc}")
                continue
            for event in payload.get("events") or []:
                event_id = str(event.get("id") or "")
                if event_id in seen:
                    continue
                seen.add(event_id)
                comp = ((event.get("competitions") or [None])[0]) or {}
                sides = []
                for side in comp.get("competitors") or []:
                    team = side.get("team") or {}
                    crest_sides += 1
                    logo = team.get("logo") or ""
                    if logo:
                        crests += 1
                    sides.append(team.get("displayName") or team.get("name") or "")
                fixtures.append({
                    "id": event_id,
                    "date": event.get("date"),
                    "name": event.get("name") or " · ".join(sides),
                })
            time.sleep(0.15)
        leagues.append({
            "id": league_id,
            "name": name,
            "fixtures": len(fixtures),
            "sample": [row["name"] for row in fixtures[:3]],
            "errors": errors,
        })
    return {
        "window": [days[0].isoformat(), days[-1].isoformat()],
        "timezone": "America/Chicago",
        "leagues": leagues,
        "crestSides": crest_sides,
        "crests": crests,
        "crestPercent": round(100 * crests / crest_sides, 1) if crest_sides else None,
    }


def artwork_section(awards, graph, matches):
    films = {}
    for film in awards.get("films", []):
        films[film["id"]] = film
    for film in graph.get("titles", []):
        films.setdefault(film["id"], film)
    by_match = {row["filmId"]: row for row in matches.get("matches", [])}
    commons = load("data/artwork/commons.json", {}).get("images", {})
    poster = backdrop = 0
    vsee_poster = commons_poster = 0
    for film_id in films:
        art = (by_match.get(film_id) or {}).get("artwork") or {}
        common = commons.get(film_id) or {}
        has_vsee = bool((art.get("poster") or {}).get("url"))
        has_commons = bool((common.get("poster") or {}).get("url"))
        if has_vsee or has_commons:
            poster += 1
        if has_vsee:
            vsee_poster += 1
        if has_commons:
            commons_poster += 1
        if (art.get("backdrop") or {}).get("url") or (common.get("backdrop") or {}).get("url"):
            backdrop += 1
    total = len(films) or 1
    checked = [row for row in by_match.values() if row.get("checked")]
    on = [row for row in checked if row.get("onVsee")]
    on_poster = sum(1 for row in on if (row.get("artwork") or {}).get("poster"))
    on_backdrop = sum(1 for row in on if (row.get("artwork") or {}).get("backdrop"))
    return {
        "datasetTitles": len(films),
        "withPoster": poster,
        "withBackdrop": backdrop,
        "posterPercent": round(100 * poster / total, 1),
        "backdropPercent": round(100 * backdrop / total, 1),
        "postersFromCatalog": vsee_poster,
        "postersFromCommons": commons_poster,
        "commonsKept": len(commons),
        "commonsRejected": load("data/artwork/commons.json", {}).get("rejectedUnlicensed"),
        "checked": len(checked),
        "onVsee": len(on),
        "onVseeWithPoster": on_poster,
        "onVseeWithBackdrop": on_backdrop,
        "onVseePosterPercent": round(100 * on_poster / len(on), 1) if on else None,
        "onVseeBackdropPercent": round(100 * on_backdrop / len(on), 1) if on else None,
        "matchComplete": bool(matches.get("complete")),
    }


def vsee_section():
    out = {"ok": False}
    try:
        meta = get_json("https://watchonvseebox.com/api/v1/meta")
        out["meta"] = meta if isinstance(meta, dict) else {"rawType": type(meta).__name__}
    except Exception as exc:
        out["metaError"] = str(exc)
        return out
    try:
        live = get_json("https://watchonvseebox.com/api/v1/live/now?per_page=5")
    except Exception as exc:
        out["liveError"] = str(exc)
        out["ok"] = True
        return out
    rows = live.get("results") or live.get("data") or live.get("channels") or []
    if isinstance(live, list):
        rows = live
    sample = None
    if rows:
        channel = (rows[0].get("channel") or rows[0]) if isinstance(rows[0], dict) else {}
        sample = {
            "number": channel.get("number"),
            "name": channel.get("name"),
            "slug": channel.get("slug"),
            "keys": sorted(channel.keys()) if isinstance(channel, dict) else [],
        }
    categories = {}
    for name in ("sports", "movies", "news", "uk"):
        try:
            payload = get_json(f"https://watchonvseebox.com/api/v1/live/now?category={name}&per_page=1")
            categories[name] = payload.get("total") if isinstance(payload, dict) else None
            time.sleep(0.6)
        except Exception as exc:
            categories[name] = str(exc)
    out.update({
        "ok": True,
        "liveTotal": live.get("total") if isinstance(live, dict) else None,
        "liveKeys": sorted(live.keys()) if isinstance(live, dict) else [],
        "sampleChannel": sample,
        "channelNumberPresent": bool(sample and sample.get("number")),
        "categoryTotals": categories,
    })
    return out


def main():
    awards = load("data/awards/awards.json", {})
    graph = load("data/graph/graph.json", {})
    matches = load("data/catalog/matches.json", {})
    print("sampling", flush=True)
    era_sample, country_sample = sample_links(graph)
    print("wikidata", flush=True)
    checked = verify(graph, era_sample, country_sample)
    print("soccer", flush=True)
    soccer = soccer_section()
    if os.environ.get("AUDIT_VSEE") == "1":
        print("vsee", flush=True)
        vsee = vsee_section()
    else:
        print("vsee skipped", flush=True)
        vsee = {"ok": False, "skipped": True}
    graph_stats = graph_section(graph)
    graph_stats.pop("titlesById", None)
    graph_stats.pop("places", None)
    report = {
        "generatedAt": datetime.now(ZoneInfo("UTC")).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "awards": awards_section(awards, matches),
        "graph": graph_stats,
        "spotCheck": checked,
        "soccer": soccer,
        "artwork": artwork_section(awards, graph, matches),
        "vsee": vsee,
    }
    out = ROOT / "data" / "audit" / "stats.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(report, indent=2))
    print("wrote", out)
    wrong = [row for row in checked if row["verdict"] == "wrong"]
    print("spot", len(checked), "wrong", len(wrong))
    print("match complete", matches.get("complete"), "rows", len(matches.get("matches", [])))


if __name__ == "__main__":
    main()
