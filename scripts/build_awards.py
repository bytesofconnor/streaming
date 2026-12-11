#!/usr/bin/env python3
"""Build versioned awards JSON from Wikipedia ceremony pages and named press sources.

A winner is recorded only when the page marks it (bold, or the awards list / infobox).
Years that are missing or disagree with the infobox are omitted and listed.
"""

from __future__ import annotations

import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "awards" / "awards.json"
CACHE = Path("/tmp/awards")
UA = {"User-Agent": "vSeeBoxRemote/1.0 (awards research)"}

BODIES = [
    {"id": "oscars", "name": "Academy Awards", "region": "hollywood"},
    {"id": "globes", "name": "Golden Globe Awards", "region": "hollywood"},
    {"id": "bafta", "name": "BAFTA Film Awards", "region": "hollywood"},
    {"id": "cannes", "name": "Cannes Film Festival", "region": "europe"},
    {"id": "venice", "name": "Venice Film Festival", "region": "europe"},
    {"id": "sundance", "name": "Sundance Film Festival", "region": "hollywood"},
    {"id": "berlin", "name": "Berlin International Film Festival", "region": "europe"},
    {"id": "afa", "name": "Asian Film Awards", "region": "asia"},
    {"id": "horse", "name": "Golden Horse Awards", "region": "asia"},
    {"id": "busan", "name": "Busan International Film Festival", "region": "asia"},
    {"id": "tokyo", "name": "Tokyo International Film Festival", "region": "asia"},
    {"id": "ariel", "name": "Ariel Awards", "region": "latin-america"},
    {"id": "guadalajara", "name": "FICG Guadalajara", "region": "latin-america"},
    {"id": "morelia", "name": "Morelia International Film Festival", "region": "latin-america"},
    {"id": "platino", "name": "Platino Awards", "region": "latin-america"},
    {"id": "mar-del-plata", "name": "Mar del Plata Film Festival", "region": "latin-america"},
    {"id": "fenavid", "name": "FENAVID", "region": "latin-america"},
    {"id": "ifta", "name": "IFTA Film & Drama Awards", "region": "ireland"},
    {"id": "galway", "name": "Galway Film Fleadh", "region": "ireland"},
    {"id": "dublin", "name": "Dublin International Film Festival", "region": "ireland"},
]


def get_json(url: str):
    delay = 3
    last = None
    for _ in range(4):
        req = urllib.request.Request(url, headers={**UA, "Accept-Encoding": "identity"})
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.loads(r.read().decode())
        except urllib.error.HTTPError as e:
            last = e
            if e.code == 404:
                raise
            time.sleep(delay)
            delay = min(delay * 2, 20)
        except Exception as e:
            last = e
            time.sleep(delay)
    raise last


def fetch_html(title: str) -> str | None:
    CACHE.mkdir(parents=True, exist_ok=True)
    safe = title.replace("/", "_")
    path = CACHE / f"{safe}.html"
    if path.exists() and path.stat().st_size > 500:
        return path.read_text(errors="replace")
    q = urllib.parse.urlencode({
        "action": "parse",
        "page": title,
        "prop": "text",
        "format": "json",
        "redirects": "1",
    })
    try:
        data = get_json("https://en.wikipedia.org/w/api.php?" + q)
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return None
        raise
    if "error" in data:
        return None
    html = data["parse"]["text"]["*"]
    path.write_text(html)
    time.sleep(0.3)
    return html


def clean(text: str) -> str:
    text = re.sub(r"\[[^\]]*\]", "", text)
    text = text.replace("\xa0", " ")
    text = re.sub(r"\s+", " ", text).strip()
    text = re.sub(r"\s*\((?:CdO|QP)\)\s*$", "", text).strip()
    return text


def norm(text: str) -> str:
    text = clean(text).casefold()
    text = text.replace("–", "-").replace("—", "-")
    text = re.sub(r"\s+", " ", text)
    return text


def years_in(text: str) -> list[int]:
    return [int(y) for y in re.findall(r"\b(20\d\d)\b", text)]


def infobox_year(soup) -> int | None:
    box = soup.find("table", class_="infobox")
    if not box:
        return None
    for tr in box.find_all("tr"):
        th, td = tr.find("th"), tr.find("td")
        if not th or not td:
            continue
        label = norm(th.get_text(" ", strip=True))
        if any(k in label for k in ("date", "presented", "festival date", "year")):
            ys = years_in(td.get_text(" ", strip=True))
            if ys:
                return ys[-1] if "date" in label else ys[0]
    return None


def film_from_italic(node) -> tuple[str, str | None]:
    anchor = None
    for a in node.find_all("a"):
        href = a.get("href") or ""
        classes = a.get("class") or []
        if href.startswith("/wiki/") and "new" not in classes:
            anchor = a
            break
    if anchor:
        title = clean(anchor.get_text(" ", strip=True))
        wiki = anchor.get("title") or title
        return title, wiki
    title = clean(node.get_text(" ", strip=True))
    title = re.sub(r"\s+by$", "", title).strip(" -–:")
    return title, None


def bold_italic(node, boundary_names=("td", "li")) -> bool:
    if node.find("b") or node.find("strong"):
        return True
    for parent in node.parents:
        if parent.name in ("b", "strong"):
            return True
        if parent.name in boundary_names:
            break
    return False


def source_work(italic) -> bool:
    """An italic after 'based on' is the novel or play, not the film."""
    li = italic.find_parent("li")
    if li is None:
        return False
    chunk = []
    for node in li.descendants:
        if node is italic:
            break
        if not getattr(node, "name", None):
            chunk.append(str(node))
    text = " ".join(chunk).casefold()
    return "based on" in text or "adapted from" in text


def films_in(container) -> list[dict]:
    found = []
    seen = set()
    for italic in container.find_all("i"):
        if source_work(italic):
            continue
        if italic.find_parent("div") is not None:
            div = italic.find_parent("div")
            if div and div.get("style") and "text-align:center" in div.get("style", ""):
                continue
        title, wiki = film_from_italic(italic)
        if not title or len(title) < 2:
            continue
        key = norm(title)
        if key in seen:
            continue
        seen.add(key)
        found.append({
            "title": title,
            "wiki": wiki,
            "winner": bold_italic(italic),
        })
    return found


def add_entry(bag, body, year, category, result, film, source, verification, edition=None):
    title = film["title"]
    if not title:
        return
    bag.append({
        "bodyId": body,
        "year": year,
        "edition": edition,
        "category": category,
        "result": result,
        "filmTitle": title,
        "wikiTitle": film.get("wiki"),
        "source": source,
        "verification": verification,
    })


def ordinal(n: int) -> str:
    if 10 <= n % 100 <= 20:
        suffix = "th"
    else:
        suffix = {1: "st", 2: "nd", 3: "rd"}.get(n % 10, "th")
    return f"{n}{suffix}"


def source_url(page: str) -> str:
    return "https://en.wikipedia.org/wiki/" + urllib.parse.quote(page.replace(" ", "_"))


def ceremony_table(soup, body, year, page, allow, edition=None):
    out = []
    url = source_url(page)
    for td in soup.find_all("td"):
        header = None
        for div in td.find_all("div"):
            style = div.get("style") or ""
            if "text-align" not in style and "background" not in style:
                continue
            anchor = div.find("a")
            header = clean(anchor.get_text(" ", strip=True) if anchor else div.get_text(" ", strip=True))
            if header:
                break
        if not header or not allow(header):
            continue
        films = films_in(td)
        winners = [f for f in films if f["winner"]]
        if not winners:
            continue
        win_keys = {norm(f["title"]) for f in winners}
        for film in winners:
            add_entry(out, body, year, header, "winner", film, url, "wikipedia-ceremony", edition)
        for film in films:
            if norm(film["title"]) in win_keys:
                continue
            add_entry(out, body, year, header, "nominee", film, url, "wikipedia-ceremony", edition)
    return out


def heading_text(node) -> str:
    return clean(node.get_text(" ", strip=True))


def previous_h2(h) -> str:
    parent = h.find_parent("div", class_="mw-heading") or h
    prev = parent.find_previous("h2")
    return heading_text(prev) if prev else ""


def section_after(h):
    parent = h.find_parent("div", class_="mw-heading") or h
    return parent.find_next_sibling()


def prize_items(ul, default_award: str | None):
    items = []
    for li in ul.find_all("li", recursive=False):
        raw = heading_text(li)
        before = clean(raw.split(":")[0]) if ":" in raw else ""
        award = before if before and len(before) <= 60 and " by " not in before.casefold() else None
        if not award:
            for anchor in li.find_all("a"):
                if anchor.find_parent("i") or anchor.find_parent("sup"):
                    continue
                award = clean(anchor.get_text(" ", strip=True))
                break
        if not award:
            award = default_award
        films = []
        seen = set()
        for italic in li.find_all("i"):
            owner = italic.find_parent("li")
            if owner is not None and owner is not li:
                if "special mention" in norm(heading_text(owner))[:80]:
                    continue
            title, wiki = film_from_italic(italic)
            if source_work(italic):
                continue
            if not title or norm(title) in seen or norm(title) == norm(award or ""):
                continue
            seen.add(norm(title))
            films.append({"title": title, "wiki": wiki, "winner": True})
        items.append((award or "", films, heading_text(li)))
    return items


def keep_named(award: str, names: list[str], banned: list[str]) -> bool:
    n = norm(award)
    if any(b in n for b in banned):
        return False
    return any(norm(name) == n or n.startswith(norm(name)) for name in names)


CANNES_NAMES = [
    "Palme d'Or", "Grand Prix", "Jury Prize", "Best Director",
    "Best Actor", "Best Actress", "Best Screenplay", "Caméra d'Or",
]
CANNES_BAN = [
    "honorary", "short", "certain regard", "special", "cinéfondation", "cinefondation",
    "immersive", "œil", "oeil", "queer", "critics", "acid", "chopard",
]


def parse_festival_prizes(soup, body, year, page, names, banned, award_heading, section_names):
    out = []
    url = source_url(page)
    for h in soup.find_all(["h2", "h3"]):
        label = heading_text(h)
        parent_h2 = previous_h2(h) if h.name == "h3" else label
        if h.name == "h2" and norm(label) != norm(award_heading):
            continue
        if h.name == "h3" and norm(parent_h2) != norm(award_heading):
            continue
        if h.name == "h3" and not any(norm(label) == norm(s) or norm(label).startswith(norm(s)) for s in section_names):
            continue
        sib = section_after(h)
        default = label if h.name == "h3" and norm(label) in {norm(n) for n in names} else None
        while sib is not None:
            if getattr(sib, "name", None) == "div" and sib.find(["h2", "h3"]):
                break
            if sib.name in ("h2", "h3"):
                break
            if sib.name == "ul":
                matched = False
                for award, films, raw in prize_items(sib, default):
                    blob = norm(award + " " + raw)
                    if "special mention" in blob[:48]:
                        continue
                    if any(b in norm(award) for b in banned):
                        continue
                    if not keep_named(award, names, banned) and default and keep_named(default, names, banned):
                        award = default
                    if not keep_named(award, names, banned):
                        continue
                    matched = True
                    for film in films:
                        add_entry(out, body, year, award, "winner", film, url, "wikipedia-ceremony")
                if h.name == "h3" and matched:
                    break
            sib = sib.find_next_sibling()
    return out


def parse_lineup(soup, body, year, page, parent_name, child_name, category):
    out = []
    url = source_url(page)
    for h in soup.find_all("h3"):
        if norm(heading_text(h)) != norm(child_name):
            continue
        parent = previous_h2(h)
        if norm(parent) != norm(parent_name):
            continue
        if "jur" in parent.casefold() or "award" in parent.casefold():
            continue
        sib = section_after(h)
        table = None
        while sib is not None:
            if getattr(sib, "name", None) == "div" and sib.find("h2"):
                break
            if sib.name == "table" and "wikitable" in " ".join(sib.get("class") or []):
                table = sib
                break
            if sib.name == "table":
                table = sib
                break
            sib = sib.find_next_sibling()
        if table is None:
            continue
        for tr in table.find_all("tr"):
            cells = tr.find_all("td")
            if not cells:
                continue
            anchor = cells[0].find("a")
            if anchor and (anchor.get("href") or "").startswith("/wiki/") and "new" not in (anchor.get("class") or []):
                title = clean(anchor.get_text(" ", strip=True))
                wiki = anchor.get("title") or title
            else:
                title = clean(cells[0].get_text(" ", strip=True))
                wiki = None
            title = re.sub(r"\s*\((?:CdO|QP)\)", "", title).strip()
            if not title or title.casefold() in {"english title", "title"}:
                continue
            add_entry(out, body, year, category, "competition", {"title": title, "wiki": wiki}, url, "wikipedia-lineup")
    return out


SUNDANCE_PROGRAMS = {
    "u.s. dramatic": "U.S. Dramatic",
    "us dramatic": "U.S. Dramatic",
    "u.s. documentary": "U.S. Documentary",
    "us documentary": "U.S. Documentary",
    "world cinema dramatic": "World Cinema Dramatic",
    "world cinema documentary": "World Cinema Documentary",
    "world documentary": "World Cinema Documentary",
}


def parse_sundance(soup, year, page):
    out = []
    url = source_url(page)
    def sundance_kind(label: str) -> str | None:
        if label.startswith("grand jury"):
            return "Grand Jury Prize"
        if label.startswith("audience"):
            return "Audience Award"
        if label.startswith("directing"):
            return "Directing Award"
        return None

    for h in soup.find_all("h3"):
        label = norm(heading_text(h))
        kind = sundance_kind(label)
        if not kind:
            continue
        if norm(previous_h2(h)) != "awards":
            continue
        ul = section_after(h)
        if ul is None or ul.name != "ul":
            continue
        for li in ul.find_all("li", recursive=False):
            raw = heading_text(li)
            prefix = norm(re.split(r"[:–-]", raw, maxsplit=1)[0])
            prefix = prefix.replace(" competition", "").replace(" directing award", "").strip()
            program = SUNDANCE_PROGRAMS.get(prefix)
            if not program:
                continue
            if kind == "Directing Award" and not program:
                continue
            films = []
            seen = set()
            for italic in li.find_all("i"):
                title, wiki = film_from_italic(italic)
                if title and norm(title) not in seen:
                    seen.add(norm(title))
                    films.append({"title": title, "wiki": wiki})
            if not films:
                continue
            film = films[0]
            add_entry(out, "sundance", year, f"{kind} — {program}", "winner", film, url, "wikipedia-ceremony")
    return out


def globe_category(section: str, column: str) -> str | None:
    s = norm(section)
    c = norm(column)
    if "television" in s or s.startswith("best series"):
        return None
    if s == "best motion picture" and c == "drama":
        return "Best Motion Picture – Drama"
    if s == "best motion picture" and "musical" in c:
        return "Best Motion Picture – Musical or Comedy"
    if s == "best motion picture" and "animat" in c:
        return "Best Motion Picture – Animated"
    if "non-english" in s or "foreign" in s or "non-english" in c or "foreign language" in c:
        return "Best Motion Picture – Non-English Language"
    if "animat" in s:
        return "Best Motion Picture – Animated"
    if "drama" in s and "performance" in s and c == "actor":
        return "Best Actor in a Motion Picture – Drama"
    if "drama" in s and "performance" in s and c == "actress":
        return "Best Actress in a Motion Picture – Drama"
    if "musical" in s and c == "actor":
        return "Best Actor in a Motion Picture – Musical or Comedy"
    if "musical" in s and c == "actress":
        return "Best Actress in a Motion Picture – Musical or Comedy"
    if "supporting" in s and "actress" in c:
        return "Best Supporting Actress in a Motion Picture"
    if "supporting" in s and "actor" in c:
        return "Best Supporting Actor in a Motion Picture"
    if c in {"best director", "director"} or s == "best director":
        return "Best Director"
    if "screenplay" in c or s == "best screenplay":
        return "Best Screenplay"
    return None


def parse_globe_legacy(soup, year, page):
    """79th/80th Globes use section headers instead of one cell per category."""
    out = []
    url = source_url(page)
    for table in soup.find_all("table", class_="wikitable"):
        first = table.find("th")
        if not first or "motion" not in norm(first.get_text(" ", strip=True)):
            continue
        section = ""
        columns: list[str] = []
        for tr in table.find_all("tr"):
            ths = tr.find_all("th", recursive=False)
            tds = tr.find_all("td", recursive=False)
            if ths and not tds:
                texts = [clean(th.get_text(" ", strip=True)) for th in ths]
                if len(texts) == 1 and texts[0].lower().startswith("best"):
                    section = texts[0]
                    columns = []
                else:
                    columns = texts
                continue
            for index, td in enumerate(tds):
                column = columns[index] if index < len(columns) else ""
                category = globe_category(section, column)
                if not category or not allow_exact(GLOBE_OK_EXACT)(category):
                    continue
                films = films_in(td)
                winners = [film for film in films if film["winner"]]
                if not winners:
                    continue
                won = {norm(film["title"]) for film in winners}
                for film in winners:
                    add_entry(out, "globes", year, category, "winner", film, url, "wikipedia-ceremony")
                for film in films:
                    if norm(film["title"]) in won:
                        continue
                    add_entry(out, "globes", year, category, "nominee", film, url, "wikipedia-ceremony")
    return out


def parse_busan(soup, year, page):
    out = []
    url = source_url(page)
    for heading in soup.find_all(["h2", "h3"]):
        if "award" not in norm(heading_text(heading)):
            continue
        if heading.name == "h3" and "jury" in norm(previous_h2(heading)):
            continue
        sib = section_after(heading)
        while sib is not None:
            if getattr(sib, "name", None) == "div" and sib.find("h2"):
                break
            if sib.name == "ul":
                for li in sib.find_all("li", recursive=False):
                    bold = li.find("b")
                    name = clean(bold.get_text(" ", strip=True) if bold else "")
                    folded = norm(name)
                    if "new current" in folded:
                        category = "New Currents"
                    elif "jiseok" in folded or "ji seok" in folded:
                        category = "Kim Jiseok Award"
                    else:
                        continue
                    seen = set()
                    for italic in li.find_all("i"):
                        title, wiki = film_from_italic(italic)
                        if not title or norm(title) in seen:
                            continue
                        seen.add(norm(title))
                        add_entry(out, "busan", year, category, "winner", {"title": title, "wiki": wiki}, url, "wikipedia-ceremony")
                if out:
                    return out
            sib = sib.find_next_sibling()
    return out


def parse_ifta(soup, year, page):
    out = []
    url = source_url(page)
    allow = {
        "best film", "best director", "best script",
        "best actress in a lead role", "best actor in a lead role",
        "best lead actor", "best lead actress",
    }
    for h in soup.find_all("h3"):
        label = heading_text(h)
        if norm(label) not in allow:
            continue
        if norm(previous_h2(h)) != "film":
            continue
        ul = section_after(h)
        if ul is None or ul.name != "ul":
            continue
        films = films_in(ul)
        winners = [f for f in films if f["winner"]]
        if not winners:
            continue
        win_keys = {norm(f["title"]) for f in winners}
        for film in winners:
            add_entry(out, "ifta", year, label, "winner", film, url, "wikipedia-ceremony")
        for film in films:
            if norm(film["title"]) in win_keys:
                continue
            add_entry(out, "ifta", year, label, "nominee", film, url, "wikipedia-ceremony")
    # Some editions put the film categories in a two-column table under an h3 Film.
    for heading in soup.find_all("h3"):
        if norm(heading_text(heading)) != "film":
            continue
        table = section_after(heading)
        if table is None or table.name != "table":
            continue
        headers: list[str] = []
        for tr in table.find_all("tr"):
            ths = tr.find_all("th")
            tds = tr.find_all("td")
            if ths and not tds:
                headers = [clean(th.get_text(" ", strip=True)) for th in ths]
                continue
            for index, td in enumerate(tds):
                label = headers[index] if index < len(headers) else ""
                if norm(label) not in allow:
                    continue
                films = films_in(td)
                winners = [film for film in films if film["winner"]]
                if not winners:
                    continue
                won = {norm(film["title"]) for film in winners}
                for film in winners:
                    add_entry(out, "ifta", year, label, "winner", film, url, "wikipedia-ceremony")
                for film in films:
                    if norm(film["title"]) in won:
                        continue
                    add_entry(out, "ifta", year, label, "nominee", film, url, "wikipedia-ceremony")
    return out


def parse_mar_del_plata(soup):
    out = []
    url = source_url("Mar del Plata International Film Festival")
    for table in soup.find_all("table"):
        headers = [norm(th.get_text(" ", strip=True)) for th in table.find_all("th")]
        if not headers or "year" not in headers[0]:
            continue
        if not any("film" in h for h in headers):
            continue
        caption = heading_text(table.find("caption")) if table.find("caption") else ""
        prev = table.find_previous(["h2", "h3"])
        context = caption + " " + (heading_text(prev) if prev else "")
        if "ástor" not in context.casefold() and "astor" not in context.casefold() and "golden" not in context.casefold():
            # The winners table on the hub is captioned Golden Ástor. Skip other year tables.
            if "winner" not in context.casefold():
                continue
        for tr in table.find_all("tr"):
            cells = tr.find_all("td")
            if len(cells) < 2:
                continue
            ys = years_in(cells[0].get_text(" ", strip=True))
            if not ys or ys[0] < 2022 or ys[0] > 2026:
                continue
            anchor = cells[1].find("a")
            if anchor and (anchor.get("href") or "").startswith("/wiki/"):
                title = clean(anchor.get_text(" ", strip=True))
                wiki = anchor.get("title") or title
            else:
                title = clean(cells[1].get_text(" ", strip=True))
                wiki = None
            if not title:
                continue
            add_entry(
                out, "mar-del-plata", ys[0], "Golden Ástor", "winner",
                {"title": title, "wiki": wiki}, url, "wikipedia-ceremony",
            )
    return out


def guadalajara_awards(soup, year, page):
    out = []
    url = source_url(page)
    box = soup.find("table", class_="infobox")
    text = ""
    if box:
        for tr in box.find_all("tr"):
            th, td = tr.find("th"), tr.find("td")
            if th and td and norm(th.get_text(" ", strip=True)) == "awards":
                text = td.get_text(" ", strip=True)
    pairs = []
    mezcal = re.search(r"Mezcal Award:\s*(.+?)(?:Best Ibero|Ibero-American|$)", text)
    ibero = re.search(r"Ibero-American(?: Fiction Feature)?(?: Film)?:\s*(.+)$", text)
    if mezcal:
        pairs.append(("Mezcal Award for Best Mexican Film", clean(mezcal.group(1))))
    if ibero:
        pairs.append(("Best Ibero-American Film", clean(ibero.group(1))))
    # Cross-check the awards list when it names the same prizes.
    listed = {}
    for h in soup.find_all(["h2", "h3"]):
        if "award" not in norm(heading_text(h)):
            continue
        sib = section_after(h)
        while sib is not None:
            if getattr(sib, "name", None) == "div" and sib.find(["h2"]):
                break
            if sib.name == "ul":
                for award, films, raw in prize_items(sib, None):
                    n = norm(award + " " + raw)
                    if "mezcal" in n or (norm(award) in {"best film", "best mexican film"}):
                        if films:
                            listed["mezcal"] = films[0]["title"]
                    if "ibero" in n and films:
                        listed["ibero"] = films[0]["title"]
                break
            sib = sib.find_next_sibling()
    for category, title in pairs:
        key = "mezcal" if "Mezcal" in category else "ibero"
        other = listed.get(key)
        if other and norm(other) != norm(title):
            continue
        add_entry(
            out, "guadalajara", year, category, "winner",
            {"title": title, "wiki": None}, url, "wikipedia-infobox",
        )
    return out


OSCAR_OK = {
    "best picture", "best director", "best directing",
    "best actor", "best actress",
    "best actor in a leading role", "best actress in a leading role",
    "best supporting actor", "best supporting actress",
    "best actor in a supporting role", "best actress in a supporting role",
    "best original screenplay", "best adapted screenplay",
    "best writing (original screenplay)", "best writing (adapted screenplay)",
    "best international feature film", "best animated feature", "best animated feature film",
    "best documentary feature", "best documentary feature film",
    "best documentary (feature)",
}
GLOBE_OK_EXACT = {
    "best motion picture - drama",
    "best motion picture - musical or comedy",
    "best motion picture - animated",
    "best motion picture - non-english language",
    "best motion picture - foreign language",
    "best director",
    "best screenplay",
    "best director - motion picture",
    "best screenplay - motion picture",
    "best actor in a motion picture - drama",
    "best actor in a motion picture - musical or comedy",
    "best actress in a motion picture - drama",
    "best actress in a motion picture - musical or comedy",
    "best supporting actor - motion picture",
    "best supporting actress - motion picture",
    "best supporting actor in a motion picture",
    "best supporting actress in a motion picture",
    "best supporting performance in a motion picture",
    # 83rd Globes renamed the acting awards.
    "best male actor in a motion picture - drama",
    "best female actor in a motion picture - drama",
    "best male actor in a motion picture - musical or comedy",
    "best female actor in a motion picture - musical or comedy",
    "best supporting male actor in a motion picture",
    "best supporting female actor in a motion picture",
}
BAFTA_OK = {
    "best film", "best director", "best actor", "best actress",
    "best supporting actor", "best supporting actress",
    "best original screenplay", "best adapted screenplay",
    "best film not in the english language", "best animated film",
    "best documentary", "best documentary film",
    "best actor in a leading role", "best actress in a leading role",
    "best actor in a supporting role", "best actress in a supporting role",
    "best original screenplay", "best adapted screenplay",
}
AFA_OK = {"best film", "best director", "best actor", "best actress", "best screenplay"}
HORSE_OK = {
    "best narrative feature", "best director",
    "best leading actor", "best leading actress", "best original screenplay",
}
ARIEL_OK = {
    "best picture", "best director", "best actor", "best actress", "best original screenplay",
}
PLATINO_OK = {
    "best ibero-american film", "best director", "best actor", "best actress",
}


def allow_exact(ok):
    def fn(name: str) -> bool:
        return norm(name) in ok
    return fn


def soup_of(html: str):
    from bs4 import BeautifulSoup
    return BeautifulSoup(html, "html.parser")


def load_page(title: str, expect_year: int | None, omissions: list):
    html = fetch_html(title)
    if not html:
        omissions.append({"page": title, "year": expect_year, "reason": "Wikipedia page missing"})
        return None
    soup = soup_of(html)
    if expect_year is not None:
        found = infobox_year(soup)
        if found is not None and found != expect_year:
            omissions.append({
                "page": title,
                "year": expect_year,
                "reason": f"Infobox year is {found}, not {expect_year}",
            })
            return None
    return soup


def curated(omissions: list):
    """Press and official pages already checked. No guessed years."""
    out = []
    fenavid = "https://eldeber.com.bo/cultura-y-entretenimiento/fenavid-2026-cerro-broche-oro-siete-dias-puro-cine-emocion-reconocimientos-cineastas_1791759243"
    fenavid_rows = [
        ("Best Fiction Feature", "La hija cóndor"),
        ("SIGNIS Award for Fiction Feature", "La hija cóndor"),
        ("Best Documentary Feature", "Música de abajo"),
        ("Best Bolivian Documentary", "El lugar de la ausencia"),
        ("Audience Award", "El balcón de arriba"),
        ("SIGNIS Award for Documentary Feature", "Comparsa"),
    ]
    for category, title in fenavid_rows:
        add_entry(out, "fenavid", 2026, category, "winner", {"title": title, "wiki": None}, fenavid, "press:eldeber")
    omissions.append({
        "page": "FENAVID",
        "year": "2022-2025",
        "reason": "Feature winners for 2022–2025 were not on the Wikipedia article and were not verified from press in this build.",
    })

    galway = "https://www.galwayfilmfleadh.com/about/archive/previous-award-winners/"
    for year, title in ((2022, "Lakelands"), (2023, "Apocalypse Clown"), (2024, "Kneecap"), (2025, "Christy")):
        add_entry(out, "galway", year, "Best Irish Feature", "winner", {"title": title, "wiki": None}, galway, "official-archive")
    add_entry(
        out, "galway", 2024, "Audience Award", "winner",
        {"title": "Kneecap", "wiki": "Kneecap (film)"},
        "https://www.galwayfilmfleadh.com/",
        "official-post-2024",
    )
    omissions.append({
        "page": "Galway Film Fleadh",
        "year": "2022-2023,2025-2026",
        "reason": "The official archive lists Best Irish Feature through 2025 and does not list one Audience Award for feature films except the 2024 post, which says Kneecap also won the Audience Award. 2026 Best Irish Feature is not on that list.",
    })

    dublin = source_url("Dublin International Film Festival")
    add_entry(out, "dublin", 2023, "Dublin Film Critics' Circle Best Irish Film", "winner", {"title": "My Sailor, My Love", "wiki": "My Sailor, My Love"}, dublin, "wikipedia-festival")
    add_entry(out, "dublin", 2025, "Audience Award", "winner", {"title": "A Want In Her", "wiki": None}, dublin, "wikipedia-festival")
    add_entry(out, "dublin", 2025, "Dublin Film Critics' Circle Best Irish Film", "winner", {"title": "Beat the Lotto", "wiki": None}, dublin, "wikipedia-festival")
    omissions.append({
        "page": "Dublin International Film Festival",
        "year": "2022,2024,2026",
        "reason": "The English Wikipedia festival page does not list the Audience Award or the Dublin Film Critics' Circle Best Irish Film for 2022 or 2024, and it has no 2026 section.",
    })

    morelia = [
        (2024, "Best Mexican Feature", "Sujo", "Sujo", "https://moreliafilmfest.com/el-22o-ficm-premio-lo-mejor-de-su-seleccion-oficial-e-impulso-morelia-10"),
        (2024, "Best Mexican Documentary", "Morí (Li cham)", None, "https://moreliafilmfest.com/el-22o-ficm-premio-lo-mejor-de-su-seleccion-oficial-e-impulso-morelia-10"),
        (2025, "Best Mexican Feature", "La reserva", None, "https://moreliafilmfest.com/el-23er-ficm-premio-lo-mejor-de-su-seleccion-oficial-e-impulso-morelia-11"),
        (2025, "Best Mexican Documentary", "Llamarse Olimpia", "Llamarse Olimpia", "https://moreliafilmfest.com/ganadores-ficm"),
        (2026, "Best Mexican Feature", "6 meses en el edificio rosa con azul", None, "https://moreliafilmfest.com/el-24deg-ficm-premio-lo-mejor-de-su-seleccion-oficial-e-impulso-morelia-12"),
    ]
    for year, category, title, wiki, url in morelia:
        add_entry(out, "morelia", year, category, "winner", {"title": title, "wiki": wiki}, url, "official-site")
    omissions.append({
        "page": "Morelia",
        "year": "2022-2023",
        "reason": "The English Wikipedia winners table stops at 2021, and the official winners page blocks used in research were not year-labeled for 2022 and 2023.",
    })
    omissions.append({
        "page": "Morelia",
        "year": 2026,
        "reason": "The 24th FICM official prize note names the Mexican feature and does not name the documentary winner in the fetched text.",
    })
    omissions.append({
        "page": "Ariel Awards",
        "year": 2022,
        "reason": "The 63rd and 64th Ariel Awards pages were not on English Wikipedia.",
    })
    omissions.append({
        "page": "FICG Guadalajara",
        "year": 2022,
        "reason": "The 37th Guadalajara page was not on English Wikipedia.",
    })
    omissions.append({
        "page": "Mar del Plata",
        "year": 2026,
        "reason": "The Golden Ástor winners table on English Wikipedia had no 2026 row.",
    })
    return out


def resolve(entries: list[dict]):
    titles = sorted({e["wikiTitle"] for e in entries if e.get("wikiTitle")})
    page_q = {}
    for i in range(0, len(titles), 40):
        chunk = titles[i : i + 40]
        data = get_json("https://en.wikipedia.org/w/api.php?" + urllib.parse.urlencode({
            "action": "query",
            "prop": "pageprops",
            "ppprop": "wikibase_item",
            "redirects": "1",
            "format": "json",
            "titles": "|".join(chunk),
        }))
        for page in data.get("query", {}).get("pages", {}).values():
            q = (page.get("pageprops") or {}).get("wikibase_item")
            if q:
                page_q[page["title"]] = q
        time.sleep(0.2)
    qids = sorted(set(page_q.values()))
    entities = {}
    for i in range(0, len(qids), 40):
        data = get_json("https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode({
            "action": "wbgetentities",
            "ids": "|".join(qids[i : i + 40]),
            "props": "claims|labels|aliases",
            "languages": "en|es|fr|de|ja|ko|zh|pt|it",
            "format": "json",
        }))
        entities.update(data.get("entities", {}))
        time.sleep(0.2)

    def imdb_of(ent):
        for claim in ent.get("claims", {}).get("P345", []):
            val = claim.get("mainsnak", {}).get("datavalue", {}).get("value")
            if isinstance(val, str) and val.startswith("tt"):
                return val
        return None

    def year_of(ent):
        for claim in ent.get("claims", {}).get("P577", []):
            val = claim.get("mainsnak", {}).get("datavalue", {}).get("value") or {}
            if isinstance(val, dict) and val.get("time"):
                m = re.search(r"(\d{4})", val["time"])
                if m:
                    return int(m.group(1))
        return None

    def alts(ent, primary):
        vals = []
        for lab in (ent.get("labels") or {}).values():
            if lab.get("value"):
                vals.append(lab["value"])
        for arr in (ent.get("aliases") or {}).values():
            for alias in arr:
                if alias.get("value"):
                    vals.append(alias["value"])
        out = []
        seen = {primary.casefold()}
        for val in vals:
            if val.casefold() in seen:
                continue
            seen.add(val.casefold())
            out.append(val)
            if len(out) >= 12:
                break
        return out

    films = {}
    for entry in entries:
        wiki = entry.get("wikiTitle")
        q = page_q.get(wiki) if wiki else None
        ent = entities.get(q) if q else None
        if q and ent:
            fid = q
            title = ((ent.get("labels") or {}).get("en") or {}).get("value") or entry["filmTitle"]
            film = films.get(fid) or {
                "id": q,
                "wikidataId": q,
                "imdbId": imdb_of(ent),
                "title": title,
                "year": year_of(ent),
                "altTitles": alts(ent, title),
            }
            if entry["filmTitle"] not in film["altTitles"] and entry["filmTitle"] != film["title"]:
                film["altTitles"] = (film["altTitles"] + [entry["filmTitle"]])[:12]
            films[fid] = film
        else:
            fid = "title:" + re.sub(r"[^a-z0-9]+", "-", norm(entry["filmTitle"])).strip("-")
            films.setdefault(fid, {
                "id": fid,
                "wikidataId": None,
                "imdbId": None,
                "title": entry["filmTitle"],
                "year": None,
                "altTitles": [],
            })
        entry["filmId"] = fid
    return list(films.values())


def main():
    omissions = []
    entries = []

    ceremony_jobs = []
    for n, year in enumerate(range(2022, 2027)):
        ceremony_jobs.append(("oscars", f"{94+n}th Academy Awards", year, allow_exact(OSCAR_OK)))
        ceremony_jobs.append(("globes", f"{ordinal(79 + n)} Golden Globe Awards", year, allow_exact(GLOBE_OK_EXACT)))
        ceremony_jobs.append(("bafta", f"{75+n}th British Academy Film Awards", year, allow_exact(BAFTA_OK)))
        ceremony_jobs.append(("afa", f"{15+n}th Asian Film Awards", year, allow_exact(AFA_OK)))
        ceremony_jobs.append(("horse", f"{ordinal(59 + n)} Golden Horse Awards", year, allow_exact(HORSE_OK)))
        ceremony_jobs.append(("ariel", f"{64+n}th Ariel Awards", year, allow_exact(ARIEL_OK)))
        ceremony_jobs.append(("platino", f"{9+n}th Platino Awards", year, allow_exact(PLATINO_OK)))

    for body, page, year, allow in ceremony_jobs:
        print("ceremony", page)
        soup = load_page(page, year, omissions)
        if soup:
            rows = ceremony_table(soup, body, year, page, allow)
            if body == "globes" and sum(1 for row in rows if row["result"] == "winner") < 3:
                rows = parse_globe_legacy(soup, year, page)
            entries.extend(rows)

    for year in range(2022, 2027):
        page = f"{year} Cannes Film Festival"
        print("festival", page)
        soup = load_page(page, year, omissions)
        if not soup:
            continue
        entries.extend(parse_festival_prizes(
            soup, "cannes", year, page, CANNES_NAMES, CANNES_BAN,
            "Official awards", ["In Competition", "Caméra d'Or"],
        ))
        entries.extend(parse_lineup(soup, "cannes", year, page, "Official Selection", "In Competition", "In Competition"))

    venice_names = [
        "Golden Lion", "Grand Jury Prize", "Silver Lion",
        "Volpi Cup for Best Actress", "Volpi Cup for Best Actor",
        "Best Screenplay", "Silver Lion for Best Director",
    ]
    venice_ban = ["honorary", "lifetime", "special jury", "mastroianni", "short"]
    for n, year in enumerate(range(2022, 2027)):
        page = f"{79+n}th Venice International Film Festival" if False else f"{79+n}{'st' if (79+n)%10==1 else 'nd' if (79+n)%10==2 else 'rd' if (79+n)%10==3 else 'th'} Venice International Film Festival"
        # 79th, 80th, 81st, 82nd, 83rd
        ord_n = 79 + n
        suffix = {1: "st", 2: "nd", 3: "rd"}.get(ord_n % 10, "th")
        if ord_n % 100 in (11, 12, 13):
            suffix = "th"
        page = f"{ord_n}{suffix} Venice International Film Festival"
        print("festival", page)
        soup = load_page(page, year, omissions)
        if not soup:
            continue
        entries.extend(parse_festival_prizes(
            soup, "venice", year, page, venice_names, venice_ban,
            "Official awards", ["In Competition", "Main Competition"],
        ))
        # Venice award headings vary; also scan every ul under Official awards.
        entries.extend(parse_lineup(soup, "venice", year, page, "Official Selection", "In Competition", "In Competition"))
        entries.extend(parse_lineup(soup, "venice", year, page, "Official selection", "Main competition", "In Competition"))

    for year in range(2022, 2027):
        page = f"{year} Sundance Film Festival"
        print("festival", page)
        soup = load_page(page, year, omissions)
        if soup:
            entries.extend(parse_sundance(soup, year, page))

    for n, year in enumerate(range(2022, 2027)):
        ord_n = 72 + n
        suffix = {1: "st", 2: "nd", 3: "rd"}.get(ord_n % 10, "th")
        page = f"{ord_n}{suffix} Berlin International Film Festival"
        print("festival", page)
        soup = load_page(page, year, omissions)
        if not soup:
            continue
        berlin_names = [
            "Golden Bear", "Silver Bear Grand Jury Prize", "Silver Bear Jury Prize",
            "Silver Bear for Best Director", "Silver Bear for Best Leading Performance",
            "Silver Bear for Best Supporting Performance", "Silver Bear for Best Screenplay",
        ]
        entries.extend(parse_festival_prizes(
            soup, "berlin", year, page, berlin_names,
            ["honorary", "short", "documentary", "first feature", "artistic"],
            "Official Awards", ["Main Competition"],
        ))
        entries.extend(parse_lineup(soup, "berlin", year, page, "Official Sections", "Main Competition", "Main Competition"))

    for n, year in enumerate(range(2022, 2027)):
        page = f"{ordinal(27 + n)} Busan International Film Festival"
        print("festival", page)
        soup = load_page(page, year, omissions)
        if not soup:
            continue
        rows = parse_busan(soup, year, page)
        if not rows:
            rows = parse_festival_prizes(
                soup, "busan", year, page,
                ["New Currents", "New Currents Award", "Kim Jiseok", "Kim Jiseok Award"],
                ["achievement", "korean cinema", "short"],
                "Awards", ["Awards", "Official awards"],
            )
        entries.extend(rows)

    for n, year in enumerate(range(2022, 2027)):
        page = f"{35+n}th Tokyo International Film Festival"
        print("festival", page)
        soup = load_page(page, year, omissions)
        if not soup:
            continue
        entries.extend(parse_festival_prizes(
            soup, "tokyo", year, page,
            ["Tokyo Grand Prix", "Grand Prix", "The Governor of Tokyo Award", "Best Director", "Best Actor", "Best Actress"],
            ["audience", "short", "special"],
            "Awards", ["Awards", "Official awards", "Competition"],
        ))

    for n, year in enumerate(range(2023, 2027)):
        page = f"{38+n-1}th Guadalajara International Film Festival"
        # 38th=2023 ... 41st=2026
        ord_n = 37 + (year - 2022)
        suffix = {1: "st", 2: "nd", 3: "rd"}.get(ord_n % 10, "th")
        page = f"{ord_n}{suffix} Guadalajara International Film Festival"
        print("festival", page)
        soup = load_page(page, year, omissions)
        if soup:
            entries.extend(guadalajara_awards(soup, year, page))

    for n in range(18, 24):
        page = f"{ordinal(n)} Irish Film & Television Awards"
        print("ifta", page)
        html = fetch_html(page)
        if not html:
            omissions.append({"page": page, "year": None, "reason": "Wikipedia page missing"})
            continue
        soup = soup_of(html)
        year = infobox_year(soup)
        if year is None or year < 2022 or year > 2026:
            omissions.append({"page": page, "year": year, "reason": "Infobox year outside 2022–2026 or missing"})
            continue
        entries.extend(parse_ifta(soup, year, page))

    print("mar del plata")
    html = fetch_html("Mar del Plata International Film Festival")
    if html:
        entries.extend(parse_mar_del_plata(soup_of(html)))

    entries.extend(curated(omissions))

    # Drop exact duplicates.
    dedup = []
    seen = set()
    for entry in entries:
        key = (
            entry["bodyId"], entry["year"], norm(entry["category"]),
            entry["result"], norm(entry["filmTitle"]),
        )
        if key in seen:
            continue
        seen.add(key)
        dedup.append(entry)
    entries = dedup
    print("entries", len(entries), "resolving")
    films = resolve(entries)
    for entry in entries:
        entry["id"] = ":".join([
            entry["bodyId"], str(entry["year"]),
            re.sub(r"[^a-z0-9]+", "-", norm(entry["category"])).strip("-"),
            entry["result"], entry["filmId"],
        ])
        entry.pop("wikiTitle", None)
        entry.pop("filmTitle", None)

    winners = sum(1 for e in entries if e["result"] == "winner")
    doc = {
        "version": 1,
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "notes": [
            "Ceremony winners are the bold film on the English Wikipedia winners table or the film in the official awards list.",
            "A winner is not also stored as a nominee in the same category.",
            "Competition rows are lineup selections, not prizes.",
            "Omissions are years or prizes that could not be verified. They are not filled with guesses.",
            "Film ids are Wikidata QIDs when the Wikipedia article has one.",
        ],
        "bodies": BODIES,
        "films": films,
        "entries": entries,
        "omissions": omissions,
        "coverage": {
            "films": len(films),
            "entries": len(entries),
            "winners": winners,
            "nominees": sum(1 for e in entries if e["result"] == "nominee"),
            "competition": sum(1 for e in entries if e["result"] == "competition"),
            "withImdb": sum(1 for f in films if f.get("imdbId")),
            "withQid": sum(1 for f in films if f.get("wikidataId")),
        },
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(doc, ensure_ascii=False))
    print(json.dumps(doc["coverage"], indent=2))
    print("omissions", len(omissions))
    print("wrote", OUT, OUT.stat().st_size)


if __name__ == "__main__":
    main()
