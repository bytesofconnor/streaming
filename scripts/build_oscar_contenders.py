#!/usr/bin/env python3
"""Build data/awards/oscar-contenders.json for the 99th Academy Awards.

Every signal is read from a page this script fetches. A source that fails,
or a page that does not contain the expected list, is recorded under
omissions and contributes no films. Titles are matched to vSeeBox the same
way scripts/match_vsee.py matches the rest of the guide: IMDb id when we
have one, otherwise the normalized title and a year within one.
"""

from __future__ import annotations

import html
import json
import os
import re
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "awards" / "oscar-contenders.json"
CACHE = Path("/tmp/oscar-contenders")
VSEE = "https://watchonvseebox.com/api/v1/"
UA = {"User-Agent": "vSeeBoxRemote/1.0 (oscar contenders research)"}

# English titles used by a fetched page, applied only when both forms
# appear somewhere in the pages this run fetched.
ALIASES = {
    "minotaure": "Minotaur",
    "das getraumte abenteuer": "The Dreamed Adventure",
    "soudain": "All of a Sudden",
    "notre salut": "A Man of His Time",
    "kvinde ukendt": "Woman Unknown",
    "ga neung han sa rang": "Possible Love",
    "all of a sudden": "All of a Sudden",
}

CATEGORIES = [
    {"id": "picture", "name": "Best Picture"},
    {"id": "director", "name": "Directing"},
    {"id": "actor", "name": "Actor"},
    {"id": "actress", "name": "Actress"},
    {"id": "supporting", "name": "Supporting"},
    {"id": "international", "name": "International Feature"},
    {"id": "animated", "name": "Animated Feature"},
    {"id": "documentary", "name": "Documentary Feature"},
]


def fold(value: str) -> str:
    value = unicodedata.normalize("NFKD", value)
    value = "".join(char for char in value if not unicodedata.combining(char))
    value = value.casefold().replace("’", "'").replace("`", "'")
    value = re.sub(r"[^a-z0-9]+", " ", value)
    return re.sub(r"\s+", " ", value).strip()


def clean_title(raw: str) -> str:
    text = display_title(raw)
    studio = re.compile(
        r"\s*\((?:[^)]*(?:Pictures|Studios|Entertainment|Films|Netflix|Neon|MUBI|A24|Searchlight|Universal|Warner|Focus|Amazon|Sony|Kino|Bleecker|Janus|Magnolia|Oscilloscope|Greenwich|Sumerian|Special|Company|Classics)[^)]*)\)\s*$",
        re.I,
    )
    while studio.search(text):
        text = studio.sub("", text).strip()
    return text


def display_title(raw: str) -> str:
    text = raw.strip(" .\"'“”")
    text = re.sub(r"\s+", " ", text).replace("’", "'")
    letters = [char for char in text if char.isalpha()]
    if not letters or any(char.islower() for char in letters):
        return text
    small = {"a", "an", "the", "of", "and", "or", "in", "on", "at", "to", "for", "vs", "vs."}
    words = text.lower().split(" ")
    out = []
    for index, word in enumerate(words):
        if index > 0 and word in small:
            out.append(word)
            continue
        out.append(word[:1].upper() + word[1:] if word else word)
    titled = " ".join(out)
    return re.sub(r"'([a-z])", lambda match: "'" + match.group(1).upper(), titled)


def lines_of(page: str) -> list[str]:
    text = html.unescape(page)
    text = re.sub(r"(?is)<(script|style|noscript)\b.*?>.*?</\1>", " ", text)
    text = re.sub(r"(?i)<br\s*/?>", "\n", text)
    text = re.sub(r"(?i)</(p|div|li|h1|h2|h3|h4|tr|section|article)>", "\n", text)
    text = re.sub(r"(?i)<(p|div|li|h1|h2|h3|h4|tr|section|article)\b[^>]*>", "\n", text)
    text = re.sub(r"<[^>]+>", " ", text)
    text = text.replace("&amp;", "&").replace("&#8217;", "'").replace("&nbsp;", " ")
    text = text.replace("&#8211;", "–").replace("&ndash;", "–").replace("&mdash;", "—")
    rows = []
    for row in text.splitlines():
        clean = re.sub(r"\s+", " ", row).strip()
        if clean:
            rows.append(clean)
    return rows


def fetch(url: str) -> tuple[str | None, str | None]:
    CACHE.mkdir(parents=True, exist_ok=True)
    key = re.sub(r"[^a-zA-Z0-9]+", "_", url)[:140]
    path = CACHE / f"{key}.html"
    if path.exists() and path.stat().st_size > 1500:
        return path.read_text(errors="replace"), None
    req = urllib.request.Request(url, headers={**UA, "Accept": "text/html"})
    try:
        with urllib.request.urlopen(req, timeout=45) as res:
            data = res.read()
    except Exception as exc:
        return None, f"{type(exc).__name__}: {exc}"
    text = data.decode("utf-8", errors="replace")
    if len(text) < 1500 or "awsWafCookieDomainList" in text:
        return None, f"page was blocked or too short ({len(text)} bytes)"
    path.write_text(text)
    time.sleep(0.2)
    return text, None


class Bag:
    def __init__(self) -> None:
        self.signals: list[dict] = []
        self.corpus: list[str] = []

    def add(self, title: str, **signal) -> None:
        title = clean_title(title)
        if len(fold(title)) < 2 or len(title) > 80:
            return
        if any(word in title.lower() for word in ("nominating", "committee", "http", "winner:", "runner")):
            return
        signal = {
            "title": title,
            "result": signal.get("result") or "nominee",
            "label": signal["label"],
            "body": signal["body"],
            "bodyId": signal["bodyId"],
            "prize": signal.get("prize") or signal["label"],
            "categoryId": signal.get("categoryId"),
            "source": signal["source"],
            "captured": signal["captured"],
            "rank": signal.get("rank"),
        }
        self.signals.append(signal)


def section_items(rows: list[str], heading: str, stop: set[str]) -> list[str]:
    try:
        start = next(index for index, row in enumerate(rows) if row.upper() == heading.upper())
    except StopIteration:
        return []
    found = []
    for row in rows[start + 1 :]:
        if row.upper() in stop or row.upper().startswith("BEST TELEVISION") or row.upper().startswith("ABOUT "):
            break
        found.append(row)
    return found


def film_before_studio(row: str) -> str:
    row = re.sub(r"\s+[–—-]\s+[A-Z][A-Z ,/]+$", "", row).strip()
    return re.sub(r"\s*\([^)]*\)\s*$", "", row).strip()


def film_after_dash(row: str) -> str:
    parts = re.split(r"\s+[–—]\s+", row, maxsplit=1)
    film = parts[1] if len(parts) == 2 else row
    return film_before_studio(film)


def film_in_parens(row: str) -> str:
    match = re.search(r"\(([^)]+)\)", row)
    return match.group(1).strip() if match else ""


def parse_globes(bag: Bag, html: str, source: str, captured: str) -> None:
    rows = lines_of(html)
    stops = {
        "BEST MOTION PICTURE – DRAMA",
        "BEST MOTION PICTURE – MUSICAL OR COMEDY",
        "BEST MOTION PICTURE – ANIMATED",
        "CINEMATIC AND BOX OFFICE ACHIEVEMENT",
        "BEST MOTION PICTURE – NON-ENGLISH LANGUAGE",
        "BEST PERFORMANCE BY A FEMALE ACTOR IN A MOTION PICTURE – DRAMA",
        "BEST PERFORMANCE BY A MALE ACTOR IN A MOTION PICTURE – DRAMA",
        "BEST PERFORMANCE BY A FEMALE ACTOR IN A MOTION PICTURE – MUSICAL OR COMEDY",
        "BEST PERFORMANCE BY A MALE ACTOR IN A MOTION PICTURE – MUSICAL OR COMEDY",
        "BEST PERFORMANCE BY A FEMALE ACTOR IN A SUPPORTING ROLE IN ANY MOTION PICTURE",
        "BEST PERFORMANCE BY A MALE ACTOR IN A SUPPORTING ROLE IN ANY MOTION PICTURE",
        "BEST DIRECTOR – MOTION PICTURE",
        "BEST SCREENPLAY – MOTION PICTURE",
        "BEST ORIGINAL SCORE – MOTION PICTURE",
        "BEST ORIGINAL SONG – MOTION PICTURE",
        "BEST TELEVISION SERIES – DRAMA",
    }
    mapping = {
        "BEST MOTION PICTURE – DRAMA": ("picture", "before", "Best Motion Picture – Drama"),
        "BEST MOTION PICTURE – MUSICAL OR COMEDY": ("picture", "before", "Best Motion Picture – Musical or Comedy"),
        "BEST MOTION PICTURE – ANIMATED": ("animated", "before", "Best Motion Picture – Animated"),
        "BEST MOTION PICTURE – NON-ENGLISH LANGUAGE": ("international", "before", "Best Motion Picture – Non-English Language"),
        "BEST PERFORMANCE BY A FEMALE ACTOR IN A MOTION PICTURE – DRAMA": ("actress", "paren", "Best Female Actor – Drama"),
        "BEST PERFORMANCE BY A MALE ACTOR IN A MOTION PICTURE – DRAMA": ("actor", "paren", "Best Male Actor – Drama"),
        "BEST PERFORMANCE BY A FEMALE ACTOR IN A MOTION PICTURE – MUSICAL OR COMEDY": ("actress", "paren", "Best Female Actor – Musical or Comedy"),
        "BEST PERFORMANCE BY A MALE ACTOR IN A MOTION PICTURE – MUSICAL OR COMEDY": ("actor", "paren", "Best Male Actor – Musical or Comedy"),
        "BEST PERFORMANCE BY A FEMALE ACTOR IN A SUPPORTING ROLE IN ANY MOTION PICTURE": ("supporting", "paren", "Best Supporting Female Actor"),
        "BEST PERFORMANCE BY A MALE ACTOR IN A SUPPORTING ROLE IN ANY MOTION PICTURE": ("supporting", "paren", "Best Supporting Male Actor"),
        "BEST DIRECTOR – MOTION PICTURE": ("director", "paren", "Best Director"),
    }
    for heading, (category, mode, prize) in mapping.items():
        for row in section_items(rows, heading, stops):
            title = film_in_parens(row) if mode == "paren" else film_before_studio(row)
            bag.add(title, categoryId=category, result="nominee", label="Golden Globe nominee", body="Golden Globes", bodyId="globes", prize=prize, source=source, captured=captured)


def parse_critics(bag: Bag, html: str, source: str, captured: str) -> None:
    rows = lines_of(html)
    stops = {
        "BEST PICTURE", "BEST ACTOR", "BEST ACTRESS", "BEST SUPPORTING ACTOR", "BEST SUPPORTING ACTRESS",
        "BEST YOUNG ACTOR / ACTRESS", "BEST DIRECTOR", "BEST ORIGINAL SCREENPLAY", "BEST ADAPTED SCREENPLAY",
        "BEST CASTING AND ENSEMBLE", "BEST CINEMATOGRAPHY", "BEST PRODUCTION DESIGN", "BEST EDITING",
        "BEST COSTUME DESIGN", "BEST HAIR AND MAKEUP", "BEST VISUAL EFFECTS", "BEST STUNT DESIGN",
        "BEST ANIMATED FEATURE", "BEST COMEDY", "BEST FOREIGN LANGUAGE FILM", "BEST SONG", "BEST SCORE",
        "TELEVISION NOMINATIONS FOR THE 32ND ANNUAL CRITICS CHOICE AWARDS",
    }
    mapping = {
        "BEST PICTURE": ("picture", "before", "Best Picture"),
        "BEST ACTOR": ("actor", "dash", "Best Actor"),
        "BEST ACTRESS": ("actress", "dash", "Best Actress"),
        "BEST SUPPORTING ACTOR": ("supporting", "dash", "Best Supporting Actor"),
        "BEST SUPPORTING ACTRESS": ("supporting", "dash", "Best Supporting Actress"),
        "BEST DIRECTOR": ("director", "dash", "Best Director"),
        "BEST ANIMATED FEATURE": ("animated", "before", "Best Animated Feature"),
        "BEST FOREIGN LANGUAGE FILM": ("international", "before", "Best Foreign Language Film"),
    }
    for heading, (category, mode, prize) in mapping.items():
        for row in section_items(rows, heading, stops):
            if row.upper() in stops:
                break
            title = film_after_dash(row) if mode == "dash" else film_before_studio(row)
            bag.add(title, categoryId=category, result="nominee", label="Critics Choice nominee", body="Critics Choice", bodyId="critics", prize=prize, source=source, captured=captured)


def parse_gotham_noms(bag: Bag, html: str, source: str, captured: str) -> None:
    rows = lines_of(html)
    heads = {
        "Best Feature": ("picture", "titles"),
        "Best International Feature": ("international", "titles"),
        "Best Documentary Feature": ("documentary", "titles"),
        "Best Director": ("director", "person"),
        "Breakthrough Director": ("director", "person"),
        "Outstanding Lead Performance": (None, "person"),
        "Outstanding Supporting Performance": ("supporting", "person"),
        "Breakthrough Performer": (None, "person"),
        "Best Original Screenplay": (None, "skip"),
        "Best Adapted Screenplay": (None, "skip"),
        "Gotham Audience Award": ("picture", "titles"),
    }
    start = next((i for i, row in enumerate(rows) if "nominations for 2026 are" in row), None)
    if start is None:
        return
    current = None
    mode = None
    pending_name = False
    for row in rows[start + 1 :]:
        if row in heads:
            current, mode = heads[row]
            pending_name = False
            continue
        if row.startswith("Nominating Committee") or row.startswith("About "):
            break
        if current is None:
            continue
        low = row.lower()
        if "director;" in low or "producer" in low or low.startswith("produced by") or low.startswith("directed by"):
            continue
        if mode == "skip":
            continue
        if mode == "titles":
            if row in {"Sponsors", "# # #"} or row.startswith("PRESS"):
                break
            bag.add(row, categoryId=current, result="nominee", label="Gotham nominee", body="Gotham Awards", bodyId="gotham", prize=heads_key(current), source=source, captured=captured)
        elif mode == "person":
            if pending_name or row.endswith(","):
                film = row.strip(" ,")
                if pending_name:
                    bag.add(film, categoryId=current, result="nominee", label="Gotham nominee", body="Gotham Awards", bodyId="gotham", prize="nomination", source=source, captured=captured)
                    pending_name = False
                else:
                    pending_name = True
            elif "," in row and not row.endswith(","):
                film = row.split(",", 1)[1]
                bag.add(film, categoryId=current, result="nominee", label="Gotham nominee", body="Gotham Awards", bodyId="gotham", prize="nomination", source=source, captured=captured)
                pending_name = False


def heads_key(category: str | None) -> str:
    return category or "nomination"


def parse_gotham_wins(bag: Bag, html: str, source: str, captured: str) -> None:
    rows = lines_of(html)
    blob = " ".join(rows)
    patterns = [
        (r"The winner for Best Feature was (.+?)\.", "picture", "Gotham Best Feature"),
        (r"The winners for Best International Feature were (.+?) and (.+?)\.", "international", "Gotham Best International Feature"),
        (r"The winner for Best Documentary Feature was (.+?)\.", "documentary", "Gotham Best Documentary"),
        (r"The winner for the Gotham Audience Award was (.+?)\.", "picture", "Gotham Audience Award"),
        (r"for ([A-Z][^.]{2,80}?) and [A-Z][^.]{0,40}? for ([A-Z][^.]{2,80}?)\.", "director", "Gotham Best Director"),
        (r"The winners for Outstanding Lead Performance were .+? in ([A-Z][^.]{2,80}?) and .+? in ([A-Z][^.]{2,80}?)\.", None, "Gotham lead performance"),
        (r"The winners for Outstanding Supporting Performance were .+? in ([A-Z][^.]{2,80}?) and .+? in ([A-Z][^.]{2,80}?)\.", "supporting", "Gotham supporting performance"),
    ]
    # Director sentence is more specific; parse it directly from the split lines.
    text = " ".join(rows)
    specs = [
        ("The winner for Best Feature was", "picture", "Best Feature", False),
        ("The winners for Best International Feature were", "international", "Best International Feature", True),
        ("The winner for Best Documentary Feature was", "documentary", "Best Documentary Feature", False),
        ("The winner for the Gotham Audience Award was", "picture", "Audience Award", False),
    ]
    for prefix, category, prize, pair in specs:
        if prefix not in text:
            continue
        chunk = text.split(prefix, 1)[1]
        chunk = chunk.split(" The ", 1)[0]
        titles = [part.strip(" .") for part in re.split(r"\band\b", chunk)]
        for title in titles:
            bag.add(title, categoryId=category, result="winner", label="Gotham winner", body="Gotham Awards", bodyId="gotham", prize=prize, source=source, captured=captured)
    director = re.search(r"Best Director were .+? for (.+?) and .+? for (.+?)\.", text)
    if director:
        for title in director.groups():
            bag.add(title, categoryId="director", result="winner", label="Gotham winner", body="Gotham Awards", bodyId="gotham", prize="Best Director", source=source, captured=captured)
    lead = re.search(r"Outstanding Lead Performance were .+? in (.+?) and .+? in (.+?)\.", text)
    if lead:
        for title in lead.groups():
            bag.add(title.strip(" ."), categoryId=None, result="winner", label="Gotham winner", body="Gotham Awards", bodyId="gotham", prize="Outstanding Lead Performance", source=source, captured=captured)
    support = re.search(r"Outstanding Supporting Performance were .+? in (.+?) and .+? in (.+?)\.", text)
    if support:
        for title in support.groups():
            bag.add(title.strip(" ."), categoryId="supporting", result="winner", label="Gotham winner", body="Gotham Awards", bodyId="gotham", prize="Outstanding Supporting Performance", source=source, captured=captured)
    bag.corpus.append(blob)


def parse_nbr(bag: Bag, page: str, source: str, captured: str) -> None:
    rows = lines_of(page)
    singles = {
        "Best Film": ("picture", "one", "NBR Best Film", "Best Film"),
        "Best Director": ("director", "comma", "NBR Best Director", "Best Director"),
        "Best Actor": ("actor", "comma", "NBR Best Actor", "Best Actor"),
        "Best Actress": ("actress", "comma", "NBR Best Actress", "Best Actress"),
        "Best Supporting Actor": ("supporting", "comma", "NBR supporting winner", "Best Supporting Actor"),
        "Best Supporting Actress": ("supporting", "comma", "NBR supporting winner", "Best Supporting Actress"),
        "Best Directorial Debut": ("director", "comma", "NBR directorial debut", "Best Directorial Debut"),
        "Breakthrough Performance": (None, "comma", "NBR breakthrough performance", "Breakthrough Performance"),
        "Best Animated Feature": ("animated", "one", "NBR Best Animated Feature", "Best Animated Feature"),
        "Best International Film": ("international", "one", "NBR Best International Film", "Best International Film"),
        "Best Documentary": ("documentary", "one", "NBR Best Documentary", "Best Documentary"),
    }
    lists = {
        "Top Films (in alphabetical order)": ("picture", "NBR top film", "Top Films"),
        "Top 5 International Films (in alphabetical order)": ("international", "NBR top international film", "Top 5 International Films"),
        "Top 5 Documentaries (in alphabetical order)": ("documentary", "NBR top documentary", "Top 5 Documentaries"),
    }
    for index, row in enumerate(rows):
        if " : " not in row and not row.endswith(":"):
            continue
        label, _, rest = row.partition(":")
        label = label.strip()
        rest = rest.strip()
        if label in singles and rest:
            category, mode, card, prize = singles[label]
            film = rest.split(",")[-1].strip() if mode == "comma" else rest
            bag.add(film, categoryId=category, result="winner", label=card, body="National Board of Review", bodyId="nbr", prize=prize, source=source, captured=captured)
            continue
        if label in lists and not rest:
            category, card, prize = lists[label]
            cursor = index + 1
            while cursor < len(rows) and " : " not in rows[cursor] and not rows[cursor].endswith(":") and not rows[cursor].startswith("ABOUT"):
                bag.add(rows[cursor], categoryId=category, result="honoree", label=card, body="National Board of Review", bodyId="nbr", prize=prize, source=source, captured=captured)
                cursor += 1


def parse_nyfcc(bag: Bag, page: str, source: str, captured: str) -> None:
    rows = lines_of(page)
    try:
        start = next(i for i, row in enumerate(rows) if row == "2026 Winners")
    except StopIteration:
        return
    wanted = {
        "Best Film:": ("picture", False, "Best Film", "NYFCC Best Film"),
        "Best Director:": ("director", True, "Best Director", "NYFCC Best Director"),
        "Best Actor:": ("actor", True, "Best Actor", "NYFCC Best Actor"),
        "Best Actress:": ("actress", True, "Best Actress", "NYFCC Best Actress"),
        "Best Supporting Actor:": ("supporting", True, "Best Supporting Actor", "NYFCC supporting winner"),
        "Best Supporting Actress:": ("supporting", True, "Best Supporting Actress", "NYFCC supporting winner"),
        "Best International Film:": ("international", False, "Best International Film", "NYFCC Best International Film"),
        "Best Animated Film:": ("animated", False, "Best Animated Film", "NYFCC Best Animated Film"),
        "Best Non-Fiction Film:": ("documentary", False, "Best Non-Fiction Film", "NYFCC Best Documentary"),
    }
    for index, row in enumerate(rows[start + 1 :], start + 1):
        if row.startswith("Search the Database") or row == "Year":
            break
        if row not in wanted or index + 1 >= len(rows):
            continue
        category, person, prize, label = wanted[row]
        film = rows[index + 1].strip(" ,")
        if person and "," in film:
            film = film.split(",")[-1].strip()
        bag.add(film, categoryId=category, result="winner", label=label, body="New York Film Critics Circle", bodyId="nyfcc", prize=prize, source=source, captured=captured)


def parse_lafca(bag: Bag, page: str, source: str, captured: str) -> None:
    rows = lines_of(page)
    heads = {
        "Best Film": "picture",
        "Best Director": "director",
        "Best Lead Performance": None,
        "Best Supporting Performance": "supporting",
        "Best Non-English Language Film": "international",
        "Best Documentary/Non-Fiction Film": "documentary",
        "Best Animation": "animated",
    }
    try:
        start = next(i for i, row in enumerate(rows) if row == "Best Film" and i + 1 < len(rows) and rows[i + 1].startswith("Winner"))
    except StopIteration:
        return

    def film_of(payload: str) -> str:
        payload = payload.strip(" ,")
        if "," not in payload:
            return payload
        person, film = payload.split(",", 1)
        if len(person.split()) <= 6:
            return film.strip()
        return payload

    current: str | None = None
    armed = False
    mode = "winner"
    for row in rows[start:]:
        if row in heads:
            current = heads[row]
            armed = True
            continue
        if row.startswith("New Generation") or row.startswith("Career Achievement"):
            break
        if row.startswith("Best ") and row not in heads:
            armed = False
            current = None
            continue
        if not armed:
            continue
        match = re.match(r"^(Winners?|Runners-up|Runner-up):\s*(.*)$", row)
        if match:
            mode = "winner" if match.group(1).startswith("Winner") else "runner-up"
            payload = match.group(2).strip()
            if payload:
                bag.add(film_of(payload), categoryId=current, result=mode if mode == "winner" else "runner-up", label="LAFCA winner" if mode == "winner" else "LAFCA runner-up", body="Los Angeles Film Critics Association", bodyId="lafca", prize=row.split(":")[0], source=source, captured=captured)
            continue
        if "," in row and not row.startswith("Best "):
            bag.add(film_of(row), categoryId=current, result=mode if mode == "winner" else "runner-up", label="LAFCA winner" if mode == "winner" else "LAFCA runner-up", body="Los Angeles Film Critics Association", bodyId="lafca", prize="award", source=source, captured=captured)


def leading_caps(text: str) -> str:
    words = []
    for word in text.split():
        letters = [char for char in word if char.isalpha()]
        if letters and all(char.isupper() for char in letters):
            words.append(word)
            continue
        break
    return " ".join(words).strip(" .")


def parse_cannes(bag: Bag, page: str, source: str, captured: str) -> None:
    rows = lines_of(page)
    try:
        start = rows.index("Feature Films")
        end = rows.index("Short Films")
    except ValueError:
        return
    prizes = [
        ("Palme d'or", "picture", "Cannes Palme d'Or"),
        ("Palme d’or", "picture", "Cannes Palme d'Or"),
        ("Grand Prix", "picture", "Cannes Grand Prix"),
        ("Best Director Prize", "director", "Cannes Best Director"),
        ("Jury Prize", "picture", "Cannes Jury Prize"),
        ("Best Performance for an Actress", "actress", "Cannes Best Actress"),
        ("Best Performance for an Actor", "actor", "Cannes Best Actor"),
    ]

    def which(row: str):
        for name, category, label in prizes:
            if row == name or row.startswith(name + " "):
                return category, label
        return None

    block = rows[start + 1 : end]
    index = 0
    while index < len(block):
        found = which(block[index])
        if not found:
            index += 1
            continue
        category, label = found
        index += 1
        chunk = []
        while index < len(block) and not which(block[index]) and not block[index].startswith("Best Screenplay"):
            chunk.append(block[index])
            index += 1
        text = " ".join(chunk)
        films = []
        if " for " in text:
            films = [leading_caps(part) for part in text.split(" for ")[1:]]
        elif " in " in text:
            films = [leading_caps(part) for part in text.split(" in ")[1:]]
        else:
            films = [leading_caps(text.split("directed")[0])]
        for film in films:
            if film:
                bag.add(film, categoryId=category, result="winner", label=label, body="Cannes Film Festival", bodyId="cannes", prize=label, source=source, captured=captured)
    for index, row in enumerate(rows):
        if row in {"Caméra d'or Prize", "Caméra d’or Prize", "Camera d'or Prize"} and index + 1 < len(rows):
            film = leading_caps(rows[index + 1]) or rows[index + 1]
            if not film.lower().startswith("directed"):
                bag.add(film, categoryId=None, result="winner", label="Cannes Caméra d'Or", body="Cannes Film Festival", bodyId="cannes", prize="Caméra d'Or", source=source, captured=captured)
            break


def parse_venice(bag: Bag, html: str, source: str, captured: str) -> None:
    rows = lines_of(html)
    try:
        start = next(i for i, row in enumerate(rows) if row == "Venezia 83")
        end = next(i for i, row in enumerate(rows) if row == "Orizzonti")
    except StopIteration:
        return
    text = " ".join(rows[start:end])
    specs = [
        (r"GOLDEN LION for Best Film to:\s*(.+?)\s+by ", "picture", "Venice Golden Lion"),
        (r"SILVER LION – GRAND JURY PRIZE to:\s*(.+?)\s+by ", "picture", "Venice Grand Jury Prize"),
        (r"SILVER LION – AWARD FOR BEST DIRECTOR to:\s*.+?\s+for the film\s+(.+?)\s+\(", "director", "Venice Best Director"),
        (r"COPPA VOLPI for Best Actress:\s*.+?\s+in the film\s+(.+?)\s+by ", "actress", "Venice Volpi Cup"),
        (r"COPPA VOLPI for Best Actor:\s*.+?\s+in the film\s+(.+?)\s+by ", "actor", "Venice Volpi Cup"),
        (r"SPECIAL JURY PRIZE to:\s*(.+?)\s+by ", "picture", "Venice Special Jury Prize"),
    ]
    for pattern, category, label in specs:
        match = re.search(pattern, text)
        if not match:
            continue
        raw = match.group(1).strip()
        paren = re.search(r"\(([^)]+)\)", raw)
        title = paren.group(1) if paren else raw
        bag.add(title, categoryId=category, result="winner", label=label, body="Venice Film Festival", bodyId="venice", prize=label, source=source, captured=captured)


def parse_tiff_guardian(bag: Bag, page: str, source: str, captured: str) -> None:
    rows = lines_of(page)
    for row in rows:
        won = re.search(r"drama (.+?) has won this year.s people.s choice", row, re.I)
        if won and "drama" in row[:40].lower():
            bag.add(won.group(1), categoryId="picture", result="winner", label="TIFF People's Choice", body="Toronto International Film Festival", bodyId="tiff", prize="People's Choice", source=source, captured=captured)
        runners = re.search(r"biopic (.+?) and .+? drama (.+?) were named this year.s runners-up", row, re.I)
        if runners:
            for title in runners.groups():
                bag.add(title, categoryId="picture", result="runner-up", label="TIFF People's Choice runner-up", body="Toronto International Film Festival", bodyId="tiff", prize="People's Choice runner-up", source=source, captured=captured)
        intl = re.search(r"drama ([A-Z][\w'’.-]+(?: [\w'’.-]+)?) named as the 2026 winner", row)
        if intl and "international" in row.lower():
            bag.add(intl.group(1), categoryId="international", result="winner", label="TIFF International People's Choice", body="Toronto International Film Festival", bodyId="tiff", prize="International People's Choice", source=source, captured=captured)


def parse_variety(bag: Bag, page: str, source: str, captured: str) -> None:
    rows = lines_of(page)
    wanted = {
        "Best Picture": "picture",
        "Directing": "director",
        "Actor": "actor",
        "Actress": "actress",
        "Supporting Actor": "supporting",
        "Supporting Actress": "supporting",
        "Animated Feature": "animated",
        "Documentary Feature": "documentary",
        "International Feature": "international",
    }
    other_heads = {
        "Original Screenplay", "Adapted Screenplay", "Casting", "Cinematography", "Production Design",
        "Film Editing", "Editing", "Costume Design", "Makeup and Hairstyling", "Hair and Makeup",
        "Visual Effects", "Sound", "Original Score", "Original Song", "Stunts", "Stunt Design",
        "Casting and Ensemble",
    }
    try:
        start = next(i for i, row in enumerate(rows) if row == "Best Picture" and "PREDICTED WINNER" in " ".join(rows[max(0, i - 6) : i + 1]))
    except StopIteration:
        return
    current = None
    pending = False
    for row in rows[start:]:
        if row in {"Loading comments...", "About Us"}:
            break
        if row in wanted or row in other_heads:
            current = wanted.get(row)
            pending = False
            continue
        if current is None or row.startswith("Image Credit") or row.startswith("Oscar category page"):
            continue
        if row.strip() == "***":
            if bag.signals and bag.signals[-1]["bodyId"] == "variety" and bag.signals[-1]["categoryId"] == current:
                bag.signals[-1]["label"] = "Variety predicted winner"
                bag.signals[-1]["prize"] = "predicted winner"
                bag.signals[-1]["rank"] = 1
            pending = False
            continue
        if "***" in row and not re.search(r"[“”\"]", row):
            pending = True
            continue
        match = re.search(r"[“\"]([^”\"]+)[”\"]", row)
        if not match:
            continue
        winner = pending or "***" in row
        pending = False
        bag.add(
            match.group(1),
            categoryId=current,
            result="prediction",
            label="Variety predicted winner" if winner else "Variety predicted nominee",
            body="Variety",
            bodyId="variety",
            prize="predicted winner" if winner else "predicted nominee",
            source=source,
            captured=captured,
            rank=1 if winner else None,
        )


def parse_goldderby(bag: Bag, html: str, source: str, captured: str) -> None:
    rows = lines_of(html)
    start = None
    for index, row in enumerate(rows):
        if row == "Best Picture" and index + 3 < len(rows) and rows[index + 1] in {"Best Picture", "Contender"}:
            start = index
    if start is None:
        return
    index = start
    while index < len(rows) and not re.fullmatch(r"\d+\.", rows[index]):
        index += 1
    while index + 2 < len(rows) and re.fullmatch(r"\d+\.", rows[index]):
        rank = int(rows[index][:-1])
        title = rows[index + 1]
        percent = rows[index + 2]
        if not re.fullmatch(r"\d+\.\d+%", percent):
            break
        bag.add(title, categoryId="picture", result="prediction", label=f"Gold Derby combined odds #{rank}", body="Gold Derby", bodyId="goldderby", prize=f"combined odds {percent}", source=source, captured=captured, rank=rank)
        index += 3


def english_title(title: str, corpus: str) -> str:
    key = fold(title)
    mapped = ALIASES.get(key)
    if not mapped:
        return display_title(title)
    if fold(mapped) == key:
        return display_title(title)
    if fold(title) in corpus and fold(mapped) in corpus:
        return mapped
    return display_title(title)


def vsee_get(path: str):
    cache = CACHE / "vsee"
    cache.mkdir(parents=True, exist_ok=True)
    key = re.sub(r"[^a-zA-Z0-9]+", "_", path)[:140]
    file = cache / f"{key}.json"
    if file.exists():
        return json.loads(file.read_text())
    req = urllib.request.Request(VSEE + path, headers={"Accept": "application/json", "User-Agent": UA["User-Agent"]})
    with urllib.request.urlopen(req, timeout=40) as res:
        data = json.loads(res.read().decode())
    file.write_text(json.dumps(data))
    time.sleep(0.55)
    return data


def results_of(payload):
    if isinstance(payload, list):
        return payload
    for key in ("results", "data", "titles"):
        if isinstance(payload.get(key), list):
            return payload[key]
    return []


def accept(item, title: str, alts: list[str], year: int) -> bool:
    # Contenders are features. A series with the same title (Mouse, 2025) is not the film.
    kind = (item.get("type") or "movie").lower()
    if kind not in {"movie", "film"}:
        return False
    names = {fold(title), *(fold(alt) for alt in alts)}
    if fold(item.get("title") or "") not in names:
        return False
    item_year = item.get("year")
    if item_year:
        return abs(int(item_year) - year) <= 1
    return False


def quality_rank(value: str | None) -> int:
    text = (value or "").lower()
    if "4k" in text or "2160" in text:
        return 0
    if "1080" in text:
        return 1
    if "hd" in text or "720" in text:
        return 2
    if text == "sd" or "sd" in text:
        return 3
    if "cam" in text:
        return 4
    if not text:
        return 6
    return 5


def largest_poster(url):
    if not isinstance(url, str) or not url.startswith("https://"):
        return None
    match = re.match(r"https://(?:image\.tmdb\.org|www\.themoviedb\.org)/t/p/[^/]+/([^?#]+)", url)
    if match:
        return "https://image.tmdb.org/t/p/original/" + match.group(1)
    return url


def search_vsee(title: str, alts: list[str], year: int):
    hits = []
    for query in [title, *alts]:
        if not query:
            continue
        try:
            payload = vsee_get("titles?q=" + urllib.parse.quote(query) + "&sort=relevance")
        except Exception as exc:
            print(" search fail", query, exc)
            continue
        for item in results_of(payload)[:8]:
            if accept(item, title, alts, year):
                hits.append(item)
        if hits:
            break
    if not hits:
        return None
    hits.sort(key=lambda item: (quality_rank(item.get("quality")), 0 if item.get("poster") else 1))
    best = hits[0]
    try:
        full = vsee_get(f"titles/{best.get('type') or 'movie'}/{best.get('slug')}")
    except Exception:
        full = best
    poster = largest_poster((full or {}).get("poster") or best.get("poster"))
    return {
        "checked": True,
        "onVsee": True,
        "checkedAt": time.strftime("%Y-%m-%d", time.gmtime()),
        "slug": best.get("slug"),
        "type": best.get("type") or "movie",
        "title": best.get("title"),
        "year": best.get("year"),
        "poster": poster,
        "quality": best.get("quality"),
        "source": "watchonvseebox",
    }


def main() -> None:
    captured = time.strftime("%Y-%m-%d", time.gmtime())
    bag = Bag()
    omissions = []
    sources = [
        ("globes", "https://goldenglobes.com/articles/nominations-announced-for-84th-annual-golden-globes/", parse_globes),
        ("critics", "https://www.criticschoice.com/nominations-announced-for-the-32nd-annual-critics-choice-awards-hosted-by-janelle-james/", parse_critics),
        ("gotham-noms", "https://thegotham.org/press/the-gothams-nominations-36th-edition/", parse_gotham_noms),
        ("gotham-wins", "https://thegotham.org/press/winners-36th-edition-of-the-gothams/", parse_gotham_wins),
        ("nbr", "https://nationalboardofreview.org/2026/12/national-board-of-review-names-2026-honorees/", parse_nbr),
        ("nyfcc", "https://www.nyfcc.com/awards/", parse_nyfcc),
        ("lafca", "https://deadline.com/2026/12/los-angeles-film-critics-association-2026-awards-winners-list-1237241916/", parse_lafca),
        ("cannes", "https://www.festival-cannes.com/en/press/press-releases/the-79th-festival-de-cannes-winners-list/", parse_cannes),
        ("venice", "https://www.labiennale.org/en/news/official-awards-83rd-venice-international-film-festival", parse_venice),
        ("tiff", "https://www.theguardian.com/film/2026/sep/20/la-bola-negra-toronto-film-festival", parse_tiff_guardian),
        ("variety", "https://variety.com/lists/2027-oscars-predictions/", parse_variety),
        ("goldderby", "https://www.goldderby.com/film/2026/oscars-2027-predictions-possible-love-project-hail-mary/", parse_goldderby),
    ]
    fetched_text = []
    for name, url, parser in sources:
        html, error = fetch(url)
        if not html:
            omissions.append({"id": name, "url": url, "reason": error or "empty page"})
            print("omit", name, error)
            continue
        before = len(bag.signals)
        parser(bag, html, url, captured)
        fetched_text.append(html)
        print(f"{name}: {len(bag.signals) - before} signals")
        if len(bag.signals) == before:
            omissions.append({"id": name, "url": url, "reason": "fetched, but no contender rows were read from the page"})

    afi_url = "https://www.afi.com/press/afi-awards-2026-honorees-announced/"
    afi_html, afi_error = fetch(afi_url)
    if not afi_html:
        omissions.append({"id": "afi", "url": afi_url, "reason": afi_error or "not fetched"})
        print("omit afi", afi_error)
    tiff_official = "https://tiff.net/press/news/tiff-announces-2026-award-winners"
    tiff_html, tiff_error = fetch(tiff_official)
    if not tiff_html:
        omissions.append({"id": "tiff-official", "url": tiff_official, "reason": tiff_error or "not fetched. People's Choice rows come from the Guardian story instead."})
    sag_url = "https://www.actorawards.org/awards/calendar"
    sag_html, sag_error = fetch(sag_url)
    if not sag_html:
        omissions.append({"id": "sag", "url": sag_url, "reason": sag_error or "not fetched"})
    else:
        sag_text = " ".join(lines_of(sag_html))
        if "Nominations Announced" in sag_text and "Jan 06, 2027" in sag_text:
            omissions.append({
                "id": "sag",
                "url": sag_url,
                "reason": "The Actor Awards calendar lists nominations for January 6, 2027. No nominee list is published yet, so SAG/Actor rows are omitted.",
            })
        else:
            omissions.append({"id": "sag", "url": sag_url, "reason": "The calendar page did not include a 2027 nominee list."})

    corpus = fold(" ".join(fetched_text))
    films: dict[str, dict] = {}
    for signal in bag.signals:
        title = english_title(signal["title"], corpus)
        key = fold(title)
        film = films.get(key)
        if film is None:
            film = {
                "id": re.sub(r"[^a-z0-9]+", "-", key).strip("-") + "-2026",
                "title": title,
                "year": 2026,
                "altTitles": [],
                "signals": [],
            }
            films[key] = film
        else:
            # Prefer the spelling with more lowercase letters.
            if sum(char.islower() for char in title) > sum(char.islower() for char in film["title"]):
                film["title"] = title
        raw = display_title(signal["title"])
        if fold(raw) != fold(film["title"]) and raw not in film["altTitles"]:
            film["altTitles"].append(raw)
        film["signals"].append({
            "id": f"{signal['bodyId']}-{signal['categoryId'] or 'other'}-{signal['result']}-{re.sub(r'[^a-z0-9]+', '-', fold(signal['prize']))[:32]}-{film['id']}",
            "body": signal["body"],
            "bodyId": signal["bodyId"],
            "result": signal["result"],
            "label": signal["label"],
            "prize": signal["prize"],
            "categoryId": signal["categoryId"],
            "source": signal["source"],
            "captured": signal["captured"],
            "rank": signal["rank"],
        })

    print("films", len(films), "checking vSeeBox")
    on_box = 0
    with_poster = 0
    for index, film in enumerate(films.values()):
        try:
            match = None if os.environ.get("OSCAR_SKIP_VSEE") else search_vsee(film["title"], film["altTitles"], film["year"])
        except Exception as exc:
            print(" vsee error", film["title"], exc)
            match = None
        if match:
            film["vsee"] = match
            on_box += 1
            if match.get("poster"):
                with_poster += 1
        else:
            film["vsee"] = {"checked": True, "onVsee": False, "checkedAt": captured, "source": "watchonvseebox"}
        if index % 20 == 0:
            print(index, film["title"], "on" if match else "off", flush=True)

    for film in films.values():
        seen = set()
        unique = []
        for signal in film["signals"]:
            marker = (signal["bodyId"], signal["result"], signal["prize"], signal["categoryId"], signal["label"])
            if marker in seen:
                continue
            seen.add(marker)
            unique.append(signal)
        film["signals"] = unique

    ordered = sorted(films.values(), key=lambda film: (-len(film["signals"]), film["title"]))
    doc = {
        "version": 1,
        "status": "contenders",
        "season": "2026-27",
        "ceremony": "99th Academy Awards",
        "filmsYear": 2026,
        "asOf": captured,
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "notes": [
            "status stays contenders until the Academy announces nominations. Set status to nominees and replace these rows with the official nomination list after that announcement.",
            "A film is stored only when a fetched page names it. Empty sources are listed in omissions.",
            "vsee.onVsee is a catalog search of movies: the normalized title matches and the year is within one. Series are not a match. The guide shows a title only when that flag is true and the catalog returned a poster URL.",
        ],
        "omissions": omissions,
        "categories": CATEGORIES,
        "films": ordered,
        "coverage": {
            "films": len(ordered),
            "signals": sum(len(film["signals"]) for film in ordered),
            "onVsee": on_box,
            "onVseeWithPoster": with_poster,
        },
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(doc, indent=2, ensure_ascii=False) + "\n")
    print("wrote", OUT)
    print(json.dumps(doc["coverage"]))
    print("omissions", [row["id"] for row in omissions])


if __name__ == "__main__":
    main()
