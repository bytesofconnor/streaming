"""Wikidata SPARQL helper. No API key."""

from __future__ import annotations

import json
import time
import urllib.parse
import urllib.request

ENDPOINT = "https://query.wikidata.org/sparql"
UA = "StreamCity/1.0 (https://github.com/bytesofconnor/streaming; ratings and release dates)"


def sparql(query: str, tries: int = 5) -> list[dict]:
    data = urllib.parse.urlencode({"query": query, "format": "json"}).encode()
    last = "no attempt"
    for attempt in range(tries):
        req = urllib.request.Request(
            ENDPOINT,
            data=data,
            headers={
                "User-Agent": UA,
                "Accept": "application/sparql-results+json",
                "Content-Type": "application/x-www-form-urlencoded",
            },
        )
        try:
            with urllib.request.urlopen(req, timeout=120) as response:
                payload = json.load(response)
            return payload["results"]["bindings"]
        except Exception as exc:  # noqa: BLE001 - retry the public endpoint
            last = str(exc)
            time.sleep(min(60, 2 ** attempt))
    raise RuntimeError(f"Wikidata query failed: {last}")


def batches(items: list[str], size: int):
    for start in range(0, len(items), size):
        yield items[start : start + size]


def quote_ids(imdb_ids: list[str]) -> str:
    return " ".join(json.dumps(item) for item in imdb_ids)
