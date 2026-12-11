#!/usr/bin/env python3
"""Label vSeeBox-verified titles from Wikidata and the catalog.

A title is included only when this repo already marked it on vSeeBox, or when
a Wikidata IMDb id (P345) matches a vSeeBox catalog row during this run.
Empty fields stay empty. Every value keeps the property or catalog field it
came from.

Narrative locations that are cities or regions roll up to a country through
P17, a P131 chain, or a single P1366 successor. The UN M49 region and
continent are the standard codes for that country in the place tree.
Era ids reuse the eras and the period map already used by the history build.
"""

from __future__ import annotations

import hashlib
import json
import re
import time
import urllib.parse
import urllib.request
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
GRAPH_PATH = ROOT / "data" / "graph" / "graph.json"
AWARDS_PATH = ROOT / "data" / "awards" / "awards.json"
MATCHES_PATH = ROOT / "data" / "catalog" / "matches.json"
OUT_PATH = ROOT / "data" / "catalog" / "metadata.json"
GAZETTEER_PATH = ROOT / "data" / "search" / "gazetteer.json"
AUDIT_PATH = ROOT / "DATA_AUDIT.md"
CACHE = Path("/tmp/stream-city-meta")
VSEE = "https://watchonvseebox.com/api/v1/"
UA = {"User-Agent": "StreamCity/1.0 (title metadata; personal watch guide)", "Accept-Encoding": "identity"}

FILM_TYPES = {"Q11424", "Q202866", "Q29168811", "Q506240", "Q21191270", "Q93204", "Q229390", "Q24862"}
SHOW_TYPES = {"Q5398426", "Q15416", "Q581714"}
COUNTRY_TYPES = {"Q6256", "Q3624078"}
HISTORICAL = {"Q3024240", "Q48349", "Q11514315", "Q28171280", "Q859563"}
MINUTE = "Q7727"
SECOND = "Q11574"

# Same era ids as scripts/build_graph.py and the Q-ids scripts/fill_history.py already uses.
PERIOD_LABEL = {
    "world war ii": "ww2",
    "world war 2": "ww2",
    "second world war": "ww2",
    "world war i": "ww1",
    "first world war": "ww1",
    "cold war": "cold-war",
    "vietnam war": "vietnam",
    "korean war": "korean-war",
    "american civil war": "civil-war",
    "holocaust": "holocaust",
    "pacific war": "ww2-pacific",
    "space race": "space-race",
    "american revolution": "american-revolution",
    "american revolutionary war": "american-revolution",
    "napoleonic wars": "napoleonic",
    "victorian era": "victorian",
    "middle ages": "medieval",
    "crusades": "crusades",
    "roman empire": "ancient-rome",
    "ancient rome": "ancient-rome",
    "ancient greece": "ancient-greece",
    "ancient egypt": "ancient-egypt",
    "wild west": "wild-west",
    "post-apocalyptic": "post-apocalyptic",
    "20th century": "twentieth",
    "twentieth century": "twentieth",
}
PERIOD_Q = {
    "Q362": "ww2",
    "Q1932": "space-race",
    "Q40949": "american-revolution",
    "Q6927": "twentieth",
    "Q41493": "ancient-world",
    "Q193748": "biblical",
}
SUBJECT_Q = {
    "Q1932": "space-race",
    "Q40949": "american-revolution",
    "Q79721": "dot-com",
    "Q10806": "war-on-terror",
    "Q185729": "war-on-terror",
    "Q686876": "space-colonization",
    "Q16338": "pc-internet",
}
SUBJECT_LABEL = {
    "social media": "social-media",
    "facebook": "social-media",
    "twitter": "social-media",
    "smartphone": "social-media",
    "artificial intelligence": "ai-era",
    "machine learning": "ai-era",
    "chatgpt": "ai-era",
    "dot-com bubble": "dot-com",
    "dot-com company": "dot-com",
    "silicon valley": "silicon-valley",
    "personal computer": "pc-internet",
    "apple ii": "pc-internet",
    "world wide web": "technology",
    "internet": "technology",
    "computer": "technology",
    "computer programming": "technology",
    "operating system": "technology",
    "space race": "space-race",
    "space colonization": "space-colonization",
    "september 11 attacks": "war-on-terror",
    "war on terror": "war-on-terror",
}
M49 = {
    "africa": "002",
    "americas": "019",
    "asia": "142",
    "europe": "150",
    "oceania": "009",
    "northern-africa": "015",
    "western-africa": "011",
    "eastern-africa": "014",
    "middle-africa": "017",
    "southern-africa": "018",
    "northern-america": "021",
    "latin-america": "419",
    "central-america": "013",
    "caribbean": "029",
    "south-america": "005",
    "eastern-asia": "030",
    "southeast-asia": "035",
    "southern-asia": "034",
    "western-asia": "145",
    "central-asia": "143",
    "northern-europe": "154",
    "nordics": "154",
    "western-europe": "155",
    "southern-europe": "039",
    "eastern-europe": "151",
    "australia-nz": "053",
    "melanesia": "054",
    "polynesia": "061",
    "micronesia": "057",
}
DEMONYMS = {
    "BO": ["bolivian"],
    "JP": ["japanese"],
    "US": ["american", "usa", "u s a", "united states"],
    "GB": ["british", "uk", "u k"],
    "FR": ["french"],
    "DE": ["german"],
    "IT": ["italian"],
    "ES": ["spanish"],
    "PT": ["portuguese"],
    "MX": ["mexican"],
    "BR": ["brazilian"],
    "AR": ["argentine", "argentinian"],
    "CL": ["chilean"],
    "PE": ["peruvian"],
    "CO": ["colombian"],
    "KR": ["south korean", "korean"],
    "KP": ["north korean"],
    "CN": ["chinese"],
    "TW": ["taiwanese"],
    "IN": ["indian"],
    "IE": ["irish"],
    "CA": ["canadian"],
    "AU": ["australian"],
    "NZ": ["new zealand"],
    "RU": ["russian"],
    "UA": ["ukrainian"],
    "PL": ["polish"],
    "SE": ["swedish"],
    "NO": ["norwegian"],
    "DK": ["danish"],
    "FI": ["finnish"],
    "NL": ["dutch"],
    "BE": ["belgian"],
    "CH": ["swiss"],
    "AT": ["austrian"],
    "GR": ["greek"],
    "TR": ["turkish"],
    "EG": ["egyptian"],
    "MA": ["moroccan"],
    "ZA": ["south african"],
    "NG": ["nigerian"],
    "KE": ["kenyan"],
    "IL": ["israeli"],
    "IR": ["iranian"],
    "SA": ["saudi"],
    "TH": ["thai"],
    "VN": ["vietnamese"],
    "PH": ["filipino"],
    "ID": ["indonesian"],
    "CU": ["cuban"],
    "IS": ["icelandic"],
    "CZ": ["czech"],
    "HU": ["hungarian"],
    "RO": ["romanian"],
}
ERA_ALIASES = {
    "ww2": ["ww2", "wwii", "world war 2", "world war ii", "second world war"],
    "ww1": ["ww1", "wwi", "world war 1", "world war i", "first world war"],
    "space-race": ["space race", "the space race"],
    "cold-war": ["cold war"],
    "vietnam": ["vietnam war", "vietnam"],
    "korean-war": ["korean war"],
    "civil-war": ["american civil war", "civil war"],
    "holocaust": ["holocaust"],
    "american-revolution": ["american revolution", "revolutionary war"],
    "wild-west": ["wild west", "the old west"],
    "ancient-rome": ["ancient rome", "roman empire"],
    "ancient-greece": ["ancient greece"],
    "ancient-egypt": ["ancient egypt"],
    "medieval": ["middle ages", "medieval"],
    "victorian": ["victorian"],
    "roaring-20s": ["roaring twenties", "roaring 20s"],
    "war-on-terror": ["war on terror", "9 11", "september 11"],
    "space-colonization": ["space colonization"],
    "post-apocalyptic": ["post apocalyptic", "post-apocalyptic"],
}
REGION_ALIASES = {
    "south-america": ["south america", "south american"],
    "latin-america": ["latin america", "latin american"],
    "central-america": ["central america", "central american"],
    "northern-america": ["north america", "northern america"],
    "caribbean": ["the caribbean", "caribbean"],
    "eastern-asia": ["east asia", "eastern asia", "east asian"],
    "southeast-asia": ["southeast asia", "south east asia"],
    "southern-asia": ["south asia", "southern asia"],
    "western-asia": ["middle east", "western asia"],
    "central-asia": ["central asia"],
    "northern-europe": ["northern europe", "north europe"],
    "western-europe": ["western europe", "west europe"],
    "southern-europe": ["southern europe", "south europe"],
    "eastern-europe": ["eastern europe", "east europe"],
    "northern-africa": ["north africa", "northern africa"],
    "western-africa": ["west africa", "western africa"],
    "eastern-africa": ["east africa", "eastern africa"],
    "southern-africa": ["southern africa", "south africa"],
    "middle-africa": ["central africa", "middle africa"],
    "oceania": ["oceania"],
    "africa": ["africa", "african"],
    "americas": ["the americas"],
    "asia": ["asia", "asian"],
    "europe": ["europe", "european"],
}
GENRES = [
    {"id": "horror", "label": "Horror", "aliases": ["horror", "scary", "frightening", "spooky", "slasher"]},
    {"id": "science-fiction", "label": "Science fiction", "aliases": ["science fiction", "sci fi", "sci-fi", "scifi"]},
    {"id": "comedy", "label": "Comedy", "aliases": ["comedy", "comedies", "funny"]},
    {"id": "drama", "label": "Drama", "aliases": ["drama"]},
    {"id": "thriller", "label": "Thriller", "aliases": ["thriller", "thrillers"]},
    {"id": "action", "label": "Action", "aliases": ["action"]},
    {"id": "romance", "label": "Romance", "aliases": ["romance", "romantic"]},
    {"id": "documentary", "label": "Documentary", "aliases": ["documentary", "documentaries"]},
    {"id": "animation", "label": "Animation", "aliases": ["animation", "animated", "anime"]},
    {"id": "war", "label": "War", "aliases": ["war"]},
]
TOPICS = [
    {
        "id": "space",
        "aliases": ["outer space", "space"],
        "match": ["space", "science fiction", "sci-fi", "astronaut", "space-race", "space-colonization"],
    }
]
LANGS = "mul|en|es|fr|de|it|pt|ja|ko|zh|ru|ar|hi|pl|nl|sv|tr|th|vi|da|no|fi|cs|hu|el|he|uk|ro|id"


def fold(value: str) -> str:
    value = value.casefold()
    value = value.replace("'", "").replace("’", "")
    value = re.sub(r"[^a-z0-9]+", " ", value)
    return re.sub(r"\s+", " ", value).strip()


def get_json(url: str, headers: dict | None = None, pause: float = 0.0, attempts: int = 6):
    CACHE.mkdir(parents=True, exist_ok=True)
    key = hashlib.sha256(url.encode()).hexdigest()
    path = CACHE / f"{key}.json"
    if path.exists() and path.stat().st_size > 2:
        return json.loads(path.read_text())
    delay = 2
    last = None
    for _ in range(attempts):
        try:
            req = urllib.request.Request(url, headers=headers or UA)
            with urllib.request.urlopen(req, timeout=60) as res:
                data = json.loads(res.read().decode())
            if isinstance(data, dict) and data.get("error"):
                raise RuntimeError(str(data["error"]))
            path.write_text(json.dumps(data))
            if pause:
                time.sleep(pause)
            return data
        except Exception as exc:
            last = exc
            time.sleep(delay)
            delay = min(delay * 2, 30)
    raise last


def sparql(query: str) -> list[dict]:
    url = "https://query.wikidata.org/sparql?" + urllib.parse.urlencode({"query": query, "format": "json"})
    data = get_json(url, {**UA, "Accept": "application/sparql-results+json"}, pause=1.0)
    return data.get("results", {}).get("bindings", [])


def qid_of(uri: str) -> str:
    return uri.rsplit("/", 1)[-1]


def largest_poster(url):
    if not isinstance(url, str) or not url.startswith("https://"):
        return None
    match = re.match(r"https://(?:image\.tmdb\.org|www\.themoviedb\.org)/t/p/[^/]+/([^?#]+)", url)
    if match:
        return "https://image.tmdb.org/t/p/original/" + match.group(1)
    return url


def imdb_of(item) -> str:
    link = ((item.get("links") or {}).get("imdb") or "")
    match = re.search(r"(tt\d+)", str(link))
    return match.group(1) if match else ""


def vsee_search(query: str):
    url = VSEE + "titles?q=" + urllib.parse.quote(query) + "&sort=relevance"
    try:
        return get_json(url, {**UA, "Accept": "application/json"}, pause=0.45)
    except Exception as exc:
        print(" vsee miss", query, exc)
        return {}


def results_of(payload) -> list:
    if isinstance(payload, list):
        return payload
    if not isinstance(payload, dict):
        return []
    for key in ("results", "data", "titles"):
        if isinstance(payload.get(key), list):
            return payload[key]
    return []


def vsee_detail(item):
    try:
        return get_json(
            VSEE + f"titles/{item['type']}/{item['slug']}",
            {**UA, "Accept": "application/json"},
            pause=0.45,
        )
    except Exception as exc:
        print(" detail miss", item.get("slug"), exc)
        return item


def ranked_claims(ent: dict, pid: str) -> list:
    claims = ((ent or {}).get("claims") or {}).get(pid) or []
    preferred = [claim for claim in claims if claim.get("rank") == "preferred" and claim.get("mainsnak", {}).get("snaktype") == "value"]
    pool = preferred or [claim for claim in claims if claim.get("rank") != "deprecated" and claim.get("mainsnak", {}).get("snaktype") == "value"]
    return pool


def entity_ids(ent: dict, pid: str) -> list[tuple[dict, str]]:
    found = []
    for claim in ranked_claims(ent, pid):
        value = (claim.get("mainsnak") or {}).get("datavalue", {}).get("value")
        if isinstance(value, dict) and str(value.get("id", "")).startswith("Q"):
            found.append((claim, value["id"]))
    return found


def string_values(ent: dict, pid: str) -> list[str]:
    found = []
    for claim in ranked_claims(ent, pid):
        value = (claim.get("mainsnak") or {}).get("datavalue", {}).get("value")
        if isinstance(value, str):
            found.append(value)
    return found


def qualifier_strings(claim: dict, pid: str) -> list[str]:
    found = []
    for snak in (claim.get("qualifiers") or {}).get(pid) or []:
        value = (snak.get("datavalue") or {}).get("value")
        if isinstance(value, str):
            found.append(value)
    return found


def label_of(ent: dict, langs: tuple[str, ...] = ("en", "mul")) -> str | None:
    labels = (ent or {}).get("labels") or {}
    for lang in langs:
        value = (labels.get(lang) or {}).get("value")
        if value:
            return value
    if labels:
        return next(iter(labels.values())).get("value")
    return None


def p31(ent: dict) -> set[str]:
    return {qid for _, qid in entity_ids(ent, "P31")}


def is_modern_country(ent: dict) -> bool:
    kinds = p31(ent)
    if kinds & HISTORICAL and not (kinds & COUNTRY_TYPES):
        return False
    iso = string_values(ent, "P297")
    if kinds & COUNTRY_TYPES and iso and len(iso[0]) == 2:
        return True
    if kinds & COUNTRY_TYPES and not (kinds & HISTORICAL):
        return bool(iso)
    return False


def iso_of(ent: dict) -> str | None:
    for value in string_values(ent, "P297"):
        if re.fullmatch(r"[A-Z]{2}", value):
            return value
    return None


def time_text(claim: dict) -> str | None:
    value = (claim.get("mainsnak") or {}).get("datavalue", {}).get("value")
    if not isinstance(value, dict) or "time" not in value:
        return None
    raw = str(value["time"])
    if raw.startswith("+"):
        raw = raw[1:]
    if not re.match(r"\d{4}", raw):
        return None
    precision = int(value.get("precision") or 11)
    if precision >= 11:
        return raw[:10]
    if precision == 10:
        return raw[:7]
    return raw[:4]


def year_of(ent: dict) -> int | None:
    for claim in ranked_claims(ent, "P577"):
        text = time_text(claim)
        if text and len(text) >= 4 and text[:4].isdigit():
            return int(text[:4])
    return None


def runtime_of(ent: dict):
    for claim in ranked_claims(ent, "P2047"):
        value = (claim.get("mainsnak") or {}).get("datavalue", {}).get("value")
        if not isinstance(value, dict):
            continue
        try:
            amount = float(value.get("amount"))
        except (TypeError, ValueError):
            continue
        unit = str(value.get("unit") or "").rsplit("/", 1)[-1]
        if unit == MINUTE:
            return {"value": int(round(amount)), "source": "wikidata:P2047"}
        if unit == SECOND and amount > 0:
            return {"value": int(round(amount / 60)), "source": "wikidata:P2047"}
    return None


def fetch_entities(qids: list[str], languages: str, props: str) -> dict[str, dict]:
    found = {}
    unique = [qid for qid in dict.fromkeys(qids) if qid.startswith("Q")]
    for index in range(0, len(unique), 40):
        batch = unique[index : index + 40]
        url = "https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode({
            "action": "wbgetentities",
            "ids": "|".join(batch),
            "props": props,
            "languages": languages,
            "format": "json",
        })
        try:
            data = get_json(url, UA, pause=0.15)
        except Exception as exc:
            if languages != "en|es":
                print(" language list rejected, retrying en|es", exc)
                return fetch_entities(qids, "en|es", props)
            raise
        for qid, ent in (data.get("entities") or {}).items():
            if ent.get("missing"):
                continue
            found[qid] = ent
        print(f"  entities {min(index + 40, len(unique))}/{len(unique)}", flush=True)
    return found


def merge_labels(base: dict, extra: dict):
    for qid, ent in extra.items():
        dest = base.get(qid)
        if not dest:
            base[qid] = ent
            continue
        for prop in ("labels", "aliases"):
            dest.setdefault(prop, {})
            for lang, value in (ent.get(prop) or {}).items():
                dest[prop].setdefault(lang, value)


class Catalog:
    def __init__(self, graph: dict):
        self.graph = graph
        self.places = {place["id"]: place for place in graph["places"]}
        self.by_iso = {}
        for place in graph["places"]:
            if place["id"].startswith("country:"):
                self.by_iso[place["id"].split(":", 1)[1]] = place
        self.eras = {era["id"]: era for era in graph["eras"]}
        self.entities: dict[str, dict] = {}

    def ensure(self, qids: list[str]):
        missing = [qid for qid in qids if qid and qid not in self.entities]
        if missing:
            self.entities.update(fetch_entities(missing, LANGS, "claims|labels|aliases"))

    def country_chain(self, qid: str, depth: int = 0, seen: set | None = None):
        if not qid or depth > 6:
            return None
        seen = seen or set()
        if qid in seen:
            return None
        seen.add(qid)
        self.ensure([qid])
        ent = self.entities.get(qid)
        if not ent:
            return None
        if is_modern_country(ent):
            iso = iso_of(ent)
            if not iso:
                return None
            return {"qid": qid, "name": label_of(ent) or qid, "iso2": iso}
        parents = [parent for _, parent in entity_ids(ent, "P17")]
        if len(parents) == 1:
            found = self.country_chain(parents[0], depth + 1, seen)
            if found:
                found["via"] = "wikidata:P17"
                return found
            return None
        if len(parents) > 1:
            return None
        for _, parent in entity_ids(ent, "P131")[:4]:
            found = self.country_chain(parent, depth + 1, seen)
            if found:
                found["via"] = "wikidata:P131"
                return found
        successors = [parent for _, parent in entity_ids(ent, "P1366")]
        if p31(ent) & HISTORICAL and len(successors) == 1:
            found = self.country_chain(successors[0], depth + 1, seen)
            if found:
                found["via"] = "wikidata:P1366"
                return found
        return None

    def region_for(self, iso: str | None):
        if not iso or iso not in self.by_iso:
            return None, None
        place = self.by_iso[iso]
        region = None
        continent = None
        cursor = place.get("parentId")
        seen = set()
        while cursor and cursor not in seen:
            seen.add(cursor)
            node = self.places.get(cursor)
            if not node:
                break
            if node.get("level") == "region" and region is None:
                region = node
            if node.get("level") == "continent" and continent is None:
                continent = node
            cursor = node.get("parentId")
        return region, continent

    def place(self, qid: str, source: str):
        self.ensure([qid])
        ent = self.entities.get(qid)
        if not ent:
            return None
        name = label_of(ent)
        if not name:
            return None
        country = None
        country_source = None
        if is_modern_country(ent) and iso_of(ent):
            country = {"qid": qid, "name": name, "iso2": iso_of(ent)}
            country_source = source
        else:
            found = self.country_chain(qid)
            if found and found.get("iso2"):
                country = {"qid": found["qid"], "name": found["name"], "iso2": found["iso2"]}
                country_source = found.get("via")
        region, continent = self.region_for(country["iso2"] if country else None)
        record = {
            "qid": qid,
            "name": name,
            "source": source,
            "countryQid": country["qid"] if country else None,
            "countryName": country["name"] if country else None,
            "countryIso2": country["iso2"] if country else None,
            "countrySource": country_source,
            "regionId": region["id"] if region else None,
            "regionName": region["name"] if region else None,
            "regionM49": M49.get(region["id"]) if region else None,
            "continentId": continent["id"] if continent else None,
            "continentName": continent["name"] if continent else None,
            "continentM49": M49.get(continent["id"]) if continent else None,
        }
        if record["regionM49"]:
            record["regionSource"] = "un-m49"
        else:
            record["regionSource"] = None
        if record["continentM49"]:
            record["continentSource"] = "un-m49"
        else:
            record["continentSource"] = None
        return record

    def people(self, ent: dict, pid: str, limit: int, billed: bool):
        rows = []
        for index, (claim, qid) in enumerate(entity_ids(ent, pid)):
            ordinal = None
            if billed:
                for text in qualifier_strings(claim, "P1545"):
                    if text.isdigit():
                        ordinal = int(text)
                        break
            rows.append((ordinal if ordinal is not None else 1000 + index, index, qid, ordinal))
        rows.sort()
        people = []
        self.ensure([qid for _, _, qid, _ in rows[:limit]])
        for _, _, qid, ordinal in rows[:limit]:
            person = self.entities.get(qid)
            name = label_of(person) if person else None
            if not name:
                continue
            item = {"qid": qid, "name": name, "source": f"wikidata:{pid}"}
            if billed:
                item["billing"] = ordinal
            people.append(item)
        return people

    def named(self, ent: dict, pid: str, limit: int):
        ids = [qid for _, qid in entity_ids(ent, pid)][:limit]
        self.ensure(ids)
        rows = []
        for qid in ids:
            name = label_of(self.entities.get(qid))
            if name:
                rows.append({"qid": qid, "name": name, "source": f"wikidata:{pid}"})
        return rows

    def languages(self, ent: dict):
        ids = [qid for _, qid in entity_ids(ent, "P364")]
        self.ensure(ids)
        rows = []
        codes = []
        for qid in ids:
            lang = self.entities.get(qid)
            name = label_of(lang) if lang else None
            code = string_values(lang, "P218")[0] if lang and string_values(lang, "P218") else None
            if not name and not code:
                continue
            if code:
                codes.append(code)
            rows.append({
                "qid": qid,
                "name": name or code,
                "code": code,
                "source": "wikidata:P364",
            })
        return rows, codes

    def eras_for(self, ent: dict):
        tags = []
        seen = set()

        def add(era_id: str, source: str):
            if era_id not in self.eras or (era_id, source) in seen:
                return
            seen.add((era_id, source))
            tags.append({"eraId": era_id, "source": source})

        period_ids = [qid for _, qid in entity_ids(ent, "P2408")]
        subject_ids = [qid for _, qid in entity_ids(ent, "P921")]
        self.ensure(period_ids + subject_ids)
        for qid in period_ids:
            source = f"wikidata:P2408:{qid}"
            if qid in PERIOD_Q:
                add(PERIOD_Q[qid], source)
                continue
            name = fold(label_of(self.entities.get(qid)) or "")
            if name in PERIOD_LABEL:
                add(PERIOD_LABEL[name], source)
        for qid in subject_ids:
            source = f"wikidata:P921:{qid}"
            if qid in SUBJECT_Q:
                add(SUBJECT_Q[qid], source)
                continue
            name = fold(label_of(self.entities.get(qid)) or "")
            if name in SUBJECT_LABEL:
                add(SUBJECT_LABEL[name], source)
        return tags

    def aliases_for(self, ent: dict, codes: list[str], display: str):
        rows = []
        seen = {fold(display)} if display else set()
        wanted = ["en", "mul", "es", *[code for code in codes if code not in ("en", "es", "mul")]]
        for lang in wanted:
            label = ((ent.get("labels") or {}).get(lang) or {}).get("value")
            if label and fold(label) not in seen:
                seen.add(fold(label))
                rows.append({"text": label, "lang": lang, "source": f"wikidata:label:{lang}"})
            for alias in (ent.get("aliases") or {}).get(lang) or []:
                text = alias.get("value")
                if text and fold(text) not in seen:
                    seen.add(fold(text))
                    rows.append({"text": text, "lang": lang, "source": f"wikidata:alias:{lang}"})
        return rows


def film_types_query() -> str:
    values = " ".join(f"wd:{qid}" for qid in sorted(FILM_TYPES))
    return values


def discover(existing_qids: set[str], existing_imdb: set[str], graph: dict) -> list[dict]:
    found = []
    seen_imdb = set(existing_imdb)
    types = film_types_query()
    queries = [
        (
            "nolan",
            f"""
            SELECT DISTINCT ?item ?itemLabel ?imdb WHERE {{
              VALUES ?type {{ {types} }}
              ?item wdt:P31 ?type .
              ?item wdt:P57 wd:Q25191 .
              OPTIONAL {{ ?item wdt:P345 ?imdb }}
              SERVICE wikibase:label {{ bd:serviceParam wikibase:language "en". }}
            }}
            """,
        ),
        (
            "bolivia",
            f"""
            SELECT DISTINCT ?item ?itemLabel ?imdb WHERE {{
              VALUES ?type {{ {types} }}
              ?item wdt:P31 ?type .
              ?item wdt:P840 ?place .
              {{ ?place wdt:P17 wd:Q750 }} UNION {{ BIND(wd:Q750 AS ?place) }}
              OPTIONAL {{ ?item wdt:P345 ?imdb }}
              SERVICE wikibase:label {{ bd:serviceParam wikibase:language "en". }}
            }} LIMIT 60
            """,
        ),
        (
            "japan-horror",
            f"""
            SELECT DISTINCT ?item ?itemLabel ?imdb WHERE {{
              VALUES ?type {{ {types} }}
              ?item wdt:P31 ?type .
              ?item wdt:P136 wd:Q200092 .
              ?item wdt:P840 ?place .
              {{ ?place wdt:P17 wd:Q17 }} UNION {{ BIND(wd:Q17 AS ?place) }}
              OPTIONAL {{ ?item wdt:P345 ?imdb }}
              SERVICE wikibase:label {{ bd:serviceParam wikibase:language "en". }}
            }} LIMIT 50
            """,
        ),
        (
            "space-race",
            f"""
            SELECT DISTINCT ?item ?itemLabel ?imdb WHERE {{
              VALUES ?type {{ {types} }}
              ?item wdt:P31 ?type .
              ?item wdt:P921 wd:Q1932 .
              OPTIONAL {{ ?item wdt:P345 ?imdb }}
              SERVICE wikibase:label {{ bd:serviceParam wikibase:language "en". }}
            }} LIMIT 40
            """,
        ),
    ]
    candidates = []
    for name, query in queries:
        try:
            rows = sparql(query)
        except Exception as exc:
            raise SystemExit(f"Wikidata query for {name} failed: {exc}") from exc
        print(name, "sparql", len(rows), flush=True)
        for row in rows:
            qid = qid_of(row["item"]["value"])
            imdb = (row.get("imdb") or {}).get("value") or ""
            title = (row.get("itemLabel") or {}).get("value") or ""
            if not imdb.startswith("tt") or imdb in seen_imdb or qid in existing_qids:
                continue
            if not title or re.fullmatch(r"Q\d+", title):
                continue
            candidates.append({"qid": qid, "imdb": imdb, "title": title, "why": name})
            seen_imdb.add(imdb)

    space_ids = {tag["titleId"] for tag in graph["eraTags"] if tag["eraId"] == "space-race"}
    for qid in space_ids:
        film = titles.get(qid) or {}
        imdb = film.get("imdbId") or ""
        if not imdb.startswith("tt") or imdb in seen_imdb or qid in existing_qids:
            continue
        candidates.append({"qid": qid, "imdb": imdb, "title": film.get("title") or "", "why": "space-race"})
        seen_imdb.add(imdb)

    ww2_ids = {
        tag["titleId"]
        for tag in graph["eraTags"]
        if tag["eraId"] == "ww2" or str(tag["eraId"]).startswith("ww2") or tag["eraId"] == "holocaust"
    }
    titles = {row["id"]: row for row in graph["titles"]}
    for qid in ww2_ids:
        film = titles.get(qid) or {}
        imdb = film.get("imdbId") or ""
        if not imdb.startswith("tt") or imdb in seen_imdb or qid in existing_qids:
            continue
        candidates.append({"qid": qid, "imdb": imdb, "title": film.get("title") or "", "why": "ww2"})
        seen_imdb.add(imdb)
    print("candidates", len(candidates), flush=True)

    for candidate in candidates:
        payload = vsee_search(candidate["title"] or candidate["imdb"])
        hit = next((item for item in results_of(payload)[:8] if imdb_of(item) == candidate["imdb"]), None)
        if not hit:
            payload = vsee_search(candidate["imdb"])
            hit = next((item for item in results_of(payload)[:8] if imdb_of(item) == candidate["imdb"]), None)
        if not hit or not hit.get("slug"):
            continue
        detail = vsee_detail(hit)
        found.append({
            "id": candidate["qid"],
            "wikidataId": candidate["qid"],
            "imdbId": candidate["imdb"],
            "title": hit.get("title") or candidate["title"],
            "year": hit.get("year"),
            "type": hit.get("type") or "movie",
            "why": candidate["why"],
            "vsee": vsee_block(hit, detail),
            "detail": detail if isinstance(detail, dict) else {},
            "verification": {
                "onVsee": True,
                "method": "imdb",
                "source": "watchonvseebox",
                "imdbId": candidate["imdb"],
            },
        })
        print(" verified", candidate["why"], candidate["title"], hit.get("slug"), flush=True)
    return found


def vsee_block(item: dict, detail: dict | None):
    source = detail if isinstance(detail, dict) and detail.get("slug") else item
    apps = []
    for app in source.get("available_on") or item.get("apps") or []:
        if app.get("key") and app.get("name"):
            apps.append({"key": app.get("key"), "name": app.get("name"), "quality": app.get("quality")})
    return {
        "slug": source.get("slug") or item.get("slug"),
        "type": source.get("type") or item.get("type") or "movie",
        "title": source.get("title") or item.get("title"),
        "year": source.get("year") if source.get("year") is not None else item.get("year"),
        "poster": largest_poster(source.get("poster") or item.get("poster")),
        "quality": source.get("quality") or item.get("quality"),
        "apps": apps,
        "source": "watchonvseebox",
    }


def search_qid(title: str, year):
    url = "https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode({
        "action": "wbsearchentities",
        "search": title,
        "language": "en",
        "type": "item",
        "limit": "8",
        "format": "json",
    })
    try:
        data = get_json(url, UA, pause=0.2)
    except Exception as exc:
        print(" search qid fail", title, exc)
        return None
    ids = [row.get("id") for row in data.get("search") or [] if str(row.get("id", "")).startswith("Q")]
    return ids


def fill_vsee_gaps(record: dict, detail: dict):
    if not isinstance(detail, dict):
        return
    if not record["genres"]:
        for name in detail.get("genres") or []:
            if isinstance(name, str) and name.strip():
                record["genres"].append({"qid": None, "name": name.strip(), "source": "watchonvseebox:genres"})
    if not record["cast"]:
        for name in (detail.get("cast") or [])[:8]:
            if isinstance(name, str) and name.strip():
                record["cast"].append({"qid": None, "name": name.strip(), "source": "watchonvseebox:cast", "billing": None})
    if record["runtimeMinutes"] is None and isinstance(detail.get("runtime_minutes"), (int, float)):
        record["runtimeMinutes"] = {"value": int(detail["runtime_minutes"]), "source": "watchonvseebox:runtime_minutes"}
    original = detail.get("original_title")
    if isinstance(original, str) and original.strip():
        known = {fold(record["title"])} | {fold(alias["text"]) for alias in record["aliases"]}
        if fold(original) not in known:
            record["aliases"].append({"text": original.strip(), "lang": "und", "source": "watchonvseebox:original_title"})
    if not record["published"] and isinstance(detail.get("release_date"), str) and detail["release_date"]:
        record["published"] = {"value": detail["release_date"][:10], "source": "watchonvseebox:release_date"}


def build_record(row: dict, catalog: Catalog) -> dict:
    qid = row.get("wikidataId")
    ent = catalog.entities.get(qid) if qid else None
    display = (row.get("vsee") or {}).get("title") or row.get("title") or (label_of(ent) if ent else None) or row["id"]
    year = row.get("year")
    if year is None and ent:
        year = year_of(ent)
    kind = row.get("type") or "movie"
    if ent and not row.get("type"):
        kinds = p31(ent)
        if kinds & SHOW_TYPES and not (kinds & FILM_TYPES):
            kind = "show"
    languages, codes = catalog.languages(ent) if ent else ([], [])
    record = {
        "id": row["id"],
        "wikidataId": qid,
        "imdbId": row.get("imdbId"),
        "type": kind if kind in ("movie", "show") else "movie",
        "title": display,
        "year": int(year) if isinstance(year, (int, float)) else None,
        "verification": row["verification"],
        "vsee": row["vsee"],
        "directors": catalog.people(ent, "P57", 8, False) if ent else [],
        "cast": catalog.people(ent, "P161", 8, True) if ent else [],
        "screenwriters": catalog.people(ent, "P58", 8, False) if ent else [],
        "genres": catalog.named(ent, "P136", 8) if ent else [],
        "narrativeLocations": [],
        "origins": [],
        "languages": languages,
        "subjects": catalog.named(ent, "P921", 12) if ent else [],
        "eras": catalog.eras_for(ent) if ent else [],
        "runtimeMinutes": runtime_of(ent) if ent else None,
        "published": None,
        "aliases": catalog.aliases_for(ent, codes, display) if ent else [],
        "basedOn": catalog.named(ent, "P144", 6) if ent else [],
        "series": None,
    }
    if ent:
        published = next((time_text(claim) for claim in ranked_claims(ent, "P577") if time_text(claim)), None)
        if published:
            record["published"] = {"value": published, "source": "wikidata:P577"}
        for _, loc in entity_ids(ent, "P840"):
            place = catalog.place(loc, "wikidata:P840")
            if place:
                record["narrativeLocations"].append(place)
        for _, loc in entity_ids(ent, "P495"):
            place = catalog.place(loc, "wikidata:P495")
            if place:
                record["origins"].append(place)
        series = catalog.named(ent, "P179", 1)
        record["series"] = series[0] if series else None
    fill_vsee_gaps(record, row.get("detail") or {})
    return record


def percent(count: int, total: int) -> float:
    if total == 0:
        return 0.0
    return round(1000 * count / total) / 10


def coverage_of(titles: list[dict]) -> dict:
    checks = {
        "director": lambda row: bool(row["directors"]),
        "cast": lambda row: bool(row["cast"]),
        "screenwriter": lambda row: bool(row["screenwriters"]),
        "genre": lambda row: bool(row["genres"]),
        "setIn": lambda row: bool(row["narrativeLocations"]),
        "setInCountry": lambda row: any(place.get("countryIso2") for place in row["narrativeLocations"]),
        "origin": lambda row: bool(row["origins"]),
        "language": lambda row: bool(row["languages"]),
        "subject": lambda row: bool(row["subjects"]),
        "era": lambda row: bool(row["eras"]),
        "runtime": lambda row: bool(row["runtimeMinutes"]),
        "published": lambda row: bool(row["published"]),
        "alias": lambda row: bool(row["aliases"]),
        "basedOn": lambda row: bool(row["basedOn"]),
        "series": lambda row: bool(row["series"]),
        "wikidata": lambda row: bool(row["wikidataId"]),
        "imdb": lambda row: bool(row["imdbId"]),
    }
    total = len(titles)
    return {
        key: {"count": sum(1 for row in titles if test(row)), "percent": percent(sum(1 for row in titles if test(row)), total)}
        for key, test in checks.items()
    }


def write_audit(coverage: dict, total: int, added: int):
    lines = [
        "<!-- search-metadata-start -->",
        "## Search metadata",
        "",
        "Generated by `scripts/build_metadata.py`. Each field is present only when Wikidata or the vSeeBox catalog had that statement. Percents are of the verified titles in `data/catalog/metadata.json`.",
        "",
        f"Verified titles: {total}. Of those, {added} were added in this build after a Wikidata P345 IMDb id matched a catalog title. The rest were already in `data/catalog/matches.json`.",
        "",
        "| Field | Titles | Percent |",
        "| --- | ---: | ---: |",
    ]
    labels = [
        ("director", "Director (P57)"),
        ("cast", "Cast, top billed (P161)"),
        ("screenwriter", "Screenwriter (P58)"),
        ("genre", "Genre (P136)"),
        ("setIn", "Narrative location (P840)"),
        ("setInCountry", "Set in a country, after rollup"),
        ("origin", "Country of origin (P495)"),
        ("language", "Original language (P364)"),
        ("subject", "Main subject (P921)"),
        ("era", "Narrative period, existing era id"),
        ("runtime", "Runtime (P2047)"),
        ("published", "Publication date (P577)"),
        ("alias", "Alias in English, Spanish, or the original language"),
        ("basedOn", "Based on (P144)"),
        ("series", "Series (P179)"),
        ("wikidata", "Wikidata id"),
        ("imdb", "IMDb id"),
    ]
    for key, label in labels:
        item = coverage[key]
        lines.append(f"| {label} | {item['count']} | {item['percent']} |")
    lines.append("")
    lines.append("A city or region in P840 is kept, and it is also stored as a country when P17, a P131 chain, or a single P1366 successor names one. Several successors are not collapsed into one modern country. UN M49 region and continent codes come from the place tree, not from a guess about the story.")
    lines.append("<!-- search-metadata-end -->")
    block = "\n".join(lines) + "\n"
    text = AUDIT_PATH.read_text() if AUDIT_PATH.exists() else ""
    if "<!-- search-metadata-start -->" in text:
        text = re.sub(r"<!-- search-metadata-start -->.*?<!-- search-metadata-end -->\n?", block, text, flags=re.S)
    else:
        text = text.rstrip() + "\n\n" + block
    AUDIT_PATH.write_text(text)


def gazetteer(graph: dict):
    countries = []
    for place in graph["places"]:
        if not place["id"].startswith("country:"):
            continue
        iso = place["id"].split(":", 1)[1]
        aliases = [fold(place["name"])] + DEMONYMS.get(iso, [])
        countries.append({
            "id": place["id"],
            "name": place["name"],
            "iso2": iso,
            "aliases": [alias for alias in dict.fromkeys(aliases) if alias],
            "parentId": place.get("parentId"),
        })
    regions = []
    for place in graph["places"]:
        if place.get("level") not in ("region", "continent"):
            continue
        aliases = REGION_ALIASES.get(place["id"], [fold(place["name"])])
        regions.append({
            "id": place["id"],
            "name": place["name"],
            "level": place["level"],
            "parentId": place.get("parentId"),
            "m49": M49.get(place["id"]),
            "aliases": aliases,
        })
    eras = []
    for era in graph["eras"]:
        aliases = ERA_ALIASES.get(era["id"], [])
        name = fold(era["name"])
        if name and name not in aliases:
            aliases = [name, *aliases]
        eras.append({
            "id": era["id"],
            "name": era["name"],
            "parentId": era.get("parentId"),
            "aliases": [alias for alias in dict.fromkeys(aliases) if alias],
        })
    return {"version": 1, "countries": countries, "regions": regions, "eras": eras, "genres": GENRES, "topics": TOPICS}


def load_verified(awards, graph, matches):
    films = {}
    for film in awards["films"] + graph["titles"]:
        films.setdefault(film["id"], film)
    rows = []
    for match in matches["matches"]:
        if not match.get("onVsee") or not match.get("slug"):
            continue
        film = films.get(match["filmId"]) or {}
        qid = film.get("wikidataId") or (match["filmId"] if str(match["filmId"]).startswith("Q") else None)
        imdb = film.get("imdbId")
        rows.append({
            "id": match["filmId"],
            "wikidataId": qid,
            "imdbId": imdb if isinstance(imdb, str) and imdb.startswith("tt") else None,
            "title": match.get("title") or film.get("title"),
            "year": match.get("year") if match.get("year") is not None else film.get("year"),
            "type": match.get("type") or film.get("type") or "movie",
            "vsee": vsee_block(match, None),
            "verification": {
                "onVsee": True,
                "method": "catalog-match",
                "source": "data/catalog/matches.json",
                "imdbId": imdb if isinstance(imdb, str) else None,
            },
        })
    return rows


def attach_missing_qids(rows: list[dict], catalog: Catalog):
    for row in rows:
        if row.get("wikidataId") or not row.get("title"):
            continue
        ids = search_qid(row["title"], row.get("year")) or []
        catalog.ensure(ids)
        matches = []
        for qid in ids:
            ent = catalog.entities.get(qid)
            if not ent or not (p31(ent) & (FILM_TYPES | SHOW_TYPES)):
                continue
            name = fold(label_of(ent) or "")
            if name != fold(row["title"]):
                continue
            year = year_of(ent)
            if row.get("year") and year and abs(int(row["year"]) - year) > 1:
                continue
            matches.append(qid)
        if len(matches) == 1:
            row["wikidataId"] = matches[0]
            row["id"] = row["id"]
            imdb = string_values(catalog.entities[matches[0]], "P345")
            if imdb and imdb[0].startswith("tt") and not row.get("imdbId"):
                row["imdbId"] = imdb[0]
            print(" linked", row["title"], matches[0], flush=True)
        elif matches:
            print(" ambiguous", row["title"], matches, flush=True)


def main():
    awards = json.loads(AWARDS_PATH.read_text())
    graph = json.loads(GRAPH_PATH.read_text())
    matches = json.loads(MATCHES_PATH.read_text())
    rows = load_verified(awards, graph, matches)
    print("verified from matches", len(rows), flush=True)
    existing_qids = {row["wikidataId"] for row in rows if row.get("wikidataId")}
    existing_imdb = {row["imdbId"] for row in rows if row.get("imdbId")}
    added_rows = discover(existing_qids, existing_imdb, graph)
    known_slugs = {row["vsee"]["slug"] for row in rows}
    for row in added_rows:
        if row["vsee"]["slug"] in known_slugs or row["id"] in {item["id"] for item in rows}:
            continue
        rows.append(row)
        known_slugs.add(row["vsee"]["slug"])
    print("rows after discovery", len(rows), "added", len(rows) - len(load_verified(awards, graph, matches)), flush=True)

    catalog = Catalog(graph)
    attach_missing_qids(rows, catalog)
    qids = [row["wikidataId"] for row in rows if row.get("wikidataId")]
    catalog.ensure(qids)
    # Pull referenced entities, then parents of places, a few hops.
    for hop in range(5):
        needed = []
        for qid in list(catalog.entities):
            ent = catalog.entities[qid]
            for pid in ("P57", "P161", "P58", "P136", "P840", "P495", "P364", "P921", "P144", "P179", "P2408", "P17", "P131", "P1366"):
                needed.extend(item for _, item in entity_ids(ent, pid))
        missing = [qid for qid in dict.fromkeys(needed) if qid not in catalog.entities]
        print(f"hop {hop} missing {len(missing)}", flush=True)
        if not missing:
            break
        catalog.ensure(missing)

    # Labels in an original language that the first fetch did not request.
    extra_langs = set()
    for row in rows:
        ent = catalog.entities.get(row.get("wikidataId") or "")
        if not ent:
            continue
        for _, lang_id in entity_ids(ent, "P364"):
            lang = catalog.entities.get(lang_id)
            if not lang:
                continue
            for code in string_values(lang, "P218"):
                if code and code not in ("en", "es") and code not in (ent.get("labels") or {}) and code not in (ent.get("aliases") or {}):
                    extra_langs.add(code)
    if extra_langs:
        print("extra langs", ",".join(sorted(extra_langs)), flush=True)
        extra = fetch_entities(qids, "|".join(sorted(extra_langs)), "labels|aliases")
        merge_labels(catalog.entities, extra)

    titles = [build_record(row, catalog) for row in rows]
    titles.sort(key=lambda row: row["id"])
    total = len(titles)
    added = sum(1 for row in titles if row["verification"]["method"] == "imdb")
    coverage = coverage_of(titles)
    doc = {
        "version": 1,
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "notes": [
            "One row per vSeeBox-verified title, shaped as a future Convex titleMetadata document.",
            "A value is stored only when Wikidata or the vSeeBox payload had it, and the source names that property or field.",
            "Previously verified rows come from data/catalog/matches.json. Rows added here matched a Wikidata P345 IMDb id to a catalog hit.",
            "P840 cities and regions keep their own name and roll up to a country through P17, P131, or one P1366 successor.",
            "UN M49 codes are the standard region and continent codes for that country in data/graph/graph.json.",
            "Era ids reuse the graph eras and the period map in scripts/fill_history.py.",
        ],
        "titles": titles,
        "coverage": coverage,
    }
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")))
    GAZETTEER_PATH.parent.mkdir(parents=True, exist_ok=True)
    GAZETTEER_PATH.write_text(json.dumps(gazetteer(graph), ensure_ascii=False, indent=2) + "\n")
    write_audit(coverage, total, added)
    print("wrote", OUT_PATH, "titles", total, "added", added)
    for key, item in coverage.items():
        print(f"  {key:16} {item['count']:4} {item['percent']}")


if __name__ == "__main__":
    main()
