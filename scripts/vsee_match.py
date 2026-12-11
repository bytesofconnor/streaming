"""Match a dataset title to one vSeeBox catalog row.

The catalog index is built from /titles list pages cached under /tmp/vsee-pages.
A match key is either an IMDb id or an exact normalized title plus the same
year. A title that only shares a year within one, or a genre word, is not a match.
Two catalog rows with the same title and year and no shared IMDb id are ambiguous
and are not used.
"""

from __future__ import annotations

import hashlib
import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

PAGES = Path("/tmp/vsee-pages")
SEARCH_CACHE = Path("/tmp/vsee-search")
# The list endpoint rejects page numbers above 1000. The default movie sort
# reports more pages than that, so the movie index is the reachable slice
# (pages 1–1000). Unmatched titles are confirmed with a title search.
MOVIE_PAGE_CAP = 1000
UA = {"User-Agent": "StreamCity/1.0 (catalog index)", "Accept": "application/json"}

IMDB_RE = re.compile(r"(tt\d+)")
TMDB_RE = re.compile(r"themoviedb\.org/(?:movie|tv)/(\d+)")


def fold(value: str) -> str:
    value = (value or "").casefold()
    value = re.sub(r"[^a-z0-9]+", " ", value)
    return re.sub(r"\s+", " ", value).strip()


def imdb_of(links) -> str:
    if not isinstance(links, dict):
        return ""
    match = IMDB_RE.search(links.get("imdb") or "")
    return match.group(1) if match else ""


def tmdb_of(links) -> str:
    if not isinstance(links, dict):
        return ""
    for value in links.values():
        if not isinstance(value, str):
            continue
        match = TMDB_RE.search(value)
        if match:
            return match.group(1)
    return ""


def _page_numbers(kind: str) -> set[int]:
    found = set()
    for path in PAGES.glob(f"{kind}-*.json"):
        suffix = path.stem[len(kind) + 1 :]
        if suffix.isdigit():
            found.add(int(suffix))
    return found


def assert_catalog_cache() -> int:
    if not PAGES.exists():
        raise SystemExit("No vSeeBox catalog cache at /tmp/vsee-pages. Download the title list first.")
    movies = _page_numbers("movie")
    shows = _page_numbers("show")
    missing_movies = [page for page in range(1, MOVIE_PAGE_CAP + 1) if page not in movies]
    if missing_movies:
        raise SystemExit(f"Movie catalog is missing {len(missing_movies)} of the {MOVIE_PAGE_CAP} reachable pages.")
    meta_path = PAGES / "show-1.json"
    if not meta_path.exists():
        raise SystemExit("Show catalog is missing page 1.")
    show_pages = int(json.loads(meta_path.read_text()).get("pages") or 0)
    if show_pages < 1 or show_pages > MOVIE_PAGE_CAP:
        raise SystemExit(f"Show catalog page count is unusable ({show_pages}).")
    missing_shows = [page for page in range(1, show_pages + 1) if page not in shows]
    if missing_shows:
        raise SystemExit(f"Show catalog is missing {len(missing_shows)} of {show_pages} pages.")
    return show_pages


def index_rows(rows: list[dict]) -> dict:
    by_imdb: dict[str, list[dict]] = {}
    by_tmdb: dict[str, list[dict]] = {}
    by_title_year: dict[str, list[dict]] = {}
    seen = set()
    for row in rows:
        slug = row.get("slug")
        kind = row.get("type")
        title = row.get("title")
        if not slug or not kind or not title:
            continue
        key = (kind, slug)
        if key in seen:
            continue
        seen.add(key)
        links = row.get("links") or {}
        item = {
            "type": kind,
            "slug": slug,
            "title": title,
            "year": row.get("year"),
            "poster": row.get("poster"),
            "quality": row.get("quality"),
            "imdb": imdb_of(links),
            "tmdb": tmdb_of(links),
            "scores": row.get("scores") or {},
        }
        if item["imdb"]:
            by_imdb.setdefault(item["imdb"], []).append(item)
        if item["tmdb"]:
            by_tmdb.setdefault(item["tmdb"], []).append(item)
        year = item["year"]
        if year is None:
            continue
        try:
            year = int(year)
        except (TypeError, ValueError):
            continue
        item["year"] = year
        by_title_year.setdefault(f"{fold(title)}|{year}", []).append(item)
    return {"by_imdb": by_imdb, "by_tmdb": by_tmdb, "by_title_year": by_title_year, "rows": len(seen)}


def load_catalog() -> dict:
    assert_catalog_cache()
    files = sorted(PAGES.glob("movie-*.json")) + sorted(PAGES.glob("show-*.json"))
    rows = []
    for path in files:
        suffix = path.stem.split("-", 1)[-1]
        if not suffix.isdigit():
            continue
        try:
            payload = json.loads(path.read_text())
        except json.JSONDecodeError:
            continue
        rows.extend(payload.get("results") or [])
    return index_rows(rows)


def _prefer(items: list[dict]) -> dict:
    def rank(item: dict):
        return (
            0 if item.get("poster") else 1,
            0 if item.get("type") == "movie" else 1,
            item.get("slug") or "",
        )
    return sorted(items, key=rank)[0]


def names_of(film: dict) -> list[str]:
    found = []
    for value in [film.get("title"), film.get("originalTitle")]:
        if value:
            found.append(value)
    for value in film.get("altTitles") or []:
        if value:
            found.append(value)
    seen = set()
    out = []
    for value in found:
        key = fold(value)
        if not key or key in seen:
            continue
        seen.add(key)
        out.append(value)
    return out


def match_film(film: dict, catalog: dict) -> tuple[dict, str] | None:
    """Return (catalog item, match key) or None."""
    imdb = (film.get("imdbId") or "").strip()
    if imdb.startswith("tt"):
        hits = catalog["by_imdb"].get(imdb) or []
        if len(hits) == 1:
            return hits[0], f"imdb:{imdb}"
        if len(hits) > 1:
            return _prefer(hits), f"imdb:{imdb}"
    tmdb = str(film.get("tmdbId") or "").strip()
    if tmdb.isdigit():
        hits = catalog["by_tmdb"].get(tmdb) or []
        if hits:
            return _prefer(hits), f"tmdb:{tmdb}"
    year = film.get("year")
    if year is None:
        return None
    try:
        year = int(year)
    except (TypeError, ValueError):
        return None
    hits = []
    seen = set()
    for name in names_of(film):
        for item in catalog["by_title_year"].get(f"{fold(name)}|{year}", []):
            ident = (item["type"], item["slug"])
            if ident in seen:
                continue
            seen.add(ident)
            if imdb.startswith("tt") and item.get("imdb") and item["imdb"] != imdb:
                continue
            hits.append(item)
    if len(hits) != 1:
        return None
    item = hits[0]
    return item, f"title:{fold(item['title'])}|{year}"


def _get_json(url: str) -> dict:
    delay = 1
    last = None
    for _ in range(5):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=30) as res:
                return json.loads(res.read().decode())
        except Exception as exc:  # noqa: BLE001
            last = exc
            time.sleep(delay)
            delay = min(delay * 2, 12)
    print(" search fail", url, last, flush=True)
    return {}


def search_rows(query: str) -> list[dict]:
    """One page of title search. The list API does not find an IMDb id query."""
    SEARCH_CACHE.mkdir(parents=True, exist_ok=True)
    digest = hashlib.sha256(fold(query).encode()).hexdigest()
    dest = SEARCH_CACHE / f"{digest}.json"
    if dest.exists() and dest.stat().st_size > 20:
        try:
            return json.loads(dest.read_text()).get("results") or []
        except json.JSONDecodeError:
            pass
    url = "https://watchonvseebox.com/api/v1/titles?" + urllib.parse.urlencode({
        "q": query,
        "per_page": 48,
    })
    payload = _get_json(url)
    if payload.get("results") is not None:
        dest.write_text(json.dumps(payload))
    return payload.get("results") or []


def search_match(film: dict) -> tuple[dict, str] | None:
    """Confirm a title the paged index did not contain.

    The movie list stops at page 1000, so a real catalog row can sit past that
    cap. Search results are matched with the same IMDb or exact title+year rule.
    """
    rows = []
    seen = set()
    for name in names_of(film)[:2]:
        for row in search_rows(name):
            ident = (row.get("type"), row.get("slug"))
            if ident in seen:
                continue
            seen.add(ident)
            rows.append(row)
    if not rows:
        return None
    return match_film(film, index_rows(rows))
