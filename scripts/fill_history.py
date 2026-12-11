#!/usr/bin/env python3
"""Add era tags from Wikidata statements and Wikipedia categories.

A work is tagged only when a recorded source says so:

- P2408 narrative set in period, when that period is an anchor for the era
- P921 main subject, when the subject is that anchor
- P921 of a person or event whose time period (P2348) or part-of (P361)
  link is exactly one anchor, and whose own dates are not outside the era
- Wikipedia categories whose titles say "set in" or "about" the period
- P144 based on the Bible or one of its books, and P921, P674, or P180 for a
  named historical figure
- a narrative location only when a date qualifier or narrative period falls
  inside the era
- sword-and-sandal films for the ancient world, pirate films for the age of
  exploration, Westerns only with a frontier or 1860s–1890s setting, and
  wuxia films only with a dynasty or Three Kingdoms category

Genre categories are removed and never added on their own. Silicon Valley in 1970–1989
and the personal-computer era need a period statement inside those years;
a place name or a device is not enough. Release year is never used.
Future buckets are left to the categories and years already on the graph.
"""

from __future__ import annotations

import hashlib
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from collections import Counter, defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from build_graph import ERAS  # noqa: E402
from era_sources import (  # noqa: E402
    ANCHORS,
    CATEGORIES,
    DROP_SOURCES,
    DYNASTY_CATEGORIES,
    JUNK_TYPES,
    KNOWN_WORK,
    PLACES_WITH_DATES,
    SHOW_TYPES,
    SUBJECTS,
    THIN_ERAS,
    WESTERN_DECADE_CATEGORIES,
    WORK_ROOTS,
)

ROOT = Path(__file__).resolve().parents[1]
GRAPH = ROOT / "data" / "graph" / "graph.json"
BEFORE = ROOT / "data" / "audit" / "era-before.json"
NEW_TAGS = Path("/tmp/stream-city-new-era-tags.json")
ENTITY_CACHE = Path("/tmp/stream-city-entities.json")
SEARCH_CACHE = Path("/tmp/stream-city-wd-search")
CAT_CACHE = Path("/tmp/stream-city-wiki-cats")
UA = {"User-Agent": "StreamCity/1.0 (history eras)", "Accept-Encoding": "identity"}

JUNK_TITLE = re.compile(
    r"^(list of|lists of|timeline of|index of|outline of|portrayal of|portal:|category:|template:|films set in|films about|television series set in|television series about)| in film$",
    re.I,
)
DISAMBIG = re.compile(
    r"\s+\((?=[^)]{0,48}\))[^)]*\b(?:feature film|animated film|television film|tv film|short film|films|film|television series|tv series|television miniseries|tv miniseries|miniseries|mini-series|film series|animated series)\b[^)]*\)\s*$",
    re.I,
)


def clean_title(title: str) -> str:
    value = (title or "").strip()
    previous = None
    while previous != value:
        previous = value
        value = DISAMBIG.sub("", value).strip()
    return value


def get(url: str):
    delay = 2
    last = None
    for _ in range(6):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=60) as res:
                return json.loads(res.read().decode())
        except Exception as exc:  # noqa: BLE001
            last = exc
            time.sleep(delay)
            delay = min(delay * 2, 30)
    raise last


def load_json(path: Path, fallback):
    if path.exists() and path.stat().st_size > 2:
        try:
            return json.loads(path.read_text())
        except json.JSONDecodeError:
            return fallback
    return fallback


def save_json(path: Path, payload):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload))


ENTITIES = load_json(ENTITY_CACHE, {})


def flush_entities():
    save_json(ENTITY_CACHE, ENTITIES)


def fetch_entities(qids: list[str]):
    missing = [qid for qid in qids if qid not in ENTITIES and qid.startswith("Q")]
    for i in range(0, len(missing), 40):
        chunk = missing[i : i + 40]
        data = get("https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode({
            "action": "wbgetentities",
            "ids": "|".join(chunk),
            "props": "claims|labels|aliases",
            "languages": "en",
            "format": "json",
        }))
        ENTITIES.update(data.get("entities") or {})
        flush_entities()
        time.sleep(0.25)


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


def label_of(ent: dict, fallback: str = "") -> str:
    return ((ent.get("labels") or {}).get("en") or {}).get("value") or fallback


def norm_label(value: str) -> str:
    value = (value or "").casefold().replace("–", "-").replace("—", "-")
    return re.sub(r"\s+", " ", value).strip()


def overlaps_era(ent: dict, era: dict) -> bool:
    starts = claim_years(ent, "P580")
    ends = claim_years(ent, "P582")
    points = claim_years(ent, "P585")
    if not starts and not ends and not points:
        return True
    if points and not starts and not ends:
        return any(era["start"] <= year <= era["end"] for year in points)
    start = min(starts or ends or points)
    end = max(ends or starts or points)
    return not (end < era["start"] or start > era["end"])


def contained_in(ent: dict, start: int, end: int) -> bool:
    starts = claim_years(ent, "P580")
    ends = claim_years(ent, "P582")
    points = claim_years(ent, "P585")
    if points and not starts and not ends:
        return any(start <= year <= end for year in points)
    if not starts or not ends:
        return False
    return start <= min(starts) and max(ends) <= end


SUBCLASS: dict[str, bool] = {}


def prefetch_types(qids: list[str]) -> None:
    """Load P31 types and their P279 parents in batches so is_work does not crawl one at a time."""
    frontier = set()
    for qid in qids:
        ent = ENTITIES.get(qid) or {}
        frontier.update(claim_ids(ent, "P31"))
    for _depth in range(4):
        fetch_entities(sorted(frontier))
        nxt = set()
        for type_id in frontier:
            nxt.update(claim_ids(ENTITIES.get(type_id) or {}, "P279"))
        nxt = {item for item in nxt if item not in ENTITIES}
        if not nxt:
            return
        frontier = nxt
    fetch_entities(sorted(frontier))


def is_under(qid: str, roots: set[str], depth: int = 0) -> bool:
    if qid in roots:
        return True
    # Known subclasses only count for the root they belong to.
    if "Q11424" in roots and qid in KNOWN_WORK and qid not in SHOW_TYPES:
        return True
    if roots & {"Q5398426", "Q1259759"} and qid in SHOW_TYPES:
        return True
    if qid in JUNK_TYPES or depth > 4:
        return False
    cached = SUBCLASS.get(qid + ":" + ",".join(sorted(roots)))
    if cached is not None:
        return cached
    fetch_entities([qid])
    ent = ENTITIES.get(qid) or {}
    ok = False
    for parent in claim_ids(ent, "P279")[:8]:
        if is_under(parent, roots, depth + 1):
            ok = True
            break
    SUBCLASS[qid + ":" + ",".join(sorted(roots))] = ok
    return ok


def is_work(ent: dict) -> bool:
    ids = set(claim_ids(ent, "P31"))
    if not ids or ids & {"Q13406463", "Q4167410", "Q4167836", "Q5"}:
        return False
    for qid in ids:
        if qid in JUNK_TYPES and qid not in KNOWN_WORK:
            continue
        if is_under(qid, WORK_ROOTS):
            return True
    return False


def is_show(ent: dict) -> bool:
    ids = set(claim_ids(ent, "P31"))
    if ids & SHOW_TYPES:
        return True
    for qid in ids:
        if is_under(qid, {"Q5398426", "Q1259759"}):
            return True
    return False


def imdb_of(ent: dict) -> str | None:
    for claim in (ent.get("claims") or {}).get("P345", []):
        value = claim.get("mainsnak", {}).get("datavalue", {}).get("value")
        if isinstance(value, str) and value.startswith("tt"):
            return value
    return None


def year_of(ent: dict) -> int | None:
    years = claim_years(ent, "P577") or claim_years(ent, "P580")
    return years[0] if years else None


def alt_titles(ent: dict, primary: str) -> list[str]:
    found = []
    for lab in (ent.get("labels") or {}).values():
        if lab.get("value"):
            found.append(lab["value"])
    for group in (ent.get("aliases") or {}).values():
        for alias in group:
            if alias.get("value"):
                found.append(alias["value"])
    out = []
    seen = {primary.casefold()}
    for value in found:
        key = value.casefold()
        if key in seen:
            continue
        seen.add(key)
        out.append(value)
        if len(out) >= 8:
            break
    return out


def search_qids(query: str, limit: int) -> list[str]:
    SEARCH_CACHE.mkdir(parents=True, exist_ok=True)
    digest = hashlib.sha256(f"{query}|{limit}".encode()).hexdigest()
    cache = SEARCH_CACHE / f"{digest}.json"
    if cache.exists():
        return json.loads(cache.read_text())
    found = []
    offset = 0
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
        hits = data.get("query", {}).get("search", [])
        if not hits:
            break
        for hit in hits:
            title = hit.get("title") or ""
            if title.startswith("Q"):
                found.append(title)
        offset += len(hits)
        total = (data.get("query") or {}).get("searchinfo", {}).get("totalhits")
        if total is not None and offset >= total:
            break
        if "continue" not in data and len(hits) < 50:
            break
        time.sleep(0.2)
    found = found[:limit]
    cache.write_text(json.dumps(found))
    time.sleep(0.15)
    return found


def category_members(title: str, limit: int = 250) -> list[str]:
    CAT_CACHE.mkdir(parents=True, exist_ok=True)
    safe = re.sub(r"[^A-Za-z0-9]+", "_", title)[:80]
    cache = CAT_CACHE / f"{safe}-{limit}.json"
    if cache.exists():
        return json.loads(cache.read_text())
    pages = []
    cont = {}
    while len(pages) < limit:
        params = {
            "action": "query",
            "list": "categorymembers",
            "cmtitle": f"Category:{title}",
            "cmlimit": str(min(50, limit - len(pages))),
            "cmtype": "page",
            "cmnamespace": "0",
            "format": "json",
        }
        params.update(cont)
        try:
            data = get("https://en.wikipedia.org/w/api.php?" + urllib.parse.urlencode(params))
        except Exception as exc:  # noqa: BLE001
            print(" category fail", title, exc, flush=True)
            return pages
        if data.get("error"):
            return pages
        batch = data.get("query", {}).get("categorymembers", [])
        if not batch and not pages:
            cache.write_text("[]")
            return []
        for member in batch:
            pages.append(member["title"])
        cont = data.get("continue") or {}
        if not cont:
            break
        time.sleep(0.15)
    pages = pages[:limit]
    cache.write_text(json.dumps(pages))
    return pages


def resolve_pages(pages: list[str]) -> dict[str, str]:
    found = {}
    for i in range(0, len(pages), 40):
        chunk = pages[i : i + 40]
        data = get("https://en.wikipedia.org/w/api.php?" + urllib.parse.urlencode({
            "action": "query",
            "prop": "pageprops",
            "ppprop": "wikibase_item",
            "redirects": "1",
            "titles": "|".join(chunk),
            "format": "json",
        }))
        page_q = {}
        for page in data.get("query", {}).get("pages", {}).values():
            qid = (page.get("pageprops") or {}).get("wikibase_item")
            if qid:
                page_q[page["title"]] = qid
        for redirect in data.get("query", {}).get("redirects", []):
            target = page_q.get(redirect.get("to"))
            if target and redirect.get("from"):
                page_q[redirect["from"]] = target
        found.update(page_q)
        time.sleep(0.15)
    return found


def qualifier_years(claim: dict) -> list[int]:
    years = []
    for prop in ("P585", "P580", "P582"):
        for qualifier in (claim.get("qualifiers") or {}).get(prop, []):
            value = qualifier.get("datavalue", {}).get("value") or {}
            if isinstance(value, dict) and value.get("time"):
                match = re.search(r"([+-]?\d+)", value["time"])
                if match:
                    years.append(int(match.group(1)))
    return years


def category_page_set(titles: list[str], limit: int = 400) -> set[str]:
    pages = set()
    for title in titles:
        pages.update(category_members(title, limit))
    return pages


def western_decade_pages() -> dict[str, str]:
    """Pages set in the 1860s–1890s that Wikipedia also files as a Western."""
    found = {}
    for title in WESTERN_DECADE_CATEGORIES:
        pages = [page for page in category_members(title, 400) if not JUNK_TITLE.search(page)]
        for i in range(0, len(pages), 20):
            chunk = pages[i : i + 20]
            try:
                data = get("https://en.wikipedia.org/w/api.php?" + urllib.parse.urlencode({
                    "action": "query",
                    "prop": "categories",
                    "cllimit": "max",
                    "titles": "|".join(chunk),
                    "format": "json",
                }))
            except Exception as exc:  # noqa: BLE001
                print(" western categories fail", title, exc, flush=True)
                continue
            for page in data.get("query", {}).get("pages", {}).values():
                cats = [cat.get("title") or "" for cat in page.get("categories") or []]
                if any("western (genre)" in cat.casefold() or cat.casefold().endswith("spaghetti western") for cat in cats):
                    found[page["title"]] = title
            time.sleep(0.15)
    return found


def film_record(qid: str, ent: dict) -> dict:
    title = clean_title(label_of(ent, qid))
    return {
        "id": qid,
        "wikidataId": qid,
        "imdbId": imdb_of(ent),
        "title": title,
        "year": year_of(ent),
        "altTitles": alt_titles(ent, title),
        "type": "show" if is_show(ent) else "movie",
    }


def main():
    graph = json.loads(GRAPH.read_text())
    present = {row["id"] for row in graph["eras"]}
    for era in ERAS:
        if era["id"] not in present:
            graph["eras"].append(dict(era))
            present.add(era["id"])
    before = Counter(tag["eraId"] for tag in graph["eraTags"])
    if not BEFORE.exists():
        unique = Counter()
        seen_pair = set()
        for tag in graph["eraTags"]:
            pair = (tag["eraId"], tag["titleId"])
            if pair in seen_pair:
                continue
            seen_pair.add(pair)
            unique[tag["eraId"]] += 1
        save_json(BEFORE, {
            "perEraTags": dict(before),
            "perEraTitles": dict(unique),
            "eraTags": len(graph["eraTags"]),
            "titles": len(graph["titles"]),
        })
        print("wrote", BEFORE, flush=True)

    kept = []
    dropped = Counter()
    for tag in graph["eraTags"]:
        if tag["source"] in DROP_SOURCES:
            dropped[tag["source"]] += 1
            continue
        kept.append(tag)
    graph["eraTags"] = kept
    print("dropped genre sources", dict(dropped), flush=True)

    eras = {row["id"]: row for row in graph["eras"]}
    titles = {row["id"]: row for row in graph["titles"]}
    have = {(tag["titleId"], tag["eraId"], tag["source"]) for tag in graph["eraTags"]}
    added = []

    def add_tag(qid: str, era_id: str, source: str, ent: dict):
        if era_id not in eras or JUNK_TITLE.search(label_of(ent, "")):
            return
        if not is_work(ent):
            return
        key = (qid, era_id, source)
        if key in have:
            return
        have.add(key)
        if qid not in titles:
            titles[qid] = film_record(qid, ent)
        else:
            if not titles[qid].get("imdbId"):
                imdb = imdb_of(ent)
                if imdb:
                    titles[qid]["imdbId"] = imdb
            if is_show(ent):
                titles[qid]["type"] = "show"
        graph["eraTags"].append({"titleId": qid, "eraId": era_id, "source": source})
        added.append({"titleId": qid, "eraId": era_id, "source": source, "title": titles[qid]["title"], "year": titles[qid].get("year")})

    fetch_entities(sorted({qid for _, qid, _ in ANCHORS}))
    accepted = []
    for era_id, qid, expected in ANCHORS:
        ent = ENTITIES.get(qid) or {}
        if ent.get("type") != "item":
            print("skip anchor missing", era_id, qid, flush=True)
            continue
        if norm_label(label_of(ent)) != norm_label(expected):
            print("skip anchor label", era_id, qid, label_of(ent), "!=", expected, flush=True)
            continue
        if not overlaps_era(ent, eras[era_id]):
            print("skip anchor dates", era_id, qid, label_of(ent), flush=True)
            continue
        accepted.append((era_id, qid, expected))
        print("anchor", era_id, qid, label_of(ent), flush=True)
    anchor_era = {qid: era_id for era_id, qid, _ in accepted}

    def ingest(qids: list[str], era_id: str, source_for):
        fetch_entities(qids)
        prefetch_types(qids)
        count = 0
        for qid in qids:
            ent = ENTITIES.get(qid) or {}
            if ent.get("type") != "item":
                continue
            source = source_for(qid, ent)
            if not source:
                continue
            before_n = len(added)
            add_tag(qid, era_id, source, ent)
            count += len(added) - before_n
        return count

    for era_id, qid, _expected in accepted:
        limit = 300 if era_id in THIN_ERAS else 80
        for prop in ("P2408", "P921"):
            found = search_qids(f"haswbstatement:{prop}={qid}", limit)
            print(era_id, prop, qid, "candidates", len(found), flush=True)
            gained = ingest(found, era_id, lambda film_id, _ent, prop=prop, qid=qid: f"wikidata:{prop}:{qid}")
            print("  new tags", gained, flush=True)

    for category, era_id in CATEGORIES:
        if era_id not in eras:
            continue
        pages = [page for page in category_members(category) if not JUNK_TITLE.search(page)]
        print("category", category, len(pages), flush=True)
        if not pages:
            continue
        page_q = resolve_pages(pages)
        qids = sorted(set(page_q.values()))
        source = f"wikipedia-category:{category}"
        gained = ingest(qids, era_id, lambda _film, _ent, source=source: source)
        print("  new tags", gained, flush=True)

    # Named figures, biblical books, and the same properties on thin-era anchors.
    fetch_entities(sorted({qid for _era, qid, _label, _props in SUBJECTS}))
    for era_id, qid, expected, props in SUBJECTS:
        ent = ENTITIES.get(qid) or {}
        if ent.get("type") != "item" or norm_label(label_of(ent)) != norm_label(expected):
            print("skip subject", era_id, qid, label_of(ent), "!=", expected, flush=True)
            continue
        if era_id not in eras:
            continue
        for prop in props:
            found = search_qids(f"haswbstatement:{prop}={qid}", 120)
            print("subject", era_id, prop, label_of(ent), len(found), flush=True)
            gained = ingest(found, era_id, lambda _film, _ent, prop=prop, qid=qid: f"wikidata:{prop}:{qid}")
            print("  new tags", gained, flush=True)

    # Narrative location plus a date qualifier, or plus a period contained in the era.
    fetch_entities(sorted({qid for _era, qid, _label in PLACES_WITH_DATES}))
    for era_id, place_id, expected in PLACES_WITH_DATES:
        place = ENTITIES.get(place_id) or {}
        if place.get("type") != "item" or norm_label(label_of(place)) != norm_label(expected):
            print("skip place", era_id, place_id, label_of(place), "!=", expected, flush=True)
            continue
        era = eras[era_id]
        found = search_qids(f"haswbstatement:P840={place_id}", 150)
        print("place", era_id, label_of(place), len(found), flush=True)
        fetch_entities(found)
        prefetch_types(found)
        period_ids = []
        for film_id in found:
            period_ids.extend(claim_ids(ENTITIES.get(film_id) or {}, "P2408"))
        fetch_entities(sorted(set(period_ids)))
        gained = 0
        for film_id in found:
            film = ENTITIES.get(film_id) or {}
            matched = None
            for claim in (film.get("claims") or {}).get("P840", []):
                value = claim.get("mainsnak", {}).get("datavalue", {}).get("value") or {}
                if not isinstance(value, dict) or value.get("id") != place_id:
                    continue
                years = [year for year in qualifier_years(claim) if era["start"] <= year <= era["end"]]
                if years:
                    matched = f"wikidata:P840:{place_id}+qualifier:{years[0]}"
                    break
            if not matched:
                for period_id in claim_ids(film, "P2408"):
                    if contained_in(ENTITIES.get(period_id) or {}, era["start"], era["end"]):
                        matched = f"wikidata:P840:{place_id}+P2408:{period_id}"
                        break
            if not matched:
                continue
            before_n = len(added)
            add_tag(film_id, era_id, matched, film)
            gained += len(added) - before_n
        print("  new tags", gained, flush=True)

    # Westerns set in a decade of 1865–1900. The genre category alone is not a tag.
    western_pages = western_decade_pages()
    print("western decades", len(western_pages), flush=True)
    if western_pages:
        page_q = resolve_pages(sorted(western_pages))
        qid_decade = {}
        for page, decade in western_pages.items():
            qid = page_q.get(page)
            if qid:
                qid_decade[qid] = decade
        gained = ingest(
            sorted(qid_decade),
            "wild-west",
            lambda film_id, _ent, qid_decade=qid_decade: f"wikipedia-category:{qid_decade[film_id]}+Western (genre)",
        )
        print("  new tags", gained, flush=True)

    # Wuxia counts only with a dynasty or Three Kingdoms category.
    wuxia_pages = set(category_members("Wuxia films", 400))
    dynasty_pages = {}
    for title in DYNASTY_CATEGORIES:
        for page in category_members(title, 400):
            dynasty_pages.setdefault(page, title)
    both = sorted(set(dynasty_pages) & wuxia_pages)
    print("wuxia with dynasty", len(both), flush=True)
    if both:
        page_q = resolve_pages(both)
        qid_dynasty = {}
        for page in both:
            qid = page_q.get(page)
            if qid:
                qid_dynasty[qid] = dynasty_pages[page]
        gained = ingest(
            sorted(qid_dynasty),
            "imperial-china",
            lambda film_id, _ent, qid_dynasty=qid_dynasty: f"wikipedia-category:Wuxia films+{qid_dynasty[film_id]}",
        )
        print("  new tags", gained, flush=True)

    # People and events whose time period or part-of link is exactly one anchor.
    for era_id, qid, _expected in accepted:
        if era_id not in THIN_ERAS:
            continue
        subjects = []
        for prop in ("P2348", "P361"):
            subjects.extend((prop, subject) for subject in search_qids(f"haswbstatement:{prop}={qid}", 12))
        fetch_entities([subject for _prop, subject in subjects])
        usable = []
        for prop, subject in subjects:
            ent = ENTITIES.get(subject) or {}
            if ent.get("type") != "item" or is_work(ent) or JUNK_TITLE.search(label_of(ent)):
                continue
            linked = set()
            for link_prop in ("P2348", "P361"):
                for target in claim_ids(ent, link_prop):
                    if target in anchor_era:
                        linked.add(anchor_era[target])
            if linked != {era_id}:
                continue
            if not overlaps_era(ent, eras[era_id]):
                continue
            usable.append((prop, subject))
        print(era_id, "related subjects", len(usable), flush=True)
        for prop, subject in usable:
            found = search_qids(f"haswbstatement:P921={subject}", 20)
            source = f"wikidata:P921:{subject}+{prop}:{qid}"
            gained = ingest(found, era_id, lambda _film, _ent, source=source: source)
            if gained:
                print("  ", label_of(ENTITIES.get(subject) or {}, subject), gained, flush=True)

    # Early Silicon Valley: narrative location plus a period contained in 1970–1989.
    sv_era = eras["silicon-valley"]
    sv_prop = {}
    for prop in ("P840", "P921"):
        for qid in search_qids(f"haswbstatement:{prop}=Q163820", 80):
            sv_prop.setdefault(qid, prop)
    sv_films = list(sv_prop)
    fetch_entities(sv_films)
    prefetch_types(sv_films)
    period_ids = []
    for qid in sv_films:
        period_ids.extend(claim_ids(ENTITIES.get(qid) or {}, "P2408"))
    fetch_entities(sorted(set(period_ids)))
    sv_added = 0
    for qid in sv_films:
        ent = ENTITIES.get(qid) or {}
        matched = None
        for period_id in claim_ids(ent, "P2408"):
            if contained_in(ENTITIES.get(period_id) or {}, sv_era["start"], sv_era["end"]):
                matched = period_id
                break
        if not matched:
            continue
        before_n = len(added)
        add_tag(qid, "silicon-valley", f"wikidata:{sv_prop[qid]}:Q163820+P2408:{matched}", ent)
        sv_added += len(added) - before_n
    print("silicon valley contained-period tags", sv_added, flush=True)

    # Personal computer or the web, and a narrative period inside 1975–1999.
    pc_era = eras["pc-internet"]
    pc_subjects = ["Q16338"]
    web = get("https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode({
        "action": "wbsearchentities",
        "search": "World Wide Web",
        "language": "en",
        "type": "item",
        "limit": "5",
        "format": "json",
    }))
    for hit in web.get("search") or []:
        if norm_label(hit.get("label") or "") == "world wide web":
            pc_subjects.append(hit["id"])
            break
    for subject in pc_subjects:
        found_prop = {}
        for prop in ("P921", "P180"):
            for qid in search_qids(f"haswbstatement:{prop}={subject}", 80):
                found_prop.setdefault(qid, prop)
        found = list(found_prop)
        fetch_entities(found)
        prefetch_types(found)
        period_ids = []
        for qid in found:
            period_ids.extend(claim_ids(ENTITIES.get(qid) or {}, "P2408"))
        fetch_entities(sorted(set(period_ids)))
        gained = 0
        for qid in found:
            ent = ENTITIES.get(qid) or {}
            matched = None
            for period_id in claim_ids(ent, "P2408"):
                if contained_in(ENTITIES.get(period_id) or {}, pc_era["start"], pc_era["end"]):
                    matched = period_id
                    break
            if not matched:
                continue
            before_n = len(added)
            add_tag(qid, "pc-internet", f"wikidata:{found_prop[qid]}:{subject}+P2408:{matched}", ent)
            gained += len(added) - before_n
        print("pc-internet", subject, "tags", gained, flush=True)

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
    note = (
        "Era tags added in this pass come from Wikidata P2408, P921, P674, P180, P144, P2348, P361, and P840, "
        "or from a Wikipedia category that names the period, a historical figure, or a book the work is based on. "
        "Pirate films and sword-and-sandal films are setting categories. "
        "A Western tag also requires a frontier or 1860s–1890s setting. A wuxia tag also requires a dynasty or period category. "
        "Other genre categories are not used on their own. Future sub-eras are not guessed."
    )
    if note not in graph["notes"]:
        graph["notes"].append(note)
    GRAPH.write_text(json.dumps(graph, ensure_ascii=False))
    save_json(NEW_TAGS, added)
    print("added", len(added), "titles", len(graph["titles"]), "tags", len(graph["eraTags"]), flush=True)
    for era_id in sorted(set(before) | set(after), key=lambda item: eras[item]["name"] if item in eras else item):
        if before[era_id] != after[era_id]:
            print(f"  {era_id}: {before[era_id]} -> {after[era_id]}", flush=True)


if __name__ == "__main__":
    main()
