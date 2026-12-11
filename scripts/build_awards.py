#!/usr/bin/env python3
"""Build versioned awards JSON from Wikipedia ceremony pages and named press sources.

Coverage is the 2011–2026 ceremonies for every body in BODIES. A winner is recorded
only when the page marks it (bold on the English Wikipedia ceremony table, a
"Winner" label, or the official awards list). Nominees are the other films in that
category. Competition rows are the main lineup (Cannes Competition and Un Certain
Regard, Venice Competition, Berlinale Competition, Sundance's four competitions,
Busan New Currents). Years that are missing or disagree with the infobox are
omitted and listed. Nothing is filled in from memory.
"""

from __future__ import annotations

import json
import re
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "awards" / "awards.json"
MATCHES = ROOT / "data" / "catalog" / "matches.json"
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
    for _ in range(6):
        req = urllib.request.Request(url, headers={**UA, "Accept-Encoding": "identity"})
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.loads(r.read().decode())
        except urllib.error.HTTPError as e:
            last = e
            if e.code == 404:
                raise
            time.sleep(delay)
            delay = min(delay * 2, 30)
        except Exception as e:
            last = e
            time.sleep(delay)
    raise last


def fetch_html(title: str, lang: str = "en") -> str | None:
    CACHE.mkdir(parents=True, exist_ok=True)
    safe = title.replace("/", "_")
    path = CACHE / (f"{safe}.html" if lang == "en" else f"{lang}_{safe}.html")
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
        data = get_json(f"https://{lang}.wikipedia.org/w/api.php?" + q)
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
    text = text.replace("\xa0", " ").replace("\u2019", "'").replace("\u2018", "'")
    text = text.replace("\u201c", '"').replace("\u201d", '"')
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


def add_entry(bag, body, year, category, result, film, source, verification, edition=None, wiki_lang="en"):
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
        "wikiLang": film.get("lang") or wiki_lang,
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


def ceremony_table(soup, body, year, page, allow, edition=None, wiki_lang="en"):
    out = []
    url = source_url(page) if wiki_lang == "en" else (
        f"https://{wiki_lang}.wikipedia.org/wiki/" + urllib.parse.quote(page.replace(" ", "_"))
    )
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
            add_entry(out, body, year, header, "winner", film, url, "wikipedia-ceremony", edition, wiki_lang)
        for film in films:
            if norm(film["title"]) in win_keys:
                continue
            add_entry(out, body, year, header, "nominee", film, url, "wikipedia-ceremony", edition, wiki_lang)
    return out


def own_anchors(li):
    anchors = []
    for anchor in li.find_all("a"):
        if anchor.find_parent("li") is not li:
            continue
        if anchor.find("img"):
            continue
        href = anchor.get("href") or ""
        if "/wiki/File:" in href or "/wiki/Archivo:" in href:
            continue
        anchors.append(anchor)
    return anchors


def title_from_anchor(anchor) -> tuple[str, str | None]:
    wiki = anchor.get("title") or ""
    wiki = re.sub(r"\s*\(aún no redactado\)", "", wiki, flags=re.I).strip()
    visible = clean(anchor.get_text(" ", strip=True))
    base = re.sub(r"\s*\([^)]*\)\s*$", "", wiki).strip()
    if visible and base and visible.casefold() == base.casefold():
        return visible, anchor.get("title") or visible
    if base and (not visible or len(visible) < len(base) * 0.8):
        return base, wiki or base
    return visible or base, wiki or visible or None


# Directing, acting, and writing prizes bold the person. The film is the last link on that line.
LAST_LINK_PRIZES = {
    "best director", "best actor", "best actress",
    "best leading actor", "best leading actress",
    "mejor direccion", "mejor actor", "mejor actriz",
    "best screenwriter", "best screenplay", "best original screenplay",
    "mejor guion original",
}


def films_from_column_cell(td, category: str) -> list[dict]:
    if fold_name(category) not in LAST_LINK_PRIZES:
        films = films_in(td)
        if any(film["winner"] for film in films):
            return films
    ul = td.find("ul")
    if ul is None:
        return films_in(td)
    found = []
    seen = set()
    person_prize = fold_name(category) in LAST_LINK_PRIZES
    for li in ul.find_all("li"):
        marked = li.find("b") is not None or li.find("strong") is not None
        anchors = own_anchors(li)
        if not anchors:
            continue
        anchor = anchors[-1] if person_prize and len(anchors) >= 2 else anchors[0]
        title, wiki = title_from_anchor(anchor)
        title = clean_title(title)
        if not title or norm(title) in seen:
            continue
        seen.add(norm(title))
        found.append({"title": title, "wiki": wiki, "winner": marked})
    return found


def column_header(cell) -> str | None:
    """A category label, including 'Mejor película Presentado por: …'."""
    if cell.find("i"):
        return None
    name = clean(cell.get_text(" ", strip=True))
    name = re.split(r"presentado por|presented by", name, maxsplit=1, flags=re.I)[0]
    name = clean(name).strip(" .:")
    if not name or len(name) > 70:
        return None
    return name


def parse_column_table(soup, body, year, page, allow, wiki_lang="en"):
    """Wikitable whose header row is the category and whose cells list the films.

    Headers are th cells on the 6th Asian Film Awards and the 2nd Platino Awards,
    and plain td cells on the 15th Asian Film Awards. Ariel Spanish pages append
    the presenter's name to the header.
    """
    out = []
    url = source_url(page) if wiki_lang == "en" else (
        f"https://{wiki_lang}.wikipedia.org/wiki/" + urllib.parse.quote(page.replace(" ", "_"))
    )
    for table in soup.find_all("table", class_="wikitable"):
        headers: list[str | None] = []
        got = False
        table_rows = []
        for tr in table.find_all("tr"):
            ths = tr.find_all("th")
            tds = tr.find_all("td")
            if ths and not tds:
                headers = []
                for th in ths:
                    name = column_header(th) or ""
                    headers.append(name if name and allow(name) else None)
                continue
            if tds and all(column_header(td) for td in tds):
                headers = []
                for td in tds:
                    name = column_header(td) or ""
                    headers.append(name if name and allow(name) else None)
                continue
            if not headers or not tds:
                continue
            for index, td in enumerate(tds):
                if index >= len(headers) or not headers[index]:
                    continue
                films = films_from_column_cell(td, headers[index])
                winners = [film for film in films if film["winner"]]
                if not winners:
                    continue
                got = True
                won = {norm(film["title"]) for film in winners}
                category = headers[index]
                for film in winners:
                    table_rows.append((category, "winner", film))
                for film in films:
                    if norm(film["title"]) in won:
                        continue
                    table_rows.append((category, "nominee", film))
        if got:
            for category, result, film in table_rows:
                add_entry(out, body, year, category, result, film, url, "wikipedia-ceremony", None, wiki_lang)
            return out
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
    for name in names:
        target = norm(name)
        if n == target or n.startswith(target):
            return True
        # "Volpi Cup for Best Actress" and "Award for Best Director" name the prize in the tail.
        if target.startswith("best ") and target in n:
            return True
    return False


def heading_matches(label: str, prefixes: list[str]) -> bool:
    folded = norm(label)
    for prefix in prefixes:
        target = norm(prefix)
        if folded == target or folded.startswith(target + " ") or folded.startswith(target + "("):
            return True
    return False


def clean_title(title: str) -> str:
    title = clean(title)
    title = title.replace("†", "").replace("‡", "")
    title = re.sub(r"\s*\((?:CdO|QP)\)", "", title)
    return title.strip(" -–—")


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


def film_from_cell(cell) -> tuple[str, str | None] | None:
    """English title in a lineup cell. Original-title italics in the same cell are not a second film."""
    linked = []
    plain = []
    for italic in cell.find_all("i"):
        title, wiki = film_from_italic(italic)
        title = clean_title(title)
        if not title:
            continue
        if wiki:
            linked.append((title, wiki))
        else:
            plain.append((title, None))
    if linked:
        return linked[0]
    if plain:
        return plain[0]
    anchor = cell.find("a")
    if anchor and (anchor.get("href") or "").startswith("/wiki/") and "new" not in (anchor.get("class") or []):
        title = clean_title(anchor.get_text(" ", strip=True))
        if title:
            return title, anchor.get("title") or title
    title = clean_title(cell.get_text(" ", strip=True))
    if title:
        return title, None
    return None


def parse_lineup(soup, body, year, page, parent_names, child_prefixes, category):
    if isinstance(parent_names, str):
        parent_names = [parent_names]
    if isinstance(child_prefixes, str):
        child_prefixes = [child_prefixes]
    parents = {norm(name) for name in parent_names}
    out = []
    url = source_url(page)
    seen = set()
    for h in soup.find_all(["h2", "h3"]):
        label = heading_text(h)
        if not heading_matches(label, child_prefixes):
            continue
        if h.name == "h3":
            parent = previous_h2(h)
            if norm(parent) not in parents:
                continue
            if "jur" in parent.casefold() or "award" in parent.casefold():
                continue
        elif "jur" in label.casefold() or "award" in label.casefold():
            continue
        sib = section_after(h)
        table = None
        film_list = None
        while sib is not None:
            if getattr(sib, "name", None) == "div" and sib.find(["h2", "h3"]):
                break
            if sib.name in ("h2", "h3"):
                break
            if sib.name == "table" and table is None:
                table = sib
                break
            if sib.name == "ul" and film_list is None and sib.find("i"):
                film_list = sib
            sib = sib.find_next_sibling()
        rows = []
        if table is not None:
            for tr in table.find_all("tr"):
                cells = tr.find_all("td")
                if cells:
                    rows.append(cells[0])
        elif film_list is not None:
            rows = film_list.find_all("li", recursive=False)
        for cell in rows:
            picked = film_from_cell(cell)
            if picked is None or not picked[0]:
                continue
            title, wiki = picked
            if norm(title) in {"english title", "title", "original title", "film"}:
                continue
            if norm(title) in seen:
                continue
            seen.add(norm(title))
            add_entry(
                out, body, year, category, "competition",
                {"title": title, "wiki": wiki}, url, "wikipedia-lineup",
            )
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


def sundance_slot(label: str) -> str | None:
    """Map a Sundance award line to one of the 12 jury, audience, and directing slots."""
    folded = norm(label)
    if any(word in folded for word in (
        "short", "next", "screenwrit", "editing", "cinematograph", "special jury",
        "waldo", "producer", "sustainab", "ensemble", "acting award", "performance",
        "unique vision", "nhk", "global filmmaking", "breakthrough",
    )):
        return None
    world = "world" in folded
    if "doc" in folded:
        program = "World Cinema Documentary" if world else "U.S. Documentary"
    elif "dram" in folded:
        program = "World Cinema Dramatic" if world else "U.S. Dramatic"
    else:
        return None
    if "direct" in folded:
        kind = "Directing Award"
    elif "audience" in folded:
        kind = "Audience Award"
    elif "jury" in folded:
        kind = "Grand Jury Prize"
    else:
        return None
    return f"{kind} — {program}"


def film_from_prize_li(li) -> tuple[str, str | None] | None:
    found = []
    for italic in li.find_all("i"):
        owner = italic.find_parent("li")
        if owner is not None and owner is not li:
            continue
        title, wiki = film_from_italic(italic)
        title = clean_title(title)
        if title:
            found.append((title, wiki))
    linked = [item for item in found if item[1]]
    if linked:
        return linked[0]
    if found:
        return found[0]
    raw = heading_text(li)
    parts = re.split(r"\s+[–—-]\s+", raw, maxsplit=1)
    if len(parts) < 2:
        return None
    title = re.split(r"\s+by\s+", parts[1], maxsplit=1)[0]
    title = re.sub(r"\s*\(retitled[^)]*\)", "", title)
    title = clean_title(title)
    if not title:
        return None
    return title, None


def add_sundance_winner(out, year, url, li):
    raw = heading_text(li)
    label = re.split(r"\s+[–—-]\s+", raw, maxsplit=1)[0]
    slot = sundance_slot(label)
    if not slot:
        return
    picked = film_from_prize_li(li)
    if not picked:
        return
    title, wiki = picked
    add_entry(out, "sundance", year, slot, "winner", {"title": title, "wiki": wiki}, url, "wikipedia-ceremony")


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
            prefix = norm(re.split(r"[:–—-]", raw, maxsplit=1)[0])
            prefix = prefix.replace(" competition", "").replace(" directing award", "").strip()
            program = SUNDANCE_PROGRAMS.get(prefix)
            if program:
                picked = film_from_prize_li(li)
                if not picked:
                    continue
                title, wiki = picked
                add_entry(
                    out, "sundance", year, f"{kind} — {program}", "winner",
                    {"title": title, "wiki": wiki}, url, "wikipedia-ceremony",
                )
                continue
            # "Directing, Screenwriting and Editing" still starts with "directing".
            # Only keep the line when the slot classifier agrees with this heading.
            slot = sundance_slot(raw.split("–")[0].split("—")[0])
            if not slot or not slot.startswith(kind):
                continue
            picked = film_from_prize_li(li)
            if not picked:
                continue
            title, wiki = picked
            add_entry(out, "sundance", year, slot, "winner", {"title": title, "wiki": wiki}, url, "wikipedia-ceremony")

    # Older pages put every prize in one list directly under Awards.
    if sum(1 for row in out if row["result"] == "winner") < 8:
        for h in soup.find_all("h2"):
            if norm(heading_text(h)) != "awards":
                continue
            sib = section_after(h)
            while sib is not None:
                if sib.name == "h2" or (getattr(sib, "name", None) == "div" and sib.find("h2")):
                    break
                if sib.name == "h3":
                    break
                if sib.name == "ul":
                    for li in sib.find_all("li", recursive=False):
                        add_sundance_winner(out, year, url, li)
                if sib.name == "p":
                    # 2019 names each winner in a sentence instead of a prize list.
                    text = heading_text(sib)
                    match = re.search(r"winner of the (.+?) was", text, flags=re.I)
                    if match:
                        slot = sundance_slot(match.group(1))
                        picked = film_from_cell(sib) if slot else None
                        if slot and picked:
                            title, wiki = picked
                            add_entry(
                                out, "sundance", year, slot, "winner",
                                {"title": title, "wiki": wiki}, url, "wikipedia-ceremony",
                            )
                sib = sib.find_next_sibling()
    return out


def parse_sundance_lineup(soup, year, page):
    programs = [
        ("U.S. Dramatic", ["U.S. Dramatic", "US Dramatic"]),
        ("U.S. Documentary", ["U.S. Documentary", "US Documentary"]),
        ("World Cinema Dramatic", ["World Cinema Dramatic", "World Dramatic"]),
        ("World Cinema Documentary", ["World Cinema Documentary", "World Documentary"]),
    ]
    out = []
    for category, prefixes in programs:
        out.extend(parse_lineup(
            soup, "sundance", year, page,
            ["Films", "Official Selection", "Program", "Programme", "Feature competition"],
            prefixes, category,
        ))
    return out


def globe_category(section: str, column: str) -> str | None:
    s = norm(section)
    c = norm(column)
    if "television" in s or "series" in s or s.startswith("best series"):
        return None
    if "television" in c or "series" in c:
        return None
    blob = f"{s} {c}"
    if "supporting" in blob:
        if "actress" in blob:
            return "Best Supporting Actress in a Motion Picture"
        if "actor" in blob:
            return "Best Supporting Actor in a Motion Picture"
    if s == "best motion picture" and c == "drama":
        return "Best Motion Picture – Drama"
    if s == "best motion picture" and "musical" in c:
        return "Best Motion Picture – Musical or Comedy"
    if s == "best motion picture" and "animat" in c:
        return "Best Motion Picture – Animated"
    if "non-english" in s or "foreign" in s or "non-english" in c or "foreign language" in c:
        return "Best Motion Picture – Non-English Language"
    if "animat" in s or "animat" in c:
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
                        owner = italic.find_parent("li")
                        if owner is not None and "special mention" in norm(heading_text(owner))[:48]:
                            continue
                        title, wiki = film_from_italic(italic)
                        if not title or norm(title) in seen:
                            continue
                        seen.add(norm(title))
                        add_entry(out, "busan", year, category, "winner", {"title": title, "wiki": wiki}, url, "wikipedia-ceremony")
            sib = sib.find_next_sibling()
    return out


def parse_busan_table(soup, year, page):
    """Later editions put New Currents and Kim Jiseok in a Winner / Work table."""
    out = []
    url = source_url(page)
    for table in soup.find_all("table"):
        headers = [norm(th.get_text(" ", strip=True)) for th in table.find_all("th")]
        if not headers or "winner" not in headers[0]:
            continue
        category = None
        for tr in table.find_all("tr"):
            cells = tr.find_all(["th", "td"])
            texts = [clean(cell.get_text(" ", strip=True)) for cell in cells]
            if len(cells) <= 1:
                folded = norm(texts[0] if texts else "")
                if "new current" in folded:
                    category = "New Currents"
                elif "jiseok" in folded or "ji seok" in folded:
                    category = "Kim Jiseok Award"
                else:
                    category = None
                continue
            if not category:
                continue
            picked = film_from_cell(cells[0])
            if not picked or not picked[0]:
                continue
            title, wiki = picked
            if norm(title) in {"winner", "winners", "work", "work director"}:
                continue
            add_entry(
                out, "busan", year, category, "winner",
                {"title": title, "wiki": wiki}, url, "wikipedia-ceremony",
            )
        if out:
            return out
    return out


def parse_ifta(soup, year, page):
    out = []
    url = source_url(page)
    allow = {
        "best film", "best director", "best script",
        "best actress in a lead role", "best actor in a lead role",
        "best lead actor", "best lead actress",
    }
    canon = {
        "best film": "Best Film",
        "best director": "Best Director",
        "best script": "Best Script",
        "best actress in a lead role": "Best Actress in a Lead Role",
        "best actor in a lead role": "Best Actor in a Lead Role",
        "best lead actor": "Best Lead Actor",
        "best lead actress": "Best Lead Actress",
    }
    for h in soup.find_all("h3"):
        label = heading_text(h)
        key = norm(re.sub(r"\(20\d\d\)", "", label))
        key = {
            "director": "best director",
            "script": "best script",
            "scriptwriter": "best script",
            "feature film": "best film",
            "actress in a leading role": "best actress in a lead role",
            "actor in a leading role": "best actor in a lead role",
            "actress in a lead role": "best actress in a lead role",
            "actor in a lead role": "best actor in a lead role",
        }.get(key, key)
        if key not in allow:
            continue
        if norm(previous_h2(h)) != "film":
            continue
        label = canon.get(key, label)
        sib = section_after(h)
        ul = None
        winner_p = None
        while sib is not None:
            if sib.name in ("h2", "h3") or (getattr(sib, "name", None) == "div" and sib.find(["h2", "h3"])):
                break
            if sib.name == "ul" and ul is None:
                ul = sib
                break
            if sib.name == "p" and winner_p is None and heading_text(sib):
                note = heading_text(sib)
                if "released" not in note.casefold() and not note.endswith(".") and len(note) <= 80:
                    winner_p = sib
            sib = sib.find_next_sibling()
        winner_title = None
        if winner_p is not None:
            raw = clean(heading_text(winner_p))
            parts = re.split(r"\s*[–—-]\s*", raw, maxsplit=1)
            title = parts[-1] if key != "best film" and len(parts) > 1 else parts[0]
            title = clean_title(title)
            if title:
                winner_title = norm(title)
                add_entry(
                    out, "ifta", year, label, "winner",
                    {"title": title, "wiki": None}, url, "wikipedia-ceremony",
                )
        if ul is None:
            continue
        films = films_in(ul)
        winners = [f for f in films if f["winner"]]
        if winner_title is None and not winners:
            continue
        win_keys = {norm(f["title"]) for f in winners}
        if winner_title:
            win_keys.add(winner_title)
        if winner_title is None:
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
                key = norm(re.sub(r"\(20\d\d\)", "", label))
                if key not in allow:
                    continue
                label = canon.get(key, label)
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
            if not ys or ys[0] < 2011 or ys[0] > 2026:
                continue
            anchor = cells[1].find("a")
            if anchor and (anchor.get("href") or "").startswith("/wiki/") and "new" not in (anchor.get("class") or []):
                title = clean_title(anchor.get_text(" ", strip=True))
                wiki = anchor.get("title") or title
            else:
                title = clean_title(cells[1].get_text(" ", strip=True))
                wiki = None
            if not title or "no award" in norm(title):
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


def parse_category_lists(soup, body, year, page, allow):
    """H3-per-category nominee lists. The winner line is bold or labeled Winner."""
    out = []
    url = source_url(page)
    for h in soup.find_all("h3"):
        label = heading_text(h)
        if not allow(label):
            continue
        parent = norm(previous_h2(h))
        if parent and not any(word in parent for word in ("winner", "nominee", "award")):
            continue
        ul = section_after(h)
        if ul is None or ul.name != "ul":
            continue
        for li in ul.find_all("li", recursive=False):
            raw = heading_text(li)
            marked = norm(raw).startswith("winner") or "(winner)" in norm(raw)
            for italic in li.find_all("i"):
                owner = italic.find_parent("li")
                title, wiki = film_from_italic(italic)
                title = clean_title(title)
                if not title:
                    continue
                winner = bold_italic(italic) or (marked and owner is li)
                add_entry(
                    out, body, year, label, "winner" if winner else "nominee",
                    {"title": title, "wiki": wiki}, url, "wikipedia-ceremony",
                )
    return out


def parse_ifta_blocks(soup, year, page):
    """Editions that put each film category in a paragraph followed by a list."""
    labels = {
        "best film": "Best Film",
        "director in film": "Best Director",
        "best director": "Best Director",
        "best director - film": "Best Director",
        "script film": "Best Script",
        "best script": "Best Script",
        "best script - film": "Best Script",
        "actor in a lead role - film": "Best Actor in a Lead Role",
        "actress in a lead role - film": "Best Actress in a Lead Role",
        "actor in a lead role in film": "Best Actor in a Lead Role",
        "actress in a lead role in film": "Best Actress in a Lead Role",
        "best actor in a lead role": "Best Actor in a Lead Role",
        "best actress in a lead role": "Best Actress in a Lead Role",
        "best lead actor": "Best Lead Actor",
        "best lead actress": "Best Lead Actress",
        "best actor - film": "Best Actor in a Lead Role",
        "best actress - film": "Best Actress in a Lead Role",
    }
    out = []
    url = source_url(page)
    for h in soup.find_all("h3"):
        if norm(heading_text(h)) not in {"awards in film", "film", "film categories"}:
            continue
        sib = section_after(h)
        pending = None
        while sib is not None:
            if sib.name in ("h2", "h3") or (getattr(sib, "name", None) == "div" and sib.find(["h2", "h3"])):
                break
            if sib.name == "p":
                pending = labels.get(norm(heading_text(sib)))
            elif sib.name == "ul" and pending:
                for li in sib.find_all("li", recursive=False):
                    direct = film_from_prize_li(li)
                    marked = "(winner)" in norm(heading_text(li)) or bold_italic(li)
                    if direct:
                        title, wiki = direct
                        add_entry(
                            out, "ifta", year, pending, "winner" if marked else "nominee",
                            {"title": title, "wiki": wiki}, url, "wikipedia-ceremony",
                        )
                    for nested in li.find_all("li"):
                        picked = film_from_prize_li(nested)
                        if not picked:
                            continue
                        title, wiki = picked
                        nested_marked = "(winner)" in norm(heading_text(nested))
                        add_entry(
                            out, "ifta", year, pending,
                            "winner" if nested_marked else "nominee",
                            {"title": title, "wiki": wiki}, url, "wikipedia-ceremony",
                        )
                pending = None
            sib = sib.find_next_sibling()
    return out


def parse_ifta_dash(soup, year, page):
    """9th–17th editions label each film prize with a dt, then the winner and a nominee list.

    Best Film puts the title before the dash. The other four prizes put the person first and the film after.
    """
    labels = {
        "film": "Best Film",
        "best film": "Best Film",
        "director in film": "Best Director",
        "director - film": "Best Director",
        "best director": "Best Director",
        "script film": "Best Script",
        "script - film": "Best Script",
        "best script": "Best Script",
        "actor in a lead role in a feature film": "Best Actor in a Lead Role",
        "actress in a lead role in a feature film": "Best Actress in a Lead Role",
        "actor in a lead role - film": "Best Actor in a Lead Role",
        "actress in a lead role - film": "Best Actress in a Lead Role",
        "actor in a lead role in film": "Best Actor in a Lead Role",
        "actress in a lead role in film": "Best Actress in a Lead Role",
        "best actor in a lead role": "Best Actor in a Lead Role",
        "best actress in a lead role": "Best Actress in a Lead Role",
        "best lead actor": "Best Lead Actor",
        "best lead actress": "Best Lead Actress",
    }
    out = []
    url = source_url(page)

    def film_side(node, category: str):
        # Prefer an italic that links to a film article. A bare italic around a
        # person's name is not the film; the title then comes from the dash.
        linked = []
        for italic in node.find_all("i"):
            if italic.find("i"):
                continue
            if node.name == "li" and italic.find_parent("li") is not node:
                continue
            title, wiki = film_from_italic(italic)
            title = clean_title(title)
            if not title:
                continue
            anchor = italic.find("a")
            wiki_title = (anchor.get("title") if anchor else "") or ""
            linked.append((title, wiki, wiki_title))
        films = [item for item in linked if re.search(r"film|20\d\d", item[2], flags=re.I)]
        if films:
            title, wiki, _wiki_title = films[0]
            return {"title": title, "wiki": wiki}
        raw = clean(re.sub(r"\s*\(winner\)\s*", " ", heading_text(node), flags=re.I))
        parts = re.split(r"\s*[–—-]\s*", raw, maxsplit=1)
        title = parts[0] if category == "Best Film" or len(parts) == 1 else parts[1]
        title = re.split(r"\s*,\s*", title, maxsplit=1)[0]
        title = clean_title(title)
        if not title or len(title) < 2 or len(title) > 80:
            return None
        return {"title": title, "wiki": None}

    for dt in soup.find_all("dt"):
        category = labels.get(norm(heading_text(dt)))
        if not category:
            continue
        prev = dt.find_previous(["h2", "h3"])
        parent = norm(heading_text(prev)) if prev else ""
        if any(word in parent for word in ("television", "international", "craft", "special")):
            continue
        if "film" not in parent and parent != "awards":
            continue
        node = dt.parent if dt.parent is not None and dt.parent.name == "dl" else dt
        sib = node.find_next_sibling()
        winner_p = None
        nom_ul = None
        while sib is not None:
            if sib.name in ("h2", "h3", "dl") or (getattr(sib, "name", None) == "div" and sib.find(["h2", "h3"])):
                break
            if sib.name == "p" and winner_p is None:
                winner_p = sib
            elif sib.name == "ul" and nom_ul is None:
                nom_ul = sib
            sib = sib.find_next_sibling()
        if winner_p is not None:
            film = film_side(winner_p, category)
            if film:
                add_entry(out, "ifta", year, category, "winner", film, url, "wikipedia-ceremony")
        if nom_ul is not None:
            for li in nom_ul.find_all("li", recursive=False):
                film = film_side(li, category)
                if not film:
                    continue
                marked = li.find("b") is not None or li.find("strong") is not None or "(winner)" in norm(heading_text(li))
                add_entry(
                    out, "ifta", year, category,
                    "winner" if marked else "nominee",
                    film, url, "wikipedia-ceremony",
                )
    return out


def parse_year_list(container, category_ready: bool):
    rows = []
    if container is None:
        return rows
    for li in container.find_all("li"):
        raw = heading_text(li)
        match = re.match(r"(20\d\d)\s*[–—-]\s*(.+)", raw)
        if not match:
            continue
        year = int(match.group(1))
        if year < 2011 or year > 2026:
            continue
        picked = None
        for italic in li.find_all("i"):
            if italic.find_parent("li") is not li:
                continue
            title, wiki = film_from_italic(italic)
            title = clean_title(title)
            if title:
                picked = (title, wiki)
                if wiki:
                    break
        if not picked:
            continue
        rows.append((year, picked[0], picked[1]))
    return rows


def section_div_after_label(h, wanted_label: str):
    """The div that follows a definition label such as 'Best Film', before the next label."""
    parent = h.find_parent("div", class_="mw-heading") or h
    sib = parent.find_next_sibling()
    current = ""
    while sib is not None:
        if sib.name in ("h2", "h3") or (getattr(sib, "name", None) == "div" and sib.find(["h2", "h3"])):
            break
        if sib.name == "dl":
            current = norm(heading_text(sib))
        elif sib.name == "div" and current == norm(wanted_label):
            return sib
        sib = sib.find_next_sibling()
    return None


def parse_guadalajara_hub(soup):
    out = []
    url = source_url("Guadalajara International Film Festival")
    wanted = [
        ("Mezcal", "Mezcal Award for Best Mexican Film"),
        ("Ibero-American Feature", "Best Ibero-American Film"),
    ]
    for h in soup.find_all("h3"):
        label = heading_text(h)
        category = None
        for needle, name in wanted:
            if needle.casefold() in label.casefold() and "short" not in label.casefold() and "document" not in label.casefold():
                category = name
                break
        if not category:
            continue
        box = section_div_after_label(h, "Best Film")
        for year, title, wiki in parse_year_list(box, True):
            add_entry(
                out, "guadalajara", year, category, "winner",
                {"title": title, "wiki": wiki}, url, "wikipedia-ceremony",
            )
    return out


def parse_morelia_hub(soup):
    out = []
    url = source_url("Morelia International Film Festival")
    for table in soup.find_all("table"):
        headers = [norm(th.get_text(" ", strip=True)) for th in table.find_all("th")]
        if not headers or "year" not in headers[0]:
            continue
        if len(headers) < 2 or "film" not in headers[1]:
            continue
        prev = table.find_previous(["h2", "h3"])
        if not prev or "mexican" not in norm(heading_text(prev)):
            continue
        for tr in table.find_all("tr"):
            cells = tr.find_all("td")
            if len(cells) < 2:
                continue
            found = years_in(cells[0].get_text(" ", strip=True))
            if not found or found[0] < 2011 or found[0] > 2021:
                continue
            anchor = cells[1].find("a")
            if anchor and (anchor.get("href") or "").startswith("/wiki/") and "new" not in (anchor.get("class") or []):
                title = clean_title(anchor.get_text(" ", strip=True))
                wiki = anchor.get("title") or title
            else:
                title = clean_title(cells[1].get_text(" ", strip=True))
                wiki = None
            if not title:
                continue
            add_entry(
                out, "morelia", found[0], "Best Mexican Feature", "winner",
                {"title": title, "wiki": wiki}, url, "wikipedia-ceremony",
            )
    return out


def film_link_in(cell):
    for italic in cell.find_all("i"):
        title, wiki = film_from_italic(italic)
        title = clean_title(title)
        if title:
            return title, wiki
    return None


def parse_tokyo_hub(soup):
    """Grand Prix, director, actor, and actress from the festival's winner table."""
    out = []
    url = source_url("Tokyo International Film Festival")
    categories = {
        3: "Tokyo Grand Prix",
        4: "Best Director",
        5: "Best Actor",
        6: "Best Actress",
    }
    for table in soup.find_all("table"):
        header = " ".join(th.get_text(" ", strip=True) for th in table.find_all("th"))
        if "Tokyo Grand Prix" not in header:
            continue
        for tr in table.find_all("tr"):
            cells = tr.find_all("td")
            if len(cells) < 7:
                continue
            found = years_in(cells[1].get_text(" ", strip=True))
            if not found or found[0] < 2011 or found[0] > 2026:
                continue
            for index, category in categories.items():
                picked = film_link_in(cells[index])
                if not picked:
                    continue
                title, wiki = picked
                add_entry(
                    out, "tokyo", found[0], category, "winner",
                    {"title": title, "wiki": wiki}, url, "wikipedia-ceremony",
                )
    return out


def parse_dublin(soup):
    out = []
    url = source_url("Dublin International Film Festival")
    for h in soup.find_all("h3"):
        label = heading_text(h)
        if not re.fullmatch(r"20\d\d", label):
            continue
        year = int(label)
        if year < 2011 or year > 2026:
            continue
        sib = section_after(h)
        audience_block = False
        while sib is not None:
            if sib.name in ("h2", "h3") or (getattr(sib, "name", None) == "div" and sib.find(["h2", "h3"])):
                break
            if sib.name == "p":
                text = heading_text(sib)
                audience_block = bool(re.match(r"audience awards?(?: went to)?\s*:?", text, flags=re.I))
                match = re.match(r"Audience Award:\s*(.+)", text, flags=re.I)
                if match and "short" not in text.casefold():
                    picked = film_link_in(sib)
                    if picked:
                        title, wiki = picked
                        add_entry(
                            out, "dublin", year, "Audience Award", "winner",
                            {"title": title, "wiki": wiki}, url, "wikipedia-festival",
                        )
            if sib.name == "ul":
                for li in sib.find_all("li", recursive=False):
                    folded = norm(heading_text(li))
                    head = re.split(r"[:–—-]", folded, maxsplit=1)[0].strip()
                    # "director" in the credit after the title is not the Best Irish Director prize.
                    prefix = folded[:42]
                    irish = (
                        folded.startswith("best irish film") or folded.startswith("best irish feature")
                    ) and "short" not in prefix and "document" not in prefix
                    audience = (
                        folded.startswith("audience award") or folded.startswith("virgin media audience award")
                    ) and "short" not in prefix and "flix" not in prefix
                    if audience_block and head == "feature":
                        audience = True
                    if not irish and not audience:
                        continue
                    picked = film_from_prize_li(li)
                    if not picked:
                        continue
                    title, wiki = picked
                    category = "Dublin Film Critics' Circle Best Irish Film" if irish else "Audience Award"
                    add_entry(
                        out, "dublin", year, category, "winner",
                        {"title": title, "wiki": wiki}, url, "wikipedia-festival",
                    )
            sib = sib.find_next_sibling()
    return out


OSCAR_OK = {
    "best picture", "best director", "best directing",
    "best actor", "best actress",
    "best actor in a leading role", "best actress in a leading role",
    "best supporting actor", "best supporting actress",
    "best actor in a supporting role", "best actress in a supporting role",
    "best original screenplay", "best adapted screenplay",
    "best writing (original screenplay)", "best writing (adapted screenplay)",
    "best international feature film", "best foreign language film",
    "best animated feature", "best animated feature film",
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
AFA_OK = {
    "best film", "best director", "best actor", "best actress",
    "best screenplay", "best screenwriter",
}
HORSE_OK = {
    "best narrative feature", "best feature film", "best director",
    "best leading actor", "best leading actress", "best original screenplay",
    "best original film screenplay", "best screenplay",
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


def allow_platino(name: str) -> bool:
    folded = re.sub(r"^platino award for ", "", norm(name))
    return folded in PLATINO_OK


def soup_of(html: str):
    from bs4 import BeautifulSoup
    return BeautifulSoup(html, "html.parser")


def load_page(title: str, expect_year: int | None, omissions: list, lang: str = "en"):
    html = fetch_html(title, lang)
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


SPAN = range(2011, 2027)
FILM_TYPES = {"Q11424", "Q24869", "Q93204", "Q202866", "Q29168811", "Q20650540"}
NOT_A_FILM = {"Q5", "Q4167410", "Q5398426", "Q571", "Q482994", "Q134556", "Q7725634"}

ARIEL_CANON = {
    "best picture": "Best Picture",
    "mejor pelicula": "Best Picture",
    "best director": "Best Director",
    "mejor direccion": "Best Director",
    "best actor": "Best Actor",
    "mejor actor": "Best Actor",
    "best actress": "Best Actress",
    "mejor actriz": "Best Actress",
    "best original screenplay": "Best Original Screenplay",
    "mejor guion original": "Best Original Screenplay",
}


def fold_name(name: str) -> str:
    text = unicodedata.normalize("NFKD", name or "")
    text = "".join(ch for ch in text if not unicodedata.combining(ch))
    return norm(text)


def allow_ariel(name: str) -> bool:
    return fold_name(name) in ARIEL_CANON


def roman(number: int) -> str:
    parts = [
        (1000, "M"), (900, "CM"), (500, "D"), (400, "CD"),
        (100, "C"), (90, "XC"), (50, "L"), (40, "XL"),
        (10, "X"), (9, "IX"), (5, "V"), (4, "IV"), (1, "I"),
    ]
    out = []
    for value, glyph in parts:
        while number >= value:
            out.append(glyph)
            number -= value
    return "".join(out)


def remember(editions: dict, body: str, year: int, page: str):
    match = re.match(r"(\d+(?:st|nd|rd|th))\b", page)
    editions.setdefault((body, year), match.group(1) if match else str(year))


def page_ok(soup, title: str, year: int, omissions: list) -> bool:
    found = infobox_year(soup)
    if found is not None and found != year:
        omissions.append({
            "page": title,
            "year": year,
            "reason": f"Infobox year is {found}, not {year}",
        })
        return False
    return True


def curated(omissions: list):
    """Official pages and press reports already checked. No guessed years."""
    out = []
    galway_url = "https://www.galwayfilmfleadh.com/about/archive/previous-award-winners/"
    galway_html = None
    try:
        req = urllib.request.Request(galway_url, headers={**UA, "Accept-Encoding": "identity"})
        with urllib.request.urlopen(req, timeout=40) as res:
            galway_html = res.read().decode("utf-8", "replace")
    except Exception as exc:
        omissions.append({
            "page": "Galway Film Fleadh",
            "year": "2011-2026",
            "reason": f"The official winners archive could not be fetched ({exc}).",
        })
    if galway_html:
        soup = soup_of(galway_html)
        found_years = set()
        for heading in soup.find_all(["h2", "h3"]):
            if heading_text(heading) != "Best Irish Film":
                continue
            paragraph = heading.find_next("p")
            if paragraph is None:
                break
            chunks = re.split(r"<br\s*/?>", paragraph.decode_contents(), flags=re.I)
            for chunk in chunks:
                text = heading_text(soup_of(chunk))
                match = re.match(r"(20\d\d)\s*:\s*(.+)", text)
                if not match:
                    continue
                year = int(match.group(1))
                if year < 2011 or year > 2026:
                    continue
                blob = re.sub(r"\(joint winners\)", "", match.group(2), flags=re.I).strip()
                if "joint winner" in match.group(2).casefold():
                    titles = re.split(r"\s+(?:and|&)\s+", blob)
                elif " & " in blob and all(len(side.split()) >= 2 for side in blob.split(" & ")):
                    titles = [side.strip() for side in blob.split(" & ")]
                else:
                    titles = [blob]
                for title in titles:
                    title = clean_title(title).strip(" .")
                    if not title:
                        continue
                    add_entry(
                        out, "galway", year, "Best Irish Film", "winner",
                        {"title": title, "wiki": None}, galway_url, "official-archive",
                    )
                    found_years.add(year)
            break
        if 2026 not in found_years:
            omissions.append({
                "page": "Galway Film Fleadh",
                "year": 2026,
                "reason": "The official archive lists Best Irish Film through 2025 and has no 2026 winner.",
            })
    add_entry(
        out, "galway", 2024, "Audience Award", "winner",
        {"title": "Kneecap", "wiki": "Kneecap (film)"},
        "https://www.galwayfilmfleadh.com/",
        "official-post-2024",
    )
    omissions.append({
        "page": "Galway Film Fleadh",
        "year": "2011-2023,2025-2026",
        "reason": "The official archive lists Best Irish Film. It does not list a feature Audience Award except the 2024 festival post, which says Kneecap also won the Audience Award.",
    })

    # Press and official rows that are not on the English Wikipedia ceremony tables.
    verified = [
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
        ("guadalajara", 2022, "Mezcal Award for Best Mexican Film", "El reino de Dios", "https://ficg.mx/edicion/ficg-37/", "ficg-official"),
        ("guadalajara", 2022, "Best Ibero-American Film", "Carajita", "https://ficg.mx/edicion/ficg-37/", "ficg-official"),
        ("morelia", 2022, "Best Mexican Feature", "El norte sobre el vacío", "https://moreliafilmfest.com/el-ficm-premio-lo-mejor-de-su-20a-edicion", "ficm-official"),
        ("morelia", 2022, "Best Mexican Documentary", "Malintzin 17", "https://moreliafilmfest.com/el-ficm-premio-lo-mejor-de-su-20a-edicion", "ficm-official"),
        ("morelia", 2023, "Best Mexican Feature", "Tótem", "https://moreliafilmfest.com/el-21er-ficm-premio-lo-mejor-de-su-seleccion-oficial", "ficm-official"),
        ("morelia", 2023, "Best Mexican Documentary", "El eco", "https://moreliafilmfest.com/el-21er-ficm-premio-lo-mejor-de-su-seleccion-oficial", "ficm-official"),
        ("morelia", 2024, "Best Mexican Feature", "Sujo", "https://moreliafilmfest.com/el-22o-ficm-premio-lo-mejor-de-su-seleccion-oficial-e-impulso-morelia-10", "official-site"),
        ("morelia", 2024, "Best Mexican Documentary", "Morí (Li cham)", "https://moreliafilmfest.com/el-22o-ficm-premio-lo-mejor-de-su-seleccion-oficial-e-impulso-morelia-10", "official-site"),
        ("morelia", 2025, "Best Mexican Feature", "La reserva", "https://moreliafilmfest.com/el-23er-ficm-premio-lo-mejor-de-su-seleccion-oficial-e-impulso-morelia-11", "official-site"),
        ("morelia", 2025, "Best Mexican Documentary", "Llamarse Olimpia", "https://moreliafilmfest.com/ganadores-ficm", "official-site"),
        ("morelia", 2026, "Best Mexican Feature", "6 meses en el edificio rosa con azul", "https://moreliafilmfest.com/el-24deg-ficm-premio-lo-mejor-de-su-seleccion-oficial-e-impulso-morelia-12", "official-site"),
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
        ("fenavid", 2026, "Best Fiction Feature", "La hija cóndor", "https://eldeber.com.bo/cultura-y-entretenimiento/fenavid-2026-cerro-broche-oro-siete-dias-puro-cine-emocion-reconocimientos-cineastas_1791759243", "press:eldeber"),
        ("fenavid", 2026, "SIGNIS Award for Fiction Feature", "La hija cóndor", "https://eldeber.com.bo/cultura-y-entretenimiento/fenavid-2026-cerro-broche-oro-siete-dias-puro-cine-emocion-reconocimientos-cineastas_1791759243", "press:eldeber"),
        ("fenavid", 2026, "Best Documentary Feature", "Música de abajo", "https://eldeber.com.bo/cultura-y-entretenimiento/fenavid-2026-cerro-broche-oro-siete-dias-puro-cine-emocion-reconocimientos-cineastas_1791759243", "press:eldeber"),
        ("fenavid", 2026, "Best Bolivian Documentary", "El lugar de la ausencia", "https://eldeber.com.bo/cultura-y-entretenimiento/fenavid-2026-cerro-broche-oro-siete-dias-puro-cine-emocion-reconocimientos-cineastas_1791759243", "press:eldeber"),
        ("fenavid", 2026, "Audience Award", "El balcón de arriba", "https://eldeber.com.bo/cultura-y-entretenimiento/fenavid-2026-cerro-broche-oro-siete-dias-puro-cine-emocion-reconocimientos-cineastas_1791759243", "press:eldeber"),
        ("fenavid", 2026, "SIGNIS Award for Documentary Feature", "Comparsa", "https://eldeber.com.bo/cultura-y-entretenimiento/fenavid-2026-cerro-broche-oro-siete-dias-puro-cine-emocion-reconocimientos-cineastas_1791759243", "press:eldeber"),
    ]
    for body, year, category, title, source, verification in verified:
        wiki = "Sujo" if title == "Sujo" else ("Llamarse Olimpia" if title == "Llamarse Olimpia" else None)
        add_entry(out, body, year, category, "winner", {"title": title, "wiki": wiki}, source, verification)

    omissions.extend([
        {
            "page": "Asian Film Awards 2022",
            "year": 2022,
            "reason": "There was no 2022 ceremony. The 15th was in 2021 and the 16th was on 12 March 2023.",
        },
        {
            "page": "Platino Awards",
            "year": "2011-2013",
            "reason": "The Platino Awards were first presented in 2014.",
        },
        {
            "page": "Morelia International Film Festival",
            "year": "2011-2021",
            "reason": "The English Wikipedia winners table names Best Mexican Film for these years and does not name the documentary winner.",
        },
        {
            "page": "Morelia",
            "year": 2026,
            "reason": "The 24th FICM official prize note names the Mexican feature and does not name the documentary winner in the fetched text.",
        },
        {
            "page": "FENAVID",
            "year": "2011-2021",
            "reason": "No English Wikipedia ceremony page and no official year-by-year winners list was found for 2011–2021. Those years are left empty.",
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
        {
            "page": "Ariel Awards",
            "year": "2011-2012",
            "reason": "The 53rd and 54th Ariel Awards have no English or Spanish Wikipedia ceremony page, so the nominee lists could not be copied.",
        },
    ])
    return out


def p31_ids(ent) -> set[str]:
    found = set()
    for claim in ent.get("claims", {}).get("P31", []):
        value = claim.get("mainsnak", {}).get("datavalue", {}).get("value")
        if isinstance(value, dict) and value.get("id"):
            found.add(value["id"])
    return found


def resolve(entries: list[dict]):
    by_lang: dict[str, list[str]] = {}
    for entry in entries:
        wiki = entry.get("wikiTitle")
        if wiki:
            by_lang.setdefault(entry.get("wikiLang") or "en", []).append(wiki)
    page_q: dict[tuple[str, str], str] = {}
    redirected: dict[tuple[str, str], str] = {}
    for lang, titles in by_lang.items():
        unique = sorted(set(titles))
        for start in range(0, len(unique), 40):
            chunk = unique[start : start + 40]
            data = get_json(f"https://{lang}.wikipedia.org/w/api.php?" + urllib.parse.urlencode({
                "action": "query",
                "prop": "pageprops",
                "ppprop": "wikibase_item",
                "redirects": "1",
                "format": "json",
                "titles": "|".join(chunk),
            }))
            for row in data.get("query", {}).get("redirects", []):
                redirected[(lang, row["from"])] = row["to"]
            for page in data.get("query", {}).get("pages", {}).values():
                qid = (page.get("pageprops") or {}).get("wikibase_item")
                if qid:
                    page_q[(lang, page["title"])] = qid
            time.sleep(0.15)

    def linked_qid(lang: str, title: str | None):
        if not title:
            return None
        if (lang, title) in page_q:
            return page_q[(lang, title)]
        dest = redirected.get((lang, title))
        if dest:
            return page_q.get((lang, dest))
        return None

    for entry in entries:
        entry["_qid"] = linked_qid(entry.get("wikiLang") or "en", entry.get("wikiTitle"))

    guesses: list[tuple[dict, str, int]] = []
    seen_guess = set()
    for entry in entries:
        if entry.get("_qid"):
            continue
        title = entry["filmTitle"]
        options = [title, f"{title} (film)"]
        for year in (entry["year"], entry["year"] - 1, entry["year"] - 2):
            options.append(f"{title} ({year} film)")
        for option in options:
            rank = 2
            if option.endswith(" film)") and option != f"{title} (film)":
                rank = 0
            elif option.endswith("(film)"):
                rank = 1
            guesses.append((entry, option, rank))
            seen_guess.add(option)

    guess_q: dict[str, str] = {}
    guess_redirect: dict[str, str] = {}
    guess_titles = sorted({option for _, option, _ in guesses})
    for start in range(0, len(guess_titles), 40):
        chunk = guess_titles[start : start + 40]
        data = get_json("https://en.wikipedia.org/w/api.php?" + urllib.parse.urlencode({
            "action": "query",
            "prop": "pageprops",
            "ppprop": "wikibase_item",
            "redirects": "1",
            "format": "json",
            "titles": "|".join(chunk),
        }))
        for row in data.get("query", {}).get("redirects", []):
            guess_redirect[row["from"]] = row["to"]
        for page in data.get("query", {}).get("pages", {}).values():
            qid = (page.get("pageprops") or {}).get("wikibase_item")
            if qid:
                guess_q[page["title"]] = qid
        time.sleep(0.15)

    def guess_qid(title: str):
        if title in guess_q:
            return guess_q[title]
        dest = guess_redirect.get(title)
        if dest:
            return guess_q.get(dest)
        return None

    qids = sorted({entry["_qid"] for entry in entries if entry.get("_qid")} | set(guess_q.values()))
    entities = {}
    for start in range(0, len(qids), 40):
        data = get_json("https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode({
            "action": "wbgetentities",
            "ids": "|".join(qids[start : start + 40]),
            "props": "claims|labels|aliases",
            "languages": "en|es|fr|de|ja|ko|zh|pt|it",
            "format": "json",
        }))
        entities.update(data.get("entities", {}))
        time.sleep(0.15)

    def imdb_of(ent):
        for claim in ent.get("claims", {}).get("P345", []):
            value = claim.get("mainsnak", {}).get("datavalue", {}).get("value")
            if isinstance(value, str) and value.startswith("tt"):
                return value
        return None

    def year_of(ent):
        for claim in ent.get("claims", {}).get("P577", []):
            value = claim.get("mainsnak", {}).get("datavalue", {}).get("value") or {}
            if isinstance(value, dict) and value.get("time"):
                match = re.search(r"(\d{4})", value["time"])
                if match:
                    return int(match.group(1))
        return None

    def alts(ent, primary):
        values = []
        for label in (ent.get("labels") or {}).values():
            if label.get("value"):
                values.append(label["value"])
        for group in (ent.get("aliases") or {}).values():
            for alias in group:
                if alias.get("value"):
                    values.append(alias["value"])
        out = []
        seen = {primary.casefold()}
        for value in values:
            if value.casefold() in seen:
                continue
            seen.add(value.casefold())
            out.append(value)
            if len(out) >= 12:
                break
        return out

    def usable_link(qid: str) -> bool:
        ent = entities.get(qid) or {}
        kinds = p31_ids(ent)
        if kinds & FILM_TYPES:
            return True
        if kinds & NOT_A_FILM:
            return False
        return True

    def usable_guess(qid: str, event_year: int) -> bool:
        ent = entities.get(qid) or {}
        if not (p31_ids(ent) & FILM_TYPES):
            return False
        released = year_of(ent)
        if released is None:
            return False
        return abs(released - event_year) <= 3

    for entry in entries:
        if entry.get("_qid") and not usable_link(entry["_qid"]):
            entry["_qid"] = None
            title = entry["filmTitle"]
            options = [title, f"{title} (film)"]
            for year in (entry["year"], entry["year"] - 1, entry["year"] - 2):
                options.append(f"{title} ({year} film)")
            for option in options:
                rank = 2
                if option.endswith(" film)") and option != f"{title} (film)":
                    rank = 0
                elif option.endswith("(film)"):
                    rank = 1
                guesses.append((entry, option, rank))
                seen_guess.add(option)
    by_entry: dict[int, list] = {}
    for entry, option, rank in guesses:
        by_entry.setdefault(id(entry), []).append((option, rank))
    for entry in entries:
        if entry.get("_qid"):
            continue
        found = []
        for option, rank in by_entry.get(id(entry), []):
            qid = guess_qid(option)
            if not qid or not usable_guess(qid, entry["year"]):
                continue
            released = year_of(entities[qid])
            found.append((abs(released - entry["year"]), rank, qid))
        if not found:
            continue
        found.sort()
        top = found[0]
        clash = [item for item in found if item[0] == top[0] and item[1] == top[1] and item[2] != top[2]]
        if not clash:
            entry["_qid"] = top[2]

    films = {}
    for entry in entries:
        qid = entry.get("_qid")
        ent = entities.get(qid) if qid else None
        if qid and ent:
            title = ((ent.get("labels") or {}).get("en") or {}).get("value") or entry["filmTitle"]
            film = films.get(qid) or {
                "id": qid,
                "wikidataId": qid,
                "imdbId": imdb_of(ent),
                "title": title,
                "year": year_of(ent),
                "altTitles": alts(ent, title),
            }
            if entry["filmTitle"] not in film["altTitles"] and entry["filmTitle"] != film["title"]:
                film["altTitles"] = (film["altTitles"] + [entry["filmTitle"]])[:12]
            films[qid] = film
            entry["filmId"] = qid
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
        entry.pop("_qid", None)

    by_title = {}
    for film in films.values():
        if not film.get("wikidataId"):
            continue
        by_title.setdefault(norm(film["title"]), film)
        for alt in film["altTitles"]:
            by_title.setdefault(norm(alt), film)
    for entry in entries:
        film = films[entry["filmId"]]
        if film.get("wikidataId"):
            continue
        other = by_title.get(norm(entry["filmTitle"]))
        if not other:
            continue
        if other.get("year") and abs(other["year"] - entry["year"]) > 3:
            continue
        entry["filmId"] = other["id"]
    used = {entry["filmId"] for entry in entries}
    return [film for film in films.values() if film["id"] in used]


def canon_tokyo(entries):
    """Hub and edition pages name the same four prizes differently. Keep one name each."""
    kept = []
    for row in entries:
        if row["bodyId"] != "tokyo":
            kept.append(row)
            continue
        folded = norm(row["category"])
        if any(word in folded for word in ("student", "audience", "short")):
            continue
        if "grand prix" in folded or "governor of tokyo" in folded:
            row["category"] = "Tokyo Grand Prix"
        elif "best director" in folded:
            row["category"] = "Best Director"
        elif "best actress" in folded:
            row["category"] = "Best Actress"
        elif "best actor" in folded:
            row["category"] = "Best Actor"
        else:
            continue
        kept.append(row)
    return kept


def main():
    omissions = []
    entries = []
    editions = {}

    for year in SPAN:
        jobs = [
            ("oscars", f"{ordinal(year - 1928)} Academy Awards", allow_exact(OSCAR_OK)),
            ("globes", f"{ordinal(year - 1943)} Golden Globe Awards", allow_exact(GLOBE_OK_EXACT)),
            ("bafta", f"{ordinal(year - 1947)} British Academy Film Awards", allow_exact(BAFTA_OK)),
            ("horse", f"{ordinal(year - 1963)} Golden Horse Awards", allow_exact(HORSE_OK)),
        ]
        if year >= 2014:
            jobs.append(("platino", f"{ordinal(year - 2013)} Platino Awards", allow_platino))
        afa_n = None if year == 2022 else (year - 2006 if year <= 2021 else year - 2007)
        if afa_n:
            jobs.append(("afa", f"{ordinal(afa_n)} Asian Film Awards", allow_exact(AFA_OK)))
        for body, page, allow in jobs:
            print("ceremony", page, flush=True)
            soup = load_page(page, year, omissions)
            if not soup:
                continue
            remember(editions, body, year, page)
            rows = ceremony_table(soup, body, year, page, allow)
            if body == "globes" and sum(1 for row in rows if row["result"] == "winner") < 12:
                have = {norm(row["category"]) for row in rows if row["result"] == "winner"}
                for row in parse_globe_legacy(soup, year, page):
                    if norm(row["category"]) in have:
                        continue
                    rows.append(row)
            if body == "afa" and sum(1 for row in rows if row["result"] == "winner") < 3:
                listed = parse_category_lists(soup, body, year, page, allow)
                if sum(1 for row in listed if row["result"] == "winner") >= 3:
                    rows = listed
            if body in {"afa", "platino"} and sum(1 for row in rows if row["result"] == "winner") < 3:
                columns = parse_column_table(soup, body, year, page, allow)
                if sum(1 for row in columns if row["result"] == "winner") > sum(1 for row in rows if row["result"] == "winner"):
                    rows = columns
            if body == "platino":
                for row in rows:
                    row["category"] = re.sub(r"(?i)^platino award for\s+", "", row["category"]).strip()
            entries.extend(rows)

    for year in SPAN:
        edition = year - 1958
        en_page = f"{ordinal(edition)} Ariel Awards"
        es_page = f"{roman(edition)} edición de los Premios Ariel"
        print("ariel", en_page, flush=True)
        html = fetch_html(en_page)
        rows = []
        if html:
            soup = soup_of(html)
            if page_ok(soup, en_page, year, omissions):
                remember(editions, "ariel", year, en_page)
                rows = ceremony_table(soup, "ariel", year, en_page, allow_ariel)
                if sum(1 for row in rows if row["result"] == "winner") < 3:
                    columns = parse_column_table(soup, "ariel", year, en_page, allow_ariel)
                    if sum(1 for row in columns if row["result"] == "winner") > sum(1 for row in rows if row["result"] == "winner"):
                        rows = columns
        else:
            print("ariel es", es_page, flush=True)
            html = fetch_html(es_page, "es")
            if not html:
                if year not in (2011, 2012):
                    omissions.append({
                        "page": en_page,
                        "year": year,
                        "reason": "No English or Spanish Wikipedia ceremony page.",
                    })
            else:
                soup = soup_of(html)
                if page_ok(soup, es_page, year, omissions):
                    remember(editions, "ariel", year, en_page)
                    rows = ceremony_table(soup, "ariel", year, es_page, allow_ariel, wiki_lang="es")
                    if sum(1 for row in rows if row["result"] == "winner") < 3:
                        columns = parse_column_table(soup, "ariel", year, es_page, allow_ariel, wiki_lang="es")
                        if sum(1 for row in columns if row["result"] == "winner") > sum(1 for row in rows if row["result"] == "winner"):
                            rows = columns
        for row in rows:
            canon = ARIEL_CANON.get(fold_name(row["category"]))
            if canon:
                row["category"] = canon
        entries.extend(rows)

    berlin_names = [
        "Golden Bear", "Silver Bear Grand Jury Prize", "Silver Bear Jury Prize",
        "Alfred Bauer Prize", "Silver Bear for Best Director",
        "Silver Bear for Best Leading Performance", "Silver Bear for Best Supporting Performance",
        "Silver Bear for Best Screenplay", "Silver Bear for Best Actor", "Silver Bear for Best Actress",
    ]
    venice_names = [
        "Golden Lion", "Grand Jury Prize", "Special Jury Prize", "Silver Lion",
        "Volpi Cup for Best Actress", "Volpi Cup for Best Actor",
        "Best Screenplay", "Silver Lion for Best Director",
    ]
    venice_ban = ["honorary", "lifetime", "mastroianni", "short"]
    lineup_parents = [
        "Official Selection", "Official selection", "Official Sections", "Official Section",
        "Programme", "Program", "Competition", "Feature competition",
    ]

    for year in SPAN:
        page = f"{year} Cannes Film Festival"
        print("festival", page, flush=True)
        soup = load_page(page, year, omissions)
        if not soup:
            continue
        remember(editions, "cannes", year, page)
        entries.extend(parse_festival_prizes(
            soup, "cannes", year, page, CANNES_NAMES, CANNES_BAN,
            "Official awards", ["In Competition", "Main competition", "Main Competition", "Caméra d'Or"],
        ))
        entries.extend(parse_lineup(
            soup, "cannes", year, page, lineup_parents,
            ["In Competition", "Main Competition", "Main competition"], "In Competition",
        ))
        entries.extend(parse_lineup(soup, "cannes", year, page, lineup_parents, ["Un Certain Regard"], "Un Certain Regard"))
        if year == 2020 and not any(row["bodyId"] == "cannes" and row["year"] == 2020 for row in entries):
            omissions.append({
                "page": page,
                "year": 2020,
                "reason": "The 2020 festival was not held as a competition. The page has no In Competition or Un Certain Regard lineup and no Palme d'Or.",
            })

    for year in SPAN:
        edition = year - 1943
        page = f"{ordinal(edition)} Venice International Film Festival"
        print("festival", page, flush=True)
        soup = load_page(page, year, omissions)
        if not soup:
            continue
        remember(editions, "venice", year, page)
        entries.extend(parse_festival_prizes(
            soup, "venice", year, page, venice_names, venice_ban,
            "Official awards", ["In Competition", "Main Competition"],
        ))
        entries.extend(parse_lineup(
            soup, "venice", year, page, lineup_parents,
            ["In Competition", "Main competition", "Main Competition"], "In Competition",
        ))

    for year in SPAN:
        page = f"{year} Sundance Film Festival"
        print("festival", page, flush=True)
        soup = load_page(page, year, omissions)
        if not soup:
            continue
        remember(editions, "sundance", year, page)
        entries.extend(parse_sundance(soup, year, page))
        lineup = parse_sundance_lineup(soup, year, page)
        if len({row["category"] for row in lineup}) < 4:
            list_page = f"List of films at the {year} Sundance Film Festival"
            print("festival", list_page, flush=True)
            list_html = fetch_html(list_page)
            if list_html:
                extra = parse_sundance_lineup(soup_of(list_html), year, list_page)
                # Point the lineup rows at the list page when that is where the table lived.
                for row in extra:
                    row["source"] = source_url(list_page)
                lineup.extend(extra)
        entries.extend(lineup)
        programs = {row["category"] for row in lineup}
        missing = [name for name in ("U.S. Dramatic", "U.S. Documentary", "World Cinema Dramatic", "World Cinema Documentary") if name not in programs]
        if missing:
            omissions.append({
                "page": page,
                "year": year,
                "reason": "The English Wikipedia festival page and the films-list page do not include these competition sections: " + ", ".join(missing) + ".",
            })
        prize_count = sum(1 for row in entries if row["bodyId"] == "sundance" and row["year"] == year and row["result"] == "winner")
        if prize_count < 8:
            omissions.append({
                "page": page,
                "year": year,
                "reason": "The festival page does not list all 12 jury, audience, and directing winners. Only the prizes named on the page were recorded.",
            })

    for year in SPAN:
        edition = year - 1950
        page = f"{ordinal(edition)} Berlin International Film Festival"
        print("festival", page, flush=True)
        soup = load_page(page, year, omissions)
        if not soup:
            continue
        remember(editions, "berlin", year, page)
        entries.extend(parse_festival_prizes(
            soup, "berlin", year, page, berlin_names,
            ["honorary", "short", "documentary", "first feature", "artistic"],
            "Official Awards", ["Main Competition", "Main competition"],
        ))
        entries.extend(parse_lineup(
            soup, "berlin", year, page, lineup_parents,
            ["Main Competition", "Main competition", "In Competition", "In competition"], "Main Competition",
        ))

    for year in SPAN:
        page = f"{ordinal(year - 1995)} Busan International Film Festival"
        print("festival", page, flush=True)
        soup = load_page(page, year, omissions)
        if not soup:
            continue
        remember(editions, "busan", year, page)
        rows = parse_busan(soup, year, page)
        if sum(1 for row in rows if row["result"] == "winner") < 1:
            table_rows = parse_busan_table(soup, year, page)
            if table_rows:
                rows = table_rows
        if not rows:
            rows = parse_festival_prizes(
                soup, "busan", year, page,
                ["New Currents", "New Currents Award", "Kim Jiseok", "Kim Jiseok Award"],
                ["achievement", "korean cinema", "short"],
                "Awards", ["Awards", "Official awards"],
            )
        entries.extend(rows)
        busan_programs = ["Program", "Programme", "Program sections", "Official selection", "Official Selection"]
        entries.extend(parse_lineup(soup, "busan", year, page, busan_programs, ["New Currents"], "New Currents"))
        entries.extend(parse_lineup(soup, "busan", year, page, busan_programs, ["Kim Jiseok"], "Kim Jiseok Award"))
        # The 30th and 31st editions renamed the main competition section to Competition.
        entries.extend(parse_lineup(soup, "busan", year, page, busan_programs, ["Competition"], "Competition"))

    tokyo_hub = fetch_html("Tokyo International Film Festival")
    if tokyo_hub:
        entries.extend(parse_tokyo_hub(soup_of(tokyo_hub)))
    for year in SPAN:
        page = f"{ordinal(year - 1987)} Tokyo International Film Festival"
        print("festival", page, flush=True)
        soup = load_page(page, year, omissions)
        if not soup:
            continue
        remember(editions, "tokyo", year, page)
        entries.extend(parse_festival_prizes(
            soup, "tokyo", year, page,
            ["Tokyo Grand Prix", "Grand Prix", "The Governor of Tokyo Award", "Best Director", "Best Actor", "Best Actress"],
            ["audience", "short", "special", "student"],
            "Awards", ["Awards", "Official awards", "Competition"],
        ))
    for item in omissions:
        if str(item.get("page", "")).endswith("Tokyo International Film Festival") and item.get("year") in SPAN:
            if any(row["bodyId"] == "tokyo" and row["year"] == item["year"] for row in entries):
                item["reason"] = (
                    "No English Wikipedia edition page. The four main prizes were taken from the festival's winner table. "
                    "That table does not list the competition lineup."
                )

    guadalajara_hub = fetch_html("Guadalajara International Film Festival")
    if guadalajara_hub:
        entries.extend(parse_guadalajara_hub(soup_of(guadalajara_hub)))
    for year in SPAN:
        if any(row["bodyId"] == "guadalajara" and row["year"] == year for row in entries):
            remember(editions, "guadalajara", year, str(year))
            continue
        edition = year - 1985
        page = f"{ordinal(edition)} Guadalajara International Film Festival"
        print("festival", page, flush=True)
        soup = load_page(page, year, omissions)
        if soup:
            remember(editions, "guadalajara", year, page)
            entries.extend(guadalajara_awards(soup, year, page))

    for edition in range(7, 25):
        page = f"{ordinal(edition)} Irish Film & Television Awards"
        print("ifta", page, flush=True)
        html = fetch_html(page)
        if not html:
            omissions.append({"page": page, "year": None, "reason": "Wikipedia page missing"})
            continue
        soup = soup_of(html)
        year = infobox_year(soup)
        if year is None or year < 2011 or year > 2026:
            if year is None:
                omissions.append({"page": page, "year": None, "reason": "Infobox year missing"})
            continue
        remember(editions, "ifta", year, page)
        rows = parse_ifta(soup, year, page)
        rows.extend(parse_ifta_blocks(soup, year, page))
        rows.extend(parse_ifta_dash(soup, year, page))
        if not any(row["result"] == "winner" for row in rows):
            omissions.append({
                "page": page,
                "year": year,
                "reason": "The ceremony page does not list Best Film, director, script, and the two lead acting prizes in a winners list.",
            })
        entries.extend(rows)
    if not any(row["bodyId"] == "ifta" and row["year"] == 2019 for row in entries):
        omissions.append({
            "page": "Irish Film & Television Awards",
            "year": 2019,
            "reason": "No 2019 ceremony page. The 16th awards, held in 2020, include a Best Film (2019) prize, and those films are stored under 2020.",
        })

    print("hubs", flush=True)
    mar = fetch_html("Mar del Plata International Film Festival")
    if mar:
        entries.extend(parse_mar_del_plata(soup_of(mar)))
    morelia = fetch_html("Morelia International Film Festival")
    if morelia:
        entries.extend(parse_morelia_hub(soup_of(morelia)))
    dublin = fetch_html("Dublin International Film Festival")
    if dublin:
        entries.extend(parse_dublin(soup_of(dublin)))
        present = {row["year"] for row in entries if row["bodyId"] == "dublin"}
        missing_years = [year for year in SPAN if year not in present]
        if missing_years:
            omissions.append({
                "page": "Dublin International Film Festival",
                "year": ", ".join(str(year) for year in missing_years),
                "reason": "The English Wikipedia festival page does not name the Audience Award or the Dublin Film Critics' Circle Best Irish Film for these years.",
            })

    entries.extend(curated(omissions))
    entries = canon_tokyo(entries)

    # A winner is not also stored as a nominee. Competition stays even when the film also won a prize.
    won = {
        (row["bodyId"], row["year"], norm(row["category"]), norm(row["filmTitle"]))
        for row in entries if row["result"] == "winner"
    }
    entries = [
        row for row in entries
        if row["result"] != "nominee" or (row["bodyId"], row["year"], norm(row["category"]), norm(row["filmTitle"])) not in won
    ]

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

    # 19th Asian Film Awards (2026) kept the page but suspended competitive prizes.
    if not any(row["bodyId"] == "afa" and row["year"] == 2026 for row in entries):
        omissions.append({
            "page": "19th Asian Film Awards",
            "year": 2026,
            "reason": "The academy suspended competitive prizes in 2026 and presented only special honors. Those honors are not film prizes.",
        })

    print("entries", len(entries), "resolving", flush=True)
    films = resolve(entries)
    for entry in entries:
        entry["edition"] = editions.get((entry["bodyId"], entry["year"]), entry.get("edition") or str(entry["year"]))
        entry["id"] = ":".join([
            entry["bodyId"], str(entry["year"]),
            re.sub(r"[^a-z0-9]+", "-", norm(entry["category"])).strip("-"),
            entry["result"], entry["filmId"],
        ])
        entry.pop("wikiTitle", None)
        entry.pop("wikiLang", None)
        entry.pop("filmTitle", None)

    # Same film can be reached by two titles. Keep one row per body, edition, category, and result.
    collapsed = []
    seen_ids = set()
    for entry in entries:
        key = (entry["bodyId"], entry["year"], norm(entry["category"]), entry["result"], entry["filmId"])
        if key in seen_ids:
            continue
        seen_ids.add(key)
        collapsed.append(entry)
    entries = collapsed

    winners = sum(1 for row in entries if row["result"] == "winner")
    stamp_availability(entries)
    on_box = sum(1 for row in entries if row["availability"] == "on-vseebox")
    doc = {
        "version": 1,
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "notes": [
            "Ceremony winners are the bold film on the English Wikipedia winners table, the film labeled Winner, or the film in the official awards list.",
            "A winner is not also stored as a nominee in the same category.",
            "Competition rows are lineup selections, not prizes. Cannes includes In Competition and Un Certain Regard. Venice and Berlin include the main competition. Sundance includes the U.S. and World Cinema dramatic and documentary competitions.",
            "Coverage is 2011 through 2026. A body that did not exist yet, or a year with no verifiable list, is named in omissions.",
            "Omissions are years or prizes that could not be verified. They are not filled with guesses.",
            "Film ids are Wikidata QIDs when the Wikipedia article has one, or when the title matches one film article from that ceremony year.",
            "availability is on-vseebox only after a watchonvseebox search hit. not-on-vseebox means the search ran and missed. unchecked means it has not been searched. The full lineup stays in the file either way.",
        ],
        "bodies": BODIES,
        "films": films,
        "entries": entries,
        "omissions": omissions,
        "coverage": {
            "films": len(films),
            "entries": len(entries),
            "winners": winners,
            "nominees": sum(1 for row in entries if row["result"] == "nominee"),
            "competition": sum(1 for row in entries if row["result"] == "competition"),
            "withImdb": sum(1 for film in films if film.get("imdbId")),
            "withQid": sum(1 for film in films if film.get("wikidataId")),
            "onVseebox": on_box,
        },
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(doc, ensure_ascii=False))
    print(json.dumps(doc["coverage"], indent=2))
    print("omissions", len(omissions))
    print("wrote", OUT, OUT.stat().st_size)


def stamp_availability(entries):
    """Mark each lineup row from the vSeeBox search. A miss is recorded only after a search."""
    by_match = {}
    if MATCHES.exists():
        for row in json.loads(MATCHES.read_text()).get("matches", []):
            by_match[row.get("filmId")] = row
    for entry in entries:
        row = by_match.get(entry["filmId"])
        if row and row.get("checked") and row.get("onVsee"):
            entry["availability"] = "on-vseebox"
        elif row and row.get("checked"):
            entry["availability"] = "not-on-vseebox"
        else:
            entry["availability"] = "unchecked"


def stamp_file():
    doc = json.loads(OUT.read_text())
    stamp_availability(doc["entries"])
    doc["coverage"]["onVseebox"] = sum(1 for row in doc["entries"] if row["availability"] == "on-vseebox")
    note = "availability is on-vseebox only after a watchonvseebox search hit. not-on-vseebox means the search ran and missed. unchecked means it has not been searched. The full lineup stays in the file either way."
    if note not in doc.get("notes", []):
        doc["notes"].append(note)
    OUT.write_text(json.dumps(doc, ensure_ascii=False))
    print("stamped", doc["coverage"]["onVseebox"], "on-vseebox entries of", len(doc["entries"]))


if __name__ == "__main__":
    import sys
    if "--stamp-only" in sys.argv:
        stamp_file()
    else:
        main()
