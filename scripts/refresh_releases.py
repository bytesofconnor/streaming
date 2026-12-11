#!/usr/bin/env python3
"""Titles on vSeeBox whose real publication date falls in the last 12 months.

Dates come from Wikidata P577 (United States release when that statement exists,
otherwise the earliest month-or-day statement) or, when Wikidata has no usable
date, from the vSeeBox title field release_date. The catalog year is not a date.
A year-only Wikidata value is ignored. Nothing is guessed.
"""

from __future__ import annotations

import json
import re
import time
import urllib.parse
import urllib.request
from datetime import date, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

from wd_query import batches, quote_ids, sparql

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "releases" / "new-releases.json"
BASE = "https://watchonvseebox.com/api/v1/"
UA = {"User-Agent": "StreamCity/1.0 (release dates)", "Accept": "application/json"}
US = "Q30"
IMDB = re.compile(r"tt\d+")


def today() -> date:
    from datetime import datetime

    return datetime.now(ZoneInfo("America/Chicago")).date()


def add_months(day: date, months: int) -> date:
    month_index = day.month - 1 + months
    year = day.year + month_index // 12
    month = month_index % 12 + 1
    # Clamp the day so 31 March minus a month does not land on a missing day.
    last = [31, 29 if year % 4 == 0 and (year % 100 != 0 or year % 400 == 0) else 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1]
    return date(year, month, min(day.day, last))


def in_window(value: str, precision: str, day: date) -> bool:
    start = add_months(day, -12).isoformat()
    end = day.isoformat()
    if precision == "day":
        return bool(re.fullmatch(r"\d{4}-\d{2}-\d{2}", value)) and start <= value <= end
    if not re.fullmatch(r"\d{4}-\d{2}", value):
        return False
    year, month = int(value[:4]), int(value[5:7])
    if month < 1 or month > 12:
        return False
    start_month = f"{value}-01"
    if month == 12:
        next_month = date(year + 1, 1, 1)
    else:
        next_month = date(year, month + 1, 1)
    end_month = (next_month - timedelta(days=1)).isoformat()
    return start_month >= start and end_month <= end


def get_json(url: str):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=40) as response:
        return json.load(response)


def page_catalog(kind: str) -> list[dict]:
    found = []
    for page in range(1, 160):
        payload = get_json(f"{BASE}titles?type={kind}&sort=year&per_page=48&page={page}")
        rows = payload.get("results") or []
        if not rows:
            break
        years = [row.get("year") or 0 for row in rows]
        for row in rows:
            if (row.get("year") or 0) >= 2025 and row.get("slug") and row.get("type") in ("movie", "show"):
                found.append(row)
        print(kind, page, "years", min(years), max(years), "kept", len(found), flush=True)
        if min(years) < 2025:
            break
        time.sleep(0.25)
    return found


def imdb_of(row: dict) -> str | None:
    link = ((row.get("links") or {}).get("imdb") or "")
    match = IMDB.search(link)
    return match.group(0) if match else None


def wikidata_dates(imdb_ids: list[str]) -> dict[str, dict]:
    chosen: dict[str, list[dict]] = {}
    id_list = sorted(set(imdb_ids))
    for index, chunk in enumerate(batches(id_list, 40), start=1):
        query = f"""
        SELECT ?imdb ?item ?pub ?precision ?place WHERE {{
          VALUES ?imdb {{ {quote_ids(chunk)} }}
          ?item wdt:P345 ?imdb .
          ?item p:P577 ?stmt .
          ?stmt psv:P577 ?tv .
          ?tv wikibase:timeValue ?pub .
          ?tv wikibase:timePrecision ?precision .
          OPTIONAL {{ ?stmt pq:P291 ?place }}
        }}
        """
        print("wikidata dates", index, "of", (len(id_list) + 39) // 40, flush=True)
        for row in sparql(query):
            imdb = row["imdb"]["value"]
            raw = row["pub"]["value"]
            precision = int(float(row["precision"]["value"]))
            if precision < 10:
                continue
            stamp = raw[1:11] if raw.startswith("+") else raw[:10]
            if precision == 10:
                stored = {"date": stamp[:7], "precision": "month"}
            else:
                stored = {"date": stamp, "precision": "day"}
            place = row.get("place", {}).get("value", "")
            stored["us"] = place.endswith("/Q30") or place == US
            stored["qid"] = row["item"]["value"].rsplit("/", 1)[-1]
            chosen.setdefault(imdb, []).append(stored)
        time.sleep(0.8)
    picked = {}
    for imdb, rows in chosen.items():
        us_rows = [row for row in rows if row["us"]]
        pool = us_rows or rows
        pool.sort(key=lambda row: row["date"])
        best = pool[0]
        best["us"] = bool(us_rows)
        picked[imdb] = best
    return picked


def catalog_date(kind: str, slug: str) -> tuple[str | None, str | None]:
    payload = None
    last = "no attempt"
    for attempt in range(6):
        try:
            payload = get_json(f"{BASE}titles/{kind}/{urllib.parse.quote(slug)}")
            break
        except Exception as exc:  # noqa: BLE001 - the catalog answers 429 and 502 under load
            last = str(exc)
            time.sleep(min(30, 2 ** attempt))
    if payload is None:
        print("detail miss", kind, slug, last, flush=True)
        return None, None
    raw = payload.get("release_date") or ""
    quality = payload.get("quality")
    if re.fullmatch(r"\d{4}-\d{2}-\d{2}", raw):
        return raw, quality if isinstance(quality, str) and quality.strip() else None
    return None, quality if isinstance(quality, str) and quality.strip() else None


def main() -> None:
    day = today()
    captured = day.isoformat()
    rows = page_catalog("movie") + page_catalog("show")
    by_key = {}
    for row in rows:
        by_key[(row["type"], row["slug"])] = row
    print("candidates", len(by_key), flush=True)
    imdbs = [imdb for row in by_key.values() if (imdb := imdb_of(row))]
    dates = wikidata_dates(imdbs)
    print("wikidata dates", len(dates), flush=True)
    titles = []
    detail_calls = 0
    for (kind, slug), row in by_key.items():
        imdb = imdb_of(row)
        wiki = dates.get(imdb or "")
        source = None
        release = None
        precision = None
        qid = None
        us = False
        quality = row.get("quality") if isinstance(row.get("quality"), str) and row.get("quality").strip() else None
        if wiki and in_window(wiki["date"], wiki["precision"], day):
            source = "wikidata-p577"
            release = wiki["date"]
            precision = wiki["precision"]
            qid = wiki.get("qid")
            us = wiki["us"]
        elif wiki:
            continue
        else:
            detail_calls += 1
            if detail_calls % 25 == 0:
                print("catalog details", detail_calls, flush=True)
            catalog, detail_quality = catalog_date(kind, slug)
            time.sleep(0.55)
            if detail_quality and not quality:
                quality = detail_quality
            if not catalog or not in_window(catalog, "day", day):
                continue
            source = "vseebox-catalog"
            release = catalog
            precision = "day"
        titles.append({
            "type": kind,
            "slug": slug,
            "title": row.get("title") or slug,
            "imdbId": imdb,
            "wikidataId": qid,
            "poster": row.get("poster") if isinstance(row.get("poster"), str) and row.get("poster").startswith("https://") else None,
            "quality": quality,
            "releaseDate": release,
            "precision": precision,
            "source": source,
            "capturedAt": captured,
            "usRelease": us,
        })
    titles.sort(key=lambda item: (item["releaseDate"] if item["precision"] == "day" else item["releaseDate"] + "-01", item["title"]), reverse=True)
    # Stable newest-first: the reverse sort above puts titles after dates. Sort explicitly.
    titles.sort(key=lambda item: item["title"])
    titles.sort(key=lambda item: item["releaseDate"] if item["precision"] == "day" else item["releaseDate"][:7] + "-01", reverse=True)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    doc = {
        "version": 1,
        "generatedAt": captured + "T00:00:00-06:00",
        "notes": [
            "Every title was returned by the vSeeBox catalog, so it is on vSeeBox.",
            "releaseDate is Wikidata P577 when that statement has a month or a day. A United States place (P291 Q30) wins over other places; otherwise the earliest statement is kept.",
            "When Wikidata has no month or day, release_date on the vSeeBox title is used and source is vseebox-catalog.",
            "The catalog year field is not a release date. Year-only Wikidata values are ignored. Dates outside the last 12 months are omitted.",
            "There is no added-date row. This file is new releases only.",
        ],
        "titles": titles,
    }
    OUT.write_text(json.dumps(doc, ensure_ascii=False, indent=2) + "\n")
    print("wrote", len(titles), "to", OUT, flush=True)


if __name__ == "__main__":
    main()
