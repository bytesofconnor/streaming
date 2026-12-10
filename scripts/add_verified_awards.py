#!/usr/bin/env python3
"""Add festival winners that were empty until an official or press source named them.

A year stays empty when no source named the prize. Honorary prizes are not added.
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
UA = {"User-Agent": "StreamCity/1.0 (awards)", "Accept-Encoding": "identity"}

# body, year, category, title, source url, verification
ROWS = [
    ("afa", 2023, "Best Film", "Drive My Car", "https://www.afa-academy.com/awardsrecord_en/", "afa-official"),
    ("afa", 2023, "Best Director", "Broker", "https://www.afa-academy.com/awardsrecord_en/", "afa-official"),
    ("afa", 2023, "Best Actor", "Where the Wind Blows", "https://www.afa-academy.com/awardsrecord_en/", "afa-official"),
    ("afa", 2023, "Best Actress", "Decision to Leave", "https://www.afa-academy.com/awardsrecord_en/", "afa-official"),
    ("afa", 2023, "Best Screenplay", "Decision to Leave", "https://www.afa-academy.com/awardsrecord_en/", "afa-official"),
    ("ariel", 2022, "Best Picture", "Noche de fuego", "https://es.wikipedia.org/wiki/LXIV_edici%C3%B3n_de_los_Premios_Ariel", "wikipedia-es"),
    ("ariel", 2022, "Best Director", "Una película de policías", "https://es.wikipedia.org/wiki/LXIV_edici%C3%B3n_de_los_Premios_Ariel", "wikipedia-es"),
    ("ariel", 2022, "Best Actor", "Una película de policías", "https://es.wikipedia.org/wiki/LXIV_edici%C3%B3n_de_los_Premios_Ariel", "wikipedia-es"),
    ("ariel", 2022, "Best Actress", "Una película de policías", "https://es.wikipedia.org/wiki/LXIV_edici%C3%B3n_de_los_Premios_Ariel", "wikipedia-es"),
    ("ariel", 2022, "Best Original Screenplay", "Una película de policías", "https://es.wikipedia.org/wiki/LXIV_edici%C3%B3n_de_los_Premios_Ariel", "wikipedia-es"),
    ("guadalajara", 2022, "Mezcal Best Mexican Film", "El reino de Dios", "https://ficg.mx/edicion/ficg-37/", "ficg-official"),
    ("guadalajara", 2022, "Best Ibero-American Film", "Carajita", "https://ficg.mx/edicion/ficg-37/", "ficg-official"),
    ("morelia", 2022, "Best Mexican Feature", "El norte sobre el vacío", "https://moreliafilmfest.com/el-ficm-premio-lo-mejor-de-su-20a-edicion", "ficm-official"),
    ("morelia", 2022, "Best Mexican Documentary", "Malintzin 17", "https://moreliafilmfest.com/el-ficm-premio-lo-mejor-de-su-20a-edicion", "ficm-official"),
    ("morelia", 2023, "Best Mexican Feature", "Tótem", "https://moreliafilmfest.com/el-21er-ficm-premio-lo-mejor-de-su-seleccion-oficial", "ficm-official"),
    ("morelia", 2023, "Best Mexican Documentary", "El eco", "https://moreliafilmfest.com/el-21er-ficm-premio-lo-mejor-de-su-seleccion-oficial", "ficm-official"),
    ("mar-del-plata", 2026, "Astor Piazzolla for best feature", "The Night Arezou Disappeared", "https://ahoramardelplata.com.ar/espectaculos/the-night-arezou-disappeared-fue-elegida-la-mejor-pelicula-del-festival-de-cine", "press"),
    ("fenavid", 2022, "Best Bolivian documentary", "Héroes de piedra", "https://www.opinion.com.bo/cultura/2-obras-llajta-ganan-fenavid-iran-mas-eventos-mundiales/20221031232839885777.html", "press"),
    ("fenavid", 2023, "Best Fiction Feature", "Los de Abajo", "https://www.fenavid.com/pt/services-9", "fenavid-official"),
    ("fenavid", 2023, "Best Documentary Feature", "Guapo'y", "https://www.fenavid.com/pt/services-9", "fenavid-official"),
    ("fenavid", 2023, "SIGNIS fiction feature", "Los de Abajo", "https://www.fenavid.com/pt/services-9", "fenavid-official"),
    ("fenavid", 2023, "SIGNIS documentary feature", "Guapo'y", "https://www.fenavid.com/pt/services-9", "fenavid-official"),
    ("fenavid", 2023, "Audience Award", "Los viejos soldados", "https://www.fenavid.com/pt/services-9", "fenavid-official"),
    ("fenavid", 2023, "Best Bolivian feature", "Los de Abajo", "https://www.fenavid.com/pt/services-9", "fenavid-official"),
    ("fenavid", 2024, "Best Fiction Feature", "O Barulho da Noite", "https://www.fenavid.com/copia-de-programa-oficial-2024", "fenavid-official"),
    ("fenavid", 2024, "Best Documentary Feature", "La Fugida", "https://www.fenavid.com/copia-de-programa-oficial-2024", "fenavid-official"),
    ("fenavid", 2024, "SIGNIS fiction feature", "O Barulho da Noite", "https://www.fenavid.com/copia-de-programa-oficial-2024", "fenavid-official"),
    ("fenavid", 2024, "SIGNIS documentary feature", "Por los senderos de la pachamama", "https://www.fenavid.com/copia-de-programa-oficial-2024", "fenavid-official"),
    ("fenavid", 2025, "Best Fiction Feature", "Los Inocentes", "https://eldeber.com.bo/sociales/fenavid-2025-cerro-broche-oro-premiando-talento-hace-grande-cine-boliviano-iberoamericano_1760470600", "press"),
    ("fenavid", 2025, "Best Documentary Feature", "Para Vivir, el implacable tiempo de Pablo Milanés", "https://eldeber.com.bo/sociales/fenavid-2025-cerro-broche-oro-premiando-talento-hace-grande-cine-boliviano-iberoamericano_1760470600", "press"),
]

NEW_OMISSIONS = [
    {
        "page": "Asian Film Awards 2022",
        "year": 2022,
        "reason": "There was no 2022 ceremony. The 15th was in 2021 and the 16th was on 12 March 2023.",
    },
    {
        "page": "19th Asian Film Awards",
        "year": 2026,
        "reason": "The academy suspended competitive prizes in 2026 and presented only special honors. Those honors are not film prizes.",
    },
    {
        "page": "FENAVID 2022",
        "year": 2022,
        "reason": "The fiction feature, documentary feature, SIGNIS, and audience winners were not named in the closing reports found. Only the Bolivian documentary, Héroes de piedra, was.",
    },
    {
        "page": "FENAVID 2024",
        "year": 2024,
        "reason": "The official winners list names fiction, documentary, and both SIGNIS feature prizes. It does not name an audience award or a separate Bolivian feature.",
    },
    {
        "page": "FENAVID 2025",
        "year": 2025,
        "reason": "El Deber names the best film and the best documentary. SIGNIS and the audience award were not in that report.",
    },
]


def norm(text: str) -> str:
    text = text.casefold().replace("–", "-").replace("—", "-")
    text = re.sub(r"[^a-z0-9]+", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", norm(text)).strip("-")


def get(url: str):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=40) as res:
        return json.loads(res.read().decode())


def resolve(titles: list[str]) -> dict[str, dict]:
    page_q = {}
    for i in range(0, len(titles), 20):
        data = get("https://en.wikipedia.org/w/api.php?" + urllib.parse.urlencode({
            "action": "query",
            "prop": "pageprops",
            "ppprop": "wikibase_item",
            "redirects": "1",
            "format": "json",
            "titles": "|".join(titles[i : i + 20]),
        }))
        redirects = {row["from"]: row["to"] for row in data.get("query", {}).get("redirects", [])}
        for page in data.get("query", {}).get("pages", {}).values():
            qid = (page.get("pageprops") or {}).get("wikibase_item")
            if qid:
                page_q[page["title"]] = qid
        for src, dst in redirects.items():
            if dst in page_q:
                page_q[src] = page_q[dst]
        time.sleep(0.3)
    qids = sorted(set(page_q.values()))
    entities = {}
    for i in range(0, len(qids), 40):
        data = get("https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode({
            "action": "wbgetentities",
            "ids": "|".join(qids[i : i + 40]),
            "props": "claims|labels|aliases",
            "languages": "en|es|pt|zh|ja|ko",
            "format": "json",
        }))
        entities.update(data.get("entities") or {})
        time.sleep(0.3)
    films = {}
    for title, qid in page_q.items():
        ent = entities.get(qid) or {}
        label = ((ent.get("labels") or {}).get("en") or {}).get("value") or title
        imdb = None
        for claim in (ent.get("claims") or {}).get("P345", []):
            value = claim.get("mainsnak", {}).get("datavalue", {}).get("value")
            if isinstance(value, str) and value.startswith("tt"):
                imdb = value
        year = None
        for claim in (ent.get("claims") or {}).get("P577", []):
            value = claim.get("mainsnak", {}).get("datavalue", {}).get("value") or {}
            if isinstance(value, dict) and value.get("time"):
                match = re.search(r"(\d{4})", value["time"])
                if match:
                    year = int(match.group(1))
                    break
        alts = []
        seen = {label.casefold(), title.casefold()}
        for lab in (ent.get("labels") or {}).values():
            value = lab.get("value")
            if value and value.casefold() not in seen:
                seen.add(value.casefold())
                alts.append(value)
        for group in (ent.get("aliases") or {}).values():
            for alias in group:
                value = alias.get("value")
                if value and value.casefold() not in seen:
                    seen.add(value.casefold())
                    alts.append(value)
        for claim in (ent.get("claims") or {}).get("P1476", []):
            value = claim.get("mainsnak", {}).get("datavalue", {}).get("value")
            text = value.get("text") if isinstance(value, dict) else None
            if text and text.casefold() not in seen:
                seen.add(text.casefold())
                alts.append(text)
        films[title] = {
            "id": qid,
            "wikidataId": qid,
            "imdbId": imdb,
            "title": label,
            "year": year,
            "altTitles": alts[:12],
        }
    return films


def main():
    doc = json.loads(AWARDS.read_text())
    by_title = {norm(film["title"]): film for film in doc["films"]}
    by_id = {film["id"]: film for film in doc["films"]}
    existing = {
        (entry["bodyId"], entry["year"], norm(entry["category"]), norm(by_id[entry["filmId"]]["title"]))
        for entry in doc["entries"]
        if entry["filmId"] in by_id
    }
    resolved = resolve(sorted({row[3] for row in ROWS}))
    added = 0
    for body, year, category, title, source, verification in ROWS:
        film = resolved.get(title) or by_title.get(norm(title))
        if film is None:
            film = {
                "id": "title:" + slug(title),
                "wikidataId": None,
                "imdbId": None,
                "title": title,
                "year": year,
                "altTitles": [],
            }
        if film["id"] not in by_id:
            # Prefer an existing film with the same normalized title.
            same = by_title.get(norm(film["title"])) or by_title.get(norm(title))
            if same:
                film = same
            else:
                doc["films"].append(film)
                by_id[film["id"]] = film
                by_title[norm(film["title"])] = film
        key = (body, year, norm(category), norm(by_id[film["id"]]["title"] if film["id"] in by_id else title))
        if key in existing:
            continue
        existing.add(key)
        doc["entries"].append({
            "id": ":".join([body, str(year), slug(category), "winner", film["id"]]),
            "filmId": film["id"],
            "bodyId": body,
            "year": year,
            "category": category,
            "result": "winner",
            "source": source,
            "verification": verification,
        })
        added += 1
    # Replace the old "could not verify" notes for years we rechecked.
    drop_pages = {
        "15th Asian Film Awards",
        "19th Asian Film Awards",
        "64th Ariel Awards",
        "Ariel Awards",
        "FICG Guadalajara",
        "Morelia",
        "Mar del Plata",
        "FENAVID",
    }
    doc["omissions"] = [row for row in doc["omissions"] if row.get("page") not in drop_pages]
    doc["omissions"].extend(NEW_OMISSIONS)
    winners = sum(1 for entry in doc["entries"] if entry["result"] == "winner")
    doc["coverage"] = {
        "films": len(doc["films"]),
        "entries": len(doc["entries"]),
        "winners": winners,
        "nominees": sum(1 for entry in doc["entries"] if entry["result"] == "nominee"),
        "competition": sum(1 for entry in doc["entries"] if entry["result"] == "competition"),
        "withImdb": sum(1 for film in doc["films"] if film.get("imdbId")),
        "withQid": sum(1 for film in doc["films"] if film.get("wikidataId")),
    }
    AWARDS.write_text(json.dumps(doc, ensure_ascii=False))
    print("added", added, "films", doc["coverage"])


if __name__ == "__main__":
    main()
