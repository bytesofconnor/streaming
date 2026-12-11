#!/usr/bin/env python3
"""Wikimedia artwork for films we already identified by Wikidata QID.

P3383 is a film poster, P154 a logo, P18 the item's image.
A file is kept only when Commons says the license is public domain, CC0, or CC BY / CC BY-SA.
The largest raster (or SVG) of those is the one we store.
"""

from __future__ import annotations

import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "artwork" / "commons.json"
UA = {"User-Agent": "vSeeBoxRemote/1.0 (artwork license check)"}
FREE = re.compile(r"\b(public domain|cc0|cc-zero|cc by-sa|cc-by-sa|cc by|cc-by|pd)\b", re.I)
BLOCK = re.compile(r"non-?free|fair use|all rights reserved", re.I)


def get(url: str):
    delay = 4
    last = None
    for _ in range(4):
        req = urllib.request.Request(url, headers={**UA, "Accept-Encoding": "identity"})
        try:
            with urllib.request.urlopen(req, timeout=60) as res:
                return json.loads(res.read().decode())
        except Exception as exc:
            last = exc
            time.sleep(delay)
            delay = min(delay * 2, 30)
    raise last


def filenames(entity: dict, prop: str) -> list[str]:
    found = []
    for claim in entity.get("claims", {}).get(prop, []):
        value = claim.get("mainsnak", {}).get("datavalue", {}).get("value")
        if isinstance(value, str) and value.strip():
            found.append(value.strip())
    return found


def meta_value(meta: dict, key: str) -> str:
    item = meta.get(key) or {}
    if isinstance(item, dict):
        return str(item.get("value") or "")
    return ""


def license_ok(meta: dict) -> tuple[bool, str, str]:
    name = meta_value(meta, "LicenseShortName")
    usage = meta_value(meta, "UsageTerms")
    blob = " ".join([name, usage, meta_value(meta, "License")])
    if not blob.strip() or BLOCK.search(blob):
        return False, name, meta_value(meta, "Restrictions")
    return bool(FREE.search(blob)), name, meta_value(meta, "Restrictions")


def imageinfo(names: list[str]) -> dict[str, dict]:
    out = {}
    for i in range(0, len(names), 20):
        chunk = names[i : i + 20]
        titles = "|".join("File:" + name for name in chunk)
        data = get("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode({
            "action": "query",
            "titles": titles,
            "prop": "imageinfo",
            "iiprop": "url|size|extmetadata|mime",
            "format": "json",
        }))
        for page in data.get("query", {}).get("pages", {}).values():
            title = page.get("title") or ""
            info = (page.get("imageinfo") or [None])[0]
            if title.startswith("File:") and info:
                out[title[5:]] = info
        time.sleep(0.25)
    return out


def artwork(info: dict, role: str, field: str) -> dict | None:
    meta = info.get("extmetadata") or {}
    ok, license_name, restriction = license_ok(meta)
    if not ok:
        return None
    mime = info.get("mime") or ""
    if not mime.startswith("image/"):
        return None
    url = (info.get("url") or "").split("?")[0]
    if not url.startswith("https://upload.wikimedia.org/"):
        return None
    credit = re.sub(r"<[^>]+>", "", meta_value(meta, "Artist"))
    return {
        "role": role,
        "url": url,
        "width": info.get("width"),
        "height": info.get("height"),
        "source": "wikimedia",
        "sourceField": field,
        "license": license_name,
        "credit": credit[:180] or None,
        "restriction": restriction or None,
    }


def bigger(a: dict | None, b: dict | None) -> dict | None:
    if a is None:
        return b
    if b is None:
        return a
    return a if (a.get("width") or 0) >= (b.get("width") or 0) else b


def main():
    films = []
    awards = ROOT / "data" / "awards" / "awards.json"
    graph = ROOT / "data" / "graph" / "graph.json"
    if awards.exists():
        films.extend(json.loads(awards.read_text())["films"])
    if graph.exists():
        films.extend(json.loads(graph.read_text())["titles"])
    qids = sorted({film["wikidataId"] for film in films if film.get("wikidataId")})
    print("qids", len(qids))
    entities = {}
    for i in range(0, len(qids), 40):
        data = get("https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode({
            "action": "wbgetentities",
            "ids": "|".join(qids[i : i + 40]),
            "props": "claims",
            "format": "json",
        }))
        entities.update(data.get("entities", {}))
        time.sleep(0.3)
        if i % 400 == 0:
            print(" entities", i)

    wanted: dict[str, list[tuple[str, str, str]]] = {}
    files: set[str] = set()
    for qid in qids:
        ent = entities.get(qid) or {}
        rows = []
        for prop, role in (("P3383", "poster"), ("P18", "image"), ("P154", "logo")):
            for name in filenames(ent, prop):
                rows.append((prop, role, name))
                files.add(name)
        if rows:
            wanted[qid] = rows
    print("files", len(files))
    info = imageinfo(sorted(files))
    images = {}
    rejected = 0
    for qid, rows in wanted.items():
        slot = {"poster": None, "backdrop": None, "logo": None}
        for prop, role, name in rows:
            art = artwork(info.get(name) or {}, "poster" if role != "logo" else "logo", prop)
            if not art:
                rejected += 1
                continue
            if role == "logo":
                slot["logo"] = bigger(slot["logo"], art)
            elif role == "poster":
                slot["poster"] = bigger(slot["poster"], art)
            elif slot["poster"] is None:
                art = {**art, "role": "poster"}
                slot["poster"] = bigger(slot["poster"], art)
            else:
                art = {**art, "role": "backdrop"}
                slot["backdrop"] = bigger(slot["backdrop"], art)
        if any(slot.values()):
            images[qid] = slot
    doc = {
        "version": 1,
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "notes": [
            "Images come from Wikidata P3383 (film poster), P18 (image), and P154 (logo).",
            "A file is stored only when its Commons license is public domain, CC0, CC BY, or CC BY-SA.",
            "Within a role, the file with the greatest width is kept.",
            "P18 is a poster when the film has no licensed P3383, and a backdrop when a poster is already stored.",
        ],
        "rejectedUnlicensed": rejected,
        "images": images,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(doc))
    print("kept", len(images), "rejected", rejected, "wrote", OUT)


if __name__ == "__main__":
    main()
