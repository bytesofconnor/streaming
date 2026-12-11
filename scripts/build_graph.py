#!/usr/bin/env python3
"""Build versioned history + geography JSON from Wikipedia categories and Wikidata.

Sources recorded on every tag:
  wikipedia-category, wikidata P2408, P840, P921, P136, P495, P17, P131, P1366.

Nothing is tagged because it "seems" right. Future sub-eras are applied only when a
category or a Wikidata year/period says so. Otherwise a future title stays in the
general Future bucket.

This is v1 JSON shaped like future Convex tables (stable Wikidata QIDs).
"""

from __future__ import annotations

import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "graph" / "graph.json"
UA = {"User-Agent": "vSeeBoxRemote/1.0 (history and geography research)"}
TODAY = 2026

# (wikipedia category, era id or None, geo hint or None)
# geo hint: ("setting"|"origin", iso2) or ("continent", continent_id) or ("region", region_id)
# or ("thematic", thematic_id) or ("historical-category", label)
CATS: list[tuple[str, str | None, tuple | None]] = [
    ("Films set in prehistory", "prehistoric", None),
    ("Films set in the Stone Age", "prehistoric", None),
    ("Films set in ancient Egypt", "ancient-egypt", None),
    ("Films set in ancient Greece", "ancient-greece", None),
    ("Films set in ancient Rome", "ancient-rome", None),
    ("Films set in ancient Israel", "biblical", None),
    ("Films set in ancient Mesopotamia", "ancient-world", None),
    ("Films set in ancient Persia", "ancient-world", None),
    ("Films set in the Middle Ages", "medieval", None),
    ("Films set in the Viking Age", "vikings", None),
    ("Television series set in the Viking Age", "vikings", None),
    ("Films set in feudal Japan", "feudal-japan", None),
    ("Films set in the Edo period", "feudal-japan", None),
    ("Films set in the Sengoku period", "feudal-japan", None),
    ("Films set in Imperial China", "imperial-china", None),
    ("Films set in the Qing dynasty", "imperial-china", None),
    ("Films set in the Ming dynasty", "imperial-china", None),
    ("Films set in the Tang dynasty", "imperial-china", None),
    ("Films about the Crusades", "crusades", None),
    ("Crusades films", "crusades", None),
    ("Films set in the Renaissance", "renaissance", None),
    ("Films set in Tudor England", "renaissance", None),
    # Pirate films is a genre category, not a period. Age of Exploration
    # comes only from a period or subject statement.
    ("Films about the Age of Discovery", "exploration", None),
    ("Age of Discovery films", "exploration", None),
    ("Films set in the European theatre of World War II", "ww2-europe", None),
    ("Films about the American Revolution", "american-revolution", None),
    ("Films set in the American Revolution", "american-revolution", None),
    ("Napoleonic Wars films", "napoleonic", None),
    ("Films set in the Victorian era", "victorian", None),
    ("Television series set in the Victorian era", "victorian", None),
    ("Films set in the American Old West", "wild-west", None),
    ("Films about the American Old West", "wild-west", None),
    ("American Civil War films", "civil-war", None),
    ("World War I films", "ww1", None),
    ("Films set in the 1920s", "roaring-20s", None),
    ("Great Depression films", "roaring-20s", None),
    ("World War II films", "ww2", None),
    ("Holocaust films", "holocaust", None),
    ("Pacific War films", "ww2-pacific", None),
    ("Films about the Korean War", "korean-war", None),
    ("Korean War films", "korean-war", None),
    ("Cold War films", "cold-war", None),
    ("Civil rights movement in film", "civil-rights", None),
    ("Films about the civil rights movement", "civil-rights", None),
    ("Vietnam War films", "vietnam", None),
    ("Films about the Space Race", "space-race", None),
    ("Films set in the 1970s", "seventies-eighties", None),
    ("Films set in the 1980s", "seventies-eighties", None),
    ("Gulf War films", "gulf-wars", None),
    ("Iraq War films", "gulf-wars", None),
    ("Films about the September 11 attacks", "war-on-terror", None),
    ("War on Terror films", "war-on-terror", None),
    ("Films about social media", "social-media", None),
    ("Films about artificial intelligence", "ai-era", None),
    ("Films about the dot-com bubble", "dot-com", None),
    # Silicon Valley and the personal-computer era are not category-wide.
    # fill_history.py requires a narrative period inside those years.
    ("Films about smartphones", "social-media", None),
    ("Films about computers", "technology", None),
    ("Films about the Internet", "technology", None),
    ("Films about computer programming", "technology", None),
    ("Post-apocalyptic films", "post-apocalyptic", None),
    ("Films about space colonization", "space-colonization", None),
    ("Films set in the 2030s", "near-future", None),
    ("Films set in the 2040s", "near-future", None),
    ("Films set in the 2050s", "near-future", None),
    ("Films set in the 2060s", "near-future", None),
    ("Films set in the 2070s", "near-future", None),
    ("Films set in the 22nd century", "far-future", None),
    ("Films set in the 23rd century", "far-future", None),
    ("Films set in the 24th century", "far-future", None),
    ("Films set in the far future", "distant-future", None),
    ("Films set in the future", "future", None),
    ("Films set on Mars", None, ("thematic", "mars")),
    ("Films set in outer space", None, ("thematic", "space")),
    ("Films set in Africa", None, ("continent", "africa")),
    ("Films set in Europe", None, ("continent", "europe")),
    ("Films set in Asia", None, ("continent", "asia")),
    ("Films set in the Roman Empire", None, ("historical", "Roman Empire")),
    ("Films set in the Soviet Union", None, ("historical", "Soviet Union")),
]

COUNTRY_CATS = [
    ("US", "United States", "American"),
    ("GB", "United Kingdom", "British"),
    ("FR", "France", "French"),
    ("DE", "Germany", "German"),
    ("IT", "Italy", "Italian"),
    ("ES", "Spain", "Spanish"),
    ("MX", "Mexico", "Mexican"),
    ("JP", "Japan", "Japanese"),
    ("CN", "China", "Chinese"),
    ("IN", "India", "Indian"),
    ("KR", "South Korea", "South Korean"),
    ("BR", "Brazil", "Brazilian"),
    ("AR", "Argentina", "Argentine"),
    ("RU", "Russia", "Russian"),
    ("CA", "Canada", "Canadian"),
    ("AU", "Australia", "Australian"),
    ("IE", "Ireland", "Irish"),
    ("SE", "Sweden", "Swedish"),
    ("NG", "Nigeria", "Nigerian"),
    ("ZA", "South Africa", "South African"),
    ("EG", "Egypt", "Egyptian"),
    ("TR", "Turkey", "Turkish"),
    ("IR", "Iran", "Iranian"),
    ("IL", "Israel", "Israeli"),
    ("PL", "Poland", "Polish"),
    ("GR", "Greece", "Greek"),
    ("NZ", "New Zealand", "New Zealand"),
    ("TH", "Thailand", "Thai"),
    ("ID", "Indonesia", "Indonesian"),
    ("PH", "Philippines", "Philippine"),
    ("VN", "Vietnam", "Vietnamese"),
    ("PK", "Pakistan", "Pakistani"),
    ("BD", "Bangladesh", "Bangladeshi"),
    ("CO", "Colombia", "Colombian"),
    ("CL", "Chile", "Chilean"),
    ("PE", "Peru", "Peruvian"),
    ("CU", "Cuba", "Cuban"),
    ("DK", "Denmark", "Danish"),
    ("NO", "Norway", "Norwegian"),
    ("FI", "Finland", "Finnish"),
    ("NL", "Netherlands", "Dutch"),
    ("BE", "Belgium", "Belgian"),
    ("AT", "Austria", "Austrian"),
    ("CH", "Switzerland", "Swiss"),
    ("PT", "Portugal", "Portuguese"),
    ("CZ", "Czech Republic", "Czech"),
    ("HU", "Hungary", "Hungarian"),
    ("RO", "Romania", "Romanian"),
    ("UA", "Ukraine", "Ukrainian"),
    ("MA", "Morocco", "Moroccan"),
    ("KE", "Kenya", "Kenyan"),
    ("GH", "Ghana", "Ghanaian"),
    ("SN", "Senegal", "Senegalese"),
    ("TW", "Taiwan", "Taiwanese"),
    ("HK", "Hong Kong", "Hong Kong"),
    ("BO", "Bolivia", "Bolivian"),
]

# ISO2 -> (continent, m49 subregion, extra region or None)
# UN M49 subregions. Nordics is an additional rollup the owner asked for,
# applied only to the five Nordic countries, not guessed from a film.
M49 = {
    "US": ("americas", "northern-america", None),
    "CA": ("americas", "northern-america", None),
    "MX": ("americas", "latin-america", "central-america"),
    "GT": ("americas", "latin-america", "central-america"),
    "CU": ("americas", "latin-america", "caribbean"),
    "DO": ("americas", "latin-america", "caribbean"),
    "HT": ("americas", "latin-america", "caribbean"),
    "JM": ("americas", "latin-america", "caribbean"),
    "BR": ("americas", "latin-america", "south-america"),
    "AR": ("americas", "latin-america", "south-america"),
    "CL": ("americas", "latin-america", "south-america"),
    "PE": ("americas", "latin-america", "south-america"),
    "CO": ("americas", "latin-america", "south-america"),
    "VE": ("americas", "latin-america", "south-america"),
    "UY": ("americas", "latin-america", "south-america"),
    "PY": ("americas", "latin-america", "south-america"),
    "BO": ("americas", "latin-america", "south-america"),
    "EC": ("americas", "latin-america", "south-america"),
    "GB": ("europe", "northern-europe", None),
    "IE": ("europe", "northern-europe", None),
    "IS": ("europe", "northern-europe", "nordics"),
    "NO": ("europe", "northern-europe", "nordics"),
    "SE": ("europe", "northern-europe", "nordics"),
    "DK": ("europe", "northern-europe", "nordics"),
    "FI": ("europe", "northern-europe", "nordics"),
    "EE": ("europe", "northern-europe", None),
    "LV": ("europe", "northern-europe", None),
    "LT": ("europe", "northern-europe", None),
    "FR": ("europe", "western-europe", None),
    "DE": ("europe", "western-europe", None),
    "NL": ("europe", "western-europe", None),
    "BE": ("europe", "western-europe", None),
    "AT": ("europe", "western-europe", None),
    "CH": ("europe", "western-europe", None),
    "LU": ("europe", "western-europe", None),
    "ES": ("europe", "southern-europe", None),
    "PT": ("europe", "southern-europe", None),
    "IT": ("europe", "southern-europe", None),
    "GR": ("europe", "southern-europe", None),
    "HR": ("europe", "southern-europe", None),
    "RS": ("europe", "southern-europe", None),
    "SI": ("europe", "southern-europe", None),
    "BA": ("europe", "southern-europe", None),
    "ME": ("europe", "southern-europe", None),
    "MK": ("europe", "southern-europe", None),
    "AL": ("europe", "southern-europe", None),
    "MT": ("europe", "southern-europe", None),
    "PL": ("europe", "eastern-europe", None),
    "CZ": ("europe", "eastern-europe", None),
    "SK": ("europe", "eastern-europe", None),
    "HU": ("europe", "eastern-europe", None),
    "RO": ("europe", "eastern-europe", None),
    "BG": ("europe", "eastern-europe", None),
    "UA": ("europe", "eastern-europe", None),
    "BY": ("europe", "eastern-europe", None),
    "MD": ("europe", "eastern-europe", None),
    "RU": ("europe", "eastern-europe", None),
    "JP": ("asia", "eastern-asia", None),
    "CN": ("asia", "eastern-asia", None),
    "KR": ("asia", "eastern-asia", None),
    "KP": ("asia", "eastern-asia", None),
    "MN": ("asia", "eastern-asia", None),
    "TW": ("asia", "eastern-asia", None),
    "HK": ("asia", "eastern-asia", None),
    "MO": ("asia", "eastern-asia", None),
    "VN": ("asia", "southeast-asia", None),
    "TH": ("asia", "southeast-asia", None),
    "ID": ("asia", "southeast-asia", None),
    "PH": ("asia", "southeast-asia", None),
    "MY": ("asia", "southeast-asia", None),
    "SG": ("asia", "southeast-asia", None),
    "KH": ("asia", "southeast-asia", None),
    "LA": ("asia", "southeast-asia", None),
    "MM": ("asia", "southeast-asia", None),
    "BN": ("asia", "southeast-asia", None),
    "TL": ("asia", "southeast-asia", None),
    "IN": ("asia", "southern-asia", None),
    "PK": ("asia", "southern-asia", None),
    "BD": ("asia", "southern-asia", None),
    "LK": ("asia", "southern-asia", None),
    "NP": ("asia", "southern-asia", None),
    "AF": ("asia", "southern-asia", None),
    "IR": ("asia", "southern-asia", None),
    "TR": ("asia", "western-asia", None),
    "IL": ("asia", "western-asia", None),
    "PS": ("asia", "western-asia", None),
    "SA": ("asia", "western-asia", None),
    "AE": ("asia", "western-asia", None),
    "QA": ("asia", "western-asia", None),
    "KW": ("asia", "western-asia", None),
    "IQ": ("asia", "western-asia", None),
    "SY": ("asia", "western-asia", None),
    "JO": ("asia", "western-asia", None),
    "LB": ("asia", "western-asia", None),
    "YE": ("asia", "western-asia", None),
    "OM": ("asia", "western-asia", None),
    "BH": ("asia", "western-asia", None),
    "KZ": ("asia", "central-asia", None),
    "UZ": ("asia", "central-asia", None),
    "EG": ("africa", "northern-africa", None),
    "MA": ("africa", "northern-africa", None),
    "DZ": ("africa", "northern-africa", None),
    "TN": ("africa", "northern-africa", None),
    "LY": ("africa", "northern-africa", None),
    "SD": ("africa", "northern-africa", None),
    "NG": ("africa", "western-africa", None),
    "GH": ("africa", "western-africa", None),
    "SN": ("africa", "western-africa", None),
    "CI": ("africa", "western-africa", None),
    "ML": ("africa", "western-africa", None),
    "BF": ("africa", "western-africa", None),
    "NE": ("africa", "western-africa", None),
    "GN": ("africa", "western-africa", None),
    "BJ": ("africa", "western-africa", None),
    "TG": ("africa", "western-africa", None),
    "SL": ("africa", "western-africa", None),
    "LR": ("africa", "western-africa", None),
    "KE": ("africa", "eastern-africa", None),
    "ET": ("africa", "eastern-africa", None),
    "TZ": ("africa", "eastern-africa", None),
    "UG": ("africa", "eastern-africa", None),
    "RW": ("africa", "eastern-africa", None),
    "SO": ("africa", "eastern-africa", None),
    "ZA": ("africa", "southern-africa", None),
    "BW": ("africa", "southern-africa", None),
    "NA": ("africa", "southern-africa", None),
    "ZW": ("africa", "southern-africa", None),
    "MZ": ("africa", "eastern-africa", None),
    "AO": ("africa", "middle-africa", None),
    "CD": ("africa", "middle-africa", None),
    "CG": ("africa", "middle-africa", None),
    "CM": ("africa", "middle-africa", None),
    "GA": ("africa", "middle-africa", None),
    "AU": ("oceania", "australia-nz", None),
    "NZ": ("oceania", "australia-nz", None),
    "FJ": ("oceania", "melanesia", None),
    "PG": ("oceania", "melanesia", None),
    "WS": ("oceania", "polynesia", None),
}

ISO_NAME = {iso: name for iso, name, _adj in COUNTRY_CATS}
ISO_NAME.update({
    "IS": "Iceland", "EE": "Estonia", "LV": "Latvia", "LT": "Lithuania",
    "LU": "Luxembourg", "HR": "Croatia", "RS": "Serbia", "SI": "Slovenia",
    "BA": "Bosnia and Herzegovina", "ME": "Montenegro", "MK": "North Macedonia",
    "AL": "Albania", "MT": "Malta", "SK": "Slovakia", "BG": "Bulgaria",
    "BY": "Belarus", "MD": "Moldova", "KP": "North Korea", "MN": "Mongolia",
    "MO": "Macau", "MY": "Malaysia", "SG": "Singapore", "KH": "Cambodia",
    "LA": "Laos", "MM": "Myanmar", "BN": "Brunei", "TL": "Timor-Leste",
    "LK": "Sri Lanka", "NP": "Nepal", "AF": "Afghanistan", "PS": "Palestine",
    "SA": "Saudi Arabia", "AE": "United Arab Emirates", "QA": "Qatar",
    "KW": "Kuwait", "IQ": "Iraq", "SY": "Syria", "JO": "Jordan", "LB": "Lebanon",
    "YE": "Yemen", "OM": "Oman", "BH": "Bahrain", "KZ": "Kazakhstan",
    "UZ": "Uzbekistan", "DZ": "Algeria", "TN": "Tunisia", "LY": "Libya",
    "SD": "Sudan", "CI": "Côte d'Ivoire", "ML": "Mali", "BF": "Burkina Faso",
    "NE": "Niger", "GN": "Guinea", "BJ": "Benin", "TG": "Togo", "SL": "Sierra Leone",
    "LR": "Liberia", "ET": "Ethiopia", "TZ": "Tanzania", "UG": "Uganda",
    "RW": "Rwanda", "SO": "Somalia", "BW": "Botswana", "NA": "Namibia",
    "ZW": "Zimbabwe", "MZ": "Mozambique", "AO": "Angola", "CD": "DR Congo",
    "CG": "Congo", "CM": "Cameroon", "GA": "Gabon", "FJ": "Fiji",
    "PG": "Papua New Guinea", "WS": "Samoa", "GT": "Guatemala", "DO": "Dominican Republic",
    "HT": "Haiti", "JM": "Jamaica", "VE": "Venezuela", "UY": "Uruguay",
    "PY": "Paraguay", "EC": "Ecuador",
})

PLACES = [
    {"id": "africa", "name": "Africa", "level": "continent", "parentId": None},
    {"id": "americas", "name": "Americas", "level": "continent", "parentId": None},
    {"id": "asia", "name": "Asia", "level": "continent", "parentId": None},
    {"id": "europe", "name": "Europe", "level": "continent", "parentId": None},
    {"id": "oceania", "name": "Oceania", "level": "continent", "parentId": None},
    {"id": "northern-africa", "name": "Northern Africa", "level": "region", "parentId": "africa"},
    {"id": "western-africa", "name": "West Africa", "level": "region", "parentId": "africa"},
    {"id": "eastern-africa", "name": "Eastern Africa", "level": "region", "parentId": "africa"},
    {"id": "middle-africa", "name": "Middle Africa", "level": "region", "parentId": "africa"},
    {"id": "southern-africa", "name": "Southern Africa", "level": "region", "parentId": "africa"},
    {"id": "northern-america", "name": "Northern America", "level": "region", "parentId": "americas"},
    {"id": "latin-america", "name": "Latin America & Caribbean", "level": "region", "parentId": "americas"},
    {"id": "central-america", "name": "Central America", "level": "region", "parentId": "latin-america"},
    {"id": "caribbean", "name": "Caribbean", "level": "region", "parentId": "latin-america"},
    {"id": "south-america", "name": "South America", "level": "region", "parentId": "latin-america"},
    {"id": "eastern-asia", "name": "Eastern Asia", "level": "region", "parentId": "asia"},
    {"id": "southeast-asia", "name": "Southeast Asia", "level": "region", "parentId": "asia"},
    {"id": "southern-asia", "name": "Southern Asia", "level": "region", "parentId": "asia"},
    {"id": "western-asia", "name": "Middle East (Western Asia)", "level": "region", "parentId": "asia"},
    {"id": "central-asia", "name": "Central Asia", "level": "region", "parentId": "asia"},
    {"id": "northern-europe", "name": "Northern Europe", "level": "region", "parentId": "europe"},
    {"id": "nordics", "name": "Nordics", "level": "region", "parentId": "northern-europe"},
    {"id": "western-europe", "name": "Western Europe", "level": "region", "parentId": "europe"},
    {"id": "southern-europe", "name": "Southern Europe", "level": "region", "parentId": "europe"},
    {"id": "eastern-europe", "name": "Eastern Europe", "level": "region", "parentId": "europe"},
    {"id": "australia-nz", "name": "Australia and New Zealand", "level": "region", "parentId": "oceania"},
    {"id": "melanesia", "name": "Melanesia", "level": "region", "parentId": "oceania"},
    {"id": "polynesia", "name": "Polynesia", "level": "region", "parentId": "oceania"},
    {"id": "earth", "name": "Earth", "level": "thematic", "parentId": None},
    {"id": "mars", "name": "Mars", "level": "thematic", "parentId": None},
    {"id": "space", "name": "Space", "level": "thematic", "parentId": None},
    {"id": "other-worlds", "name": "Other worlds", "level": "thematic", "parentId": None},
]

ERAS = [
    {"id": "prehistoric", "name": "Prehistoric", "start": -10000, "end": -3000, "parentId": None},
    {"id": "ancient-world", "name": "Ancient World", "start": -3100, "end": 500, "parentId": None},
    {"id": "ancient-egypt", "name": "Ancient Egypt", "start": -3100, "end": -30, "parentId": "ancient-world"},
    {"id": "ancient-greece", "name": "Ancient Greece", "start": -800, "end": -146, "parentId": "ancient-world"},
    {"id": "ancient-rome", "name": "Ancient Rome", "start": -753, "end": 476, "parentId": "ancient-world"},
    {"id": "biblical", "name": "Biblical era", "start": -1200, "end": 100, "parentId": None},
    {"id": "medieval", "name": "Medieval Europe", "start": 500, "end": 1500, "parentId": None},
    {"id": "vikings", "name": "Vikings", "start": 793, "end": 1066, "parentId": "medieval"},
    {"id": "feudal-japan", "name": "Feudal Japan and Samurai", "start": 1185, "end": 1868, "parentId": None},
    {"id": "imperial-china", "name": "Imperial China", "start": -221, "end": 1912, "parentId": None},
    {"id": "crusades", "name": "The Crusades", "start": 1095, "end": 1291, "parentId": "medieval"},
    {"id": "renaissance", "name": "Renaissance and Tudor", "start": 1400, "end": 1603, "parentId": None},
    {"id": "exploration", "name": "Age of Exploration and Pirates", "start": 1415, "end": 1800, "parentId": None},
    {"id": "american-revolution", "name": "American Revolution", "start": 1765, "end": 1783, "parentId": None},
    {"id": "napoleonic", "name": "Napoleonic", "start": 1799, "end": 1815, "parentId": None},
    {"id": "victorian", "name": "Victorian and Industrial", "start": 1837, "end": 1901, "parentId": None},
    {"id": "wild-west", "name": "Wild West", "start": 1865, "end": 1895, "parentId": None},
    {"id": "civil-war", "name": "American Civil War", "start": 1861, "end": 1865, "parentId": None},
    {"id": "twentieth", "name": "20th century", "start": 1901, "end": 2000, "parentId": None},
    {"id": "ww1", "name": "World War I", "start": 1914, "end": 1918, "parentId": "twentieth"},
    {"id": "roaring-20s", "name": "Roaring 20s and Depression", "start": 1920, "end": 1939, "parentId": "twentieth"},
    {"id": "ww2", "name": "World War II", "start": 1939, "end": 1945, "parentId": "twentieth"},
    {"id": "holocaust", "name": "Holocaust", "start": 1933, "end": 1945, "parentId": "ww2"},
    {"id": "ww2-pacific", "name": "WW2 Pacific", "start": 1937, "end": 1945, "parentId": "ww2"},
    {"id": "ww2-europe", "name": "WW2 European theater", "start": 1939, "end": 1945, "parentId": "ww2"},
    {"id": "korean-war", "name": "Korean War", "start": 1950, "end": 1953, "parentId": "twentieth"},
    {"id": "cold-war", "name": "Cold War", "start": 1947, "end": 1991, "parentId": "twentieth"},
    {"id": "civil-rights", "name": "Civil Rights era", "start": 1954, "end": 1968, "parentId": "twentieth"},
    {"id": "vietnam", "name": "Vietnam War", "start": 1955, "end": 1975, "parentId": "twentieth"},
    {"id": "space-race", "name": "Space Race", "start": 1957, "end": 1975, "parentId": "twentieth"},
    {"id": "seventies-eighties", "name": "The 70s and 80s", "start": 1970, "end": 1989, "parentId": "twentieth"},
    {"id": "gulf-wars", "name": "Gulf War, Iraq, and Afghanistan", "start": 1990, "end": 2021, "parentId": None},
    {"id": "war-on-terror", "name": "9/11 and the War on Terror", "start": 2001, "end": 2021, "parentId": None},
    {"id": "technology", "name": "Technology", "start": 1970, "end": 2026, "parentId": None},
    {"id": "silicon-valley", "name": "Early Silicon Valley", "start": 1970, "end": 1989, "parentId": "technology"},
    {"id": "pc-internet", "name": "Personal computer and the 90s internet", "start": 1975, "end": 1999, "parentId": "technology"},
    {"id": "dot-com", "name": "Dot-com era", "start": 1995, "end": 2001, "parentId": "technology"},
    {"id": "social-media", "name": "Social media and smartphones", "start": 2004, "end": 2019, "parentId": "technology"},
    {"id": "ai-era", "name": "AI era", "start": 2020, "end": 2026, "parentId": "technology"},
    {"id": "future", "name": "Future", "start": 2027, "end": 100000, "parentId": None},
    {"id": "near-future", "name": "Near future", "start": 2027, "end": 2076, "parentId": "future"},
    {"id": "far-future", "name": "Far future", "start": 2077, "end": 2999, "parentId": "future"},
    {"id": "space-colonization", "name": "Space colonization", "start": 2027, "end": 100000, "parentId": "future"},
    {"id": "post-apocalyptic", "name": "Post-apocalyptic", "start": 2027, "end": 100000, "parentId": "future"},
    {"id": "distant-future", "name": "Distant or cosmic future", "start": 3000, "end": 100000, "parentId": "future"},
]

SPECIFIC_FUTURE = {"near-future", "far-future", "space-colonization", "post-apocalyptic", "distant-future"}
SPECIFIC_TECH = {"silicon-valley", "pc-internet", "dot-com", "social-media", "ai-era"}
FUTURE_PARENT = {"future"}
TECH_PARENT = {"technology"}

P921_EXACT = {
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
}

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
}

COUNTRY_Q = "Q6256"
CONTINENT_Q = "Q5107"
HIST_Q = {"Q3024240", "Q48349", "Q28171280", "Q11514315", "Q7275"}  # historical country, empire, former administrative, historical region, country? country is Q6256


HTTP_CACHE = Path("/tmp/vsee-http")


def get(url: str):
    import hashlib
    HTTP_CACHE.mkdir(parents=True, exist_ok=True)
    path = HTTP_CACHE / (hashlib.sha256(url.encode()).hexdigest() + ".json")
    if path.exists() and path.stat().st_size > 2:
        return json.loads(path.read_text())
    delay = 8
    last = None
    for attempt in range(5):
        req = urllib.request.Request(url, headers=UA)
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                data = json.loads(r.read().decode())
            path.write_text(json.dumps(data))
            time.sleep(0.4)
            return data
        except urllib.error.HTTPError as e:
            last = e
            if e.code not in (429, 503, 502):
                raise
            time.sleep(delay)
            delay = min(delay * 2, 45)
        except Exception as e:
            last = e
            time.sleep(delay)
            delay = min(delay * 2, 45)
    raise last


def wiki(params: dict):
    params = {"format": "json", **params}
    return get("https://en.wikipedia.org/w/api.php?" + urllib.parse.urlencode(params))


def wd(params: dict):
    params = {"format": "json", **params}
    return get("https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode(params))


CAT_CACHE = Path("/tmp/vsee-wiki-cats")


def category_members(title: str, limit: int = 80) -> list[str]:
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
        }
        params.update(cont)
        try:
            data = wiki(params)
        except Exception as e:
            print(" cat fail", title, e)
            return pages
        if "error" in data:
            return pages
        for m in data.get("query", {}).get("categorymembers", []):
            pages.append(m["title"])
        cont = data.get("continue") or {}
        if not cont:
            break
        time.sleep(0.2)
    pages = pages[:limit]
    if pages:
        cache.write_text(json.dumps(pages))
    return pages


def claim_ids(entity: dict, prop: str) -> list[str]:
    out = []
    for c in entity.get("claims", {}).get(prop, []):
        val = c.get("mainsnak", {}).get("datavalue", {}).get("value")
        if isinstance(val, dict) and val.get("id"):
            out.append(val["id"])
    return out


def claim_time_year(entity: dict, prop: str) -> list[int]:
    years = []
    for c in entity.get("claims", {}).get(prop, []):
        val = c.get("mainsnak", {}).get("datavalue", {}).get("value")
        if isinstance(val, dict) and val.get("time"):
            m = re.search(r"([+-]?\d+)", val["time"])
            if m:
                years.append(int(m.group(1)))
        for qual in c.get("qualifiers", {}).get("P585", []) + c.get("qualifiers", {}).get("P580", []):
            qv = qual.get("datavalue", {}).get("value", {})
            if isinstance(qv, dict) and qv.get("time"):
                m = re.search(r"([+-]?\d+)", qv["time"])
                if m:
                    years.append(int(m.group(1)))
    return years


def p31(entity: dict) -> set[str]:
    return set(claim_ids(entity, "P31"))


def year_from_time_claims(entity: dict) -> int | None:
    years = claim_time_year(entity, "P580") + claim_time_year(entity, "P582") + claim_time_year(entity, "P585")
    return years[0] if years else None


def future_bucket(year: int) -> str:
    if year < 2027:
        return ""
    if year <= TODAY + 50:
        return "near-future"
    if year < 3000:
        return "far-future"
    return "distant-future"


def main():
    keep_iso = {
        "US", "GB", "FR", "DE", "IT", "ES", "MX", "JP", "KR", "IN",
        "BR", "IE", "NG", "CN", "AU", "CA", "SE", "AR", "ZA", "EG",
    }
    for iso, name, adj in COUNTRY_CATS:
        if iso not in keep_iso:
            continue
        CATS.append((f"Films set in {name}", None, ("setting", iso)))
        CATS.append((f"{adj} films", None, ("origin", iso)))

    # title -> record
    titles: dict[str, dict] = {}
    # provisional tags before qid: list of (page title, era, geo, source)
    seeds: list[tuple[str, str | None, tuple | None, str]] = []
    missing_cats = []

    for cat, era, geo in CATS:
        pages = category_members(cat, 70 if geo and geo[0] in ("setting", "origin") else 100)
        print(f"cat {cat}: {len(pages)}")
        if not pages:
            missing_cats.append(cat)
            continue
        src = f"wikipedia-category:{cat}"
        for page in pages:
            low = page.casefold()
            if low.startswith(("list of ", "lists of ", "timeline of ", "portrayal of ", "index of ", "outline of ")):
                continue
            seeds.append((page, era, geo, src))

    # resolve QIDs
    page_q: dict[str, str] = {}
    unique_pages = sorted({s[0] for s in seeds})
    print("unique pages", len(unique_pages))
    for i in range(0, len(unique_pages), 40):
        chunk = unique_pages[i : i + 40]
        data = wiki({
            "action": "query",
            "prop": "pageprops",
            "ppprop": "wikibase_item",
            "redirects": "1",
            "titles": "|".join(chunk),
        })
        for p in data.get("query", {}).get("pages", {}).values():
            q = (p.get("pageprops") or {}).get("wikibase_item")
            if q:
                page_q[p["title"]] = q
        for redirect in data.get("query", {}).get("redirects", []):
            target = page_q.get(redirect.get("to"))
            if target and redirect.get("from"):
                page_q[redirect["from"]] = target
        time.sleep(0.05)
    print("resolved qids", len(page_q))

    qids = sorted(set(page_q.values()))
    entities: dict[str, dict] = {}
    for i in range(0, len(qids), 40):
        chunk = qids[i : i + 40]
        data = wd({
            "action": "wbgetentities",
            "ids": "|".join(chunk),
            "props": "claims|labels|aliases",
            "languages": "en",
        })
        entities.update(data.get("entities", {}))
        time.sleep(0.08)
        if i % 400 == 0:
            print(" entities", i)

    def label_of(q: str) -> str:
        ent = entities.get(q) or {}
        return ((ent.get("labels") or {}).get("en") or {}).get("value") or q

    def alt_titles(ent: dict, primary: str) -> list[str]:
        alts = []
        for lang, lab in (ent.get("labels") or {}).items():
            v = lab.get("value")
            if v and v != primary:
                alts.append(v)
        for lang, arr in (ent.get("aliases") or {}).items():
            for a in arr:
                if a.get("value"):
                    alts.append(a["value"])
        # unique, cap
        seen = set()
        out = []
        for a in alts:
            k = a.casefold()
            if k in seen or k == primary.casefold():
                continue
            seen.add(k)
            out.append(a)
            if len(out) >= 12:
                break
        return out

    # place ids referenced
    place_ids: set[str] = set()
    for p in PLACES:
        place_ids.add(p["id"])

    def ensure_country(iso: str):
        if iso not in M49 and iso not in ISO_NAME:
            return
        pid = f"country:{iso}"
        if pid in place_ids:
            return
        place_ids.add(pid)
        continent, region, extra = M49.get(iso, ("americas", "latin-america", None)) if iso in M49 else (None, None, None)
        if iso not in M49:
            return
        PLACES.append({
            "id": pid,
            "name": ISO_NAME.get(iso, iso),
            "level": "country",
            "parentId": extra or region,
            "iso2": iso,
        })

    for iso in M49:
        ensure_country(iso)

    era_tags = []  # dicts
    geo_tags = []
    seen_era = set()
    seen_geo = set()

    def add_era(qid: str, era: str, source: str):
        if not era:
            return
        key = (qid, era, source)
        if key in seen_era:
            return
        seen_era.add(key)
        era_tags.append({"titleId": qid, "eraId": era, "source": source})

    def add_geo(qid: str, place: str, role: str, source: str, note: str | None = None):
        key = (qid, place, role, source, note or "")
        if key in seen_geo:
            return
        seen_geo.add(key)
        geo_tags.append({
            "titleId": qid,
            "placeId": place,
            "role": role,
            "source": source,
            "note": note,
        })

    # collect extra entities: places and periods
    extra_ids: set[str] = set()
    for q, ent in entities.items():
        if ent.get("type") != "item":
            continue
        for prop in ("P2408", "P840", "P921", "P136", "P495"):
            extra_ids.update(claim_ids(ent, prop))
    extra_ids -= set(entities)
    extra_ids = {i for i in extra_ids if i.startswith("Q")}
    print("extra entities", len(extra_ids))
    extra_list = sorted(extra_ids)
    for i in range(0, len(extra_list), 40):
        data = wd({
            "action": "wbgetentities",
            "ids": "|".join(extra_list[i : i + 40]),
            "props": "claims|labels",
            "languages": "en",
        })
        entities.update(data.get("entities", {}))
        time.sleep(0.08)

    # another hop for P17 / P131 / P1366 of places
    hop: set[str] = set()
    for q in extra_list:
        ent = entities.get(q) or {}
        hop.update(claim_ids(ent, "P17"))
        hop.update(claim_ids(ent, "P131"))
        hop.update(claim_ids(ent, "P1366"))
    hop -= set(entities)
    hop = {i for i in hop if i.startswith("Q")}
    print("hop", len(hop))
    hop_list = sorted(hop)
    for i in range(0, len(hop_list), 40):
        data = wd({
            "action": "wbgetentities",
            "ids": "|".join(hop_list[i : i + 40]),
            "props": "claims|labels",
            "languages": "en",
        })
        entities.update(data.get("entities", {}))
        time.sleep(0.08)

    def iso_of_country(ent: dict) -> str | None:
        for c in ent.get("claims", {}).get("P297", []):
            val = c.get("mainsnak", {}).get("datavalue", {}).get("value")
            if isinstance(val, str) and len(val) == 2:
                return val.upper()
        return None

    def as_country_iso(qid: str) -> str | None:
        ent = entities.get(qid) or {}
        types = p31(ent)
        if COUNTRY_Q in types or "Q3624078" in types:  # country or sovereign state
            return iso_of_country(ent)
        iso = iso_of_country(ent)
        if iso and iso in M49 and not (types & HIST_Q) and (COUNTRY_Q in types or "Q3624078" in types):
            return iso
        return None

    def historical_place(lab: str, why: str) -> tuple[str, str]:
        hid = "historical:" + re.sub(r"[^a-z0-9]+", "-", lab.casefold()).strip("-")
        if hid not in place_ids:
            place_ids.add(hid)
            PLACES.append({
                "id": hid,
                "name": lab or hid,
                "level": "historical",
                "parentId": None,
                "note": why,
            })
        return (hid, f"Historical state: {lab}")

    def resolve_setting(place_q: str, depth: int = 0) -> list[tuple[str, str | None]]:
        """Return list of (placeId, note). note set when a historical state was mapped via P1366."""
        if depth > 4:
            return []
        ent = entities.get(place_q) or {}
        lab = label_of(place_q)
        types = p31(ent)
        results = []
        low = lab.casefold()
        if low in {"mars", "planet mars"} or place_q == "Q111":
            return [("mars", None)]
        if low in {"outer space", "space"} or place_q in {"Q2775969", "Q1070372"}:
            return [("space", None)]
        if low == "earth":
            return [("earth", None)]
        if CONTINENT_Q in types:
            mapping = {
                "africa": "africa",
                "europe": "europe",
                "asia": "asia",
                "north america": "americas",
                "south america": "americas",
                "oceania": "oceania",
                "australia": "oceania",
            }
            pid = mapping.get(low)
            if pid:
                return [(pid, None)]
            return []
        # region labels that match our M49 names exactly
        region_alias = {
            "west africa": "western-africa",
            "western africa": "western-africa",
            "southeast asia": "southeast-asia",
            "south-eastern asia": "southeast-asia",
            "middle east": "western-asia",
            "latin america": "latin-america",
            "caribbean": "caribbean",
            "scandinavia": "nordics",
            "nordic countries": "nordics",
            "oceania": "oceania",
        }
        if low in region_alias:
            return [(region_alias[low], None)]

        historical = bool(types & HIST_Q)
        iso = as_country_iso(place_q)
        if iso and not historical:
            ensure_country(iso)
            return [(f"country:{iso}", None)]

        if historical:
            successors = []
            for sid in claim_ids(ent, "P1366"):
                siso = as_country_iso(sid)
                if siso and siso not in successors:
                    successors.append(siso)
            # One successor is a real Wikidata mapping. Several successors
            # (the Soviet Union, the Roman Empire) are not a license to tag
            # every modern country.
            if len(successors) == 1:
                ensure_country(successors[0])
                return [(f"country:{successors[0]}", f"Historical state: {lab}")]
            return [historical_place(lab, "Wikidata lists more than one successor, or none")]

        for parent in claim_ids(ent, "P17") + claim_ids(ent, "P131"):
            results.extend(resolve_setting(parent, depth + 1))
        seen = set()
        out = []
        for item in results:
            if item[0] in seen:
                continue
            seen.add(item[0])
            out.append(item)
        countries = [item for item in out if str(item[0]).startswith("country:")]
        if len(countries) > 1:
            return [historical_place(lab, "This place resolved to more than one country")]
        return out

    # build titles and category seeds
    pages_for_q = defaultdict(list)
    for page, q in page_q.items():
        pages_for_q[q].append(page)

    for page, era, geo, src in seeds:
        q = page_q.get(page)
        if not q or q not in entities or entities[q].get("type") != "item":
            continue
        ent = entities[q]
        # skip non-films: require P31 film-ish or just accept category members that are items
        name = label_of(q) if label_of(q) != q else page
        year = None
        ys = claim_time_year(ent, "P577")
        if ys:
            year = ys[0]
        imdb = None
        for c in ent.get("claims", {}).get("P345", []):
            val = c.get("mainsnak", {}).get("datavalue", {}).get("value")
            if isinstance(val, str) and val.startswith("tt"):
                imdb = val
                break
        if q not in titles:
            titles[q] = {
                "id": q,
                "wikidataId": q,
                "imdbId": imdb,
                "title": name,
                "year": year,
                "altTitles": alt_titles(ent, name),
                "type": "movie",
            }
        elif imdb and not titles[q].get("imdbId"):
            titles[q]["imdbId"] = imdb
        if era:
            add_era(q, era, src)
        if geo:
            kind = geo[0]
            if kind == "setting":
                ensure_country(geo[1])
                add_geo(q, f"country:{geo[1]}", "setting", src, None)
            elif kind == "origin":
                ensure_country(geo[1])
                add_geo(q, f"country:{geo[1]}", "origin", src, None)
            elif kind == "continent":
                add_geo(q, geo[1], "setting", src, None)
            elif kind == "thematic":
                add_geo(q, geo[1], "setting", src, None)
            elif kind == "historical":
                slug = re.sub(r"[^a-z0-9]+", "-", geo[1].casefold()).strip("-")
                hid = "historical:" + slug
                if hid not in place_ids:
                    place_ids.add(hid)
                    PLACES.append({
                        "id": hid,
                        "name": geo[1],
                        "level": "historical",
                        "parentId": None,
                        "note": "From a Wikipedia category. Modern countries are added only when Wikidata P1366 links them.",
                    })
                add_geo(q, hid, "setting", src, f"Historical state: {geo[1]}")

    def resolve_setting_by_label(label: str):
        return None

    # Wikidata claims on each title
    for q, ent in list(entities.items()):
        if q not in titles:
            continue
        # P2408 set in period
        for pid in claim_ids(ent, "P2408"):
            lab = label_of(pid).casefold().strip()
            src = f"wikidata:P2408:{pid}"
            mapped = PERIOD_LABEL.get(lab)
            if mapped:
                add_era(q, mapped, src)
                continue
            pent = entities.get(pid) or {}
            y = year_from_time_claims(pent)
            # also qualifier years on the statement are already not per-id here; use target dates
            if y and y >= 2027:
                bucket = future_bucket(y)
                if bucket:
                    add_era(q, bucket, src + f":year:{y}")
            elif "22nd century" in lab or "23rd century" in lab or "24th century" in lab:
                add_era(q, "far-future", src)
            elif "far future" in lab or "distant future" in lab:
                add_era(q, "distant-future", src)
            elif lab in {"future", "the future"}:
                add_era(q, "future", src)
            # century labels with explicit numbers
            m = re.search(r"(\d{3,4})", lab)
            if m and not mapped:
                num = int(m.group(1))
                if "century" in lab and num >= 22:
                    add_era(q, "far-future" if num < 30 else "distant-future", src)
                elif num >= 2030 and num <= 2070:
                    add_era(q, "near-future", src)
                elif num >= 2100:
                    add_era(q, "far-future" if num < 3000 else "distant-future", src)

        for sid in claim_ids(ent, "P921"):
            lab = label_of(sid).casefold().strip()
            era = P921_EXACT.get(lab)
            if era:
                add_era(q, era, f"wikidata:P921:{sid}")

        for gid in claim_ids(ent, "P136"):
            lab = label_of(gid).casefold()
            if "post-apocalyptic" in lab or "postapocalyptic" in lab:
                add_era(q, "post-apocalyptic", f"wikidata:P136:{gid}")

        for oid in claim_ids(ent, "P495"):
            for place, note in resolve_setting(oid):
                if place.startswith("country:") or place in {"africa", "europe", "asia", "americas", "oceania"}:
                    add_geo(q, place, "origin", f"wikidata:P495:{oid}", note)

        for lid in claim_ids(ent, "P840"):
            for place, note in resolve_setting(lid):
                add_geo(q, place, "setting", f"wikidata:P840:{lid}", note)

    # Drop general future/technology when a specific child source exists
    by_title_eras = defaultdict(set)
    for t in era_tags:
        by_title_eras[t["titleId"]].add(t["eraId"])
    filtered = []
    for t in era_tags:
        eras = by_title_eras[t["titleId"]]
        if t["eraId"] == "future" and eras & SPECIFIC_FUTURE:
            continue
        if t["eraId"] == "technology" and eras & SPECIFIC_TECH:
            continue
        filtered.append(t)
    era_tags = filtered

    # coverage
    era_counts = defaultdict(set)
    for t in era_tags:
        era_counts[t["eraId"]].add(t["titleId"])
    country_counts = defaultdict(set)
    for g in geo_tags:
        if g["placeId"].startswith("country:"):
            country_counts[g["placeId"]].add(g["titleId"])
    n1 = sum(1 for s in country_counts.values() if len(s) >= 1)
    n10 = sum(1 for s in country_counts.values() if len(s) >= 10)
    n50 = sum(1 for s in country_counts.values() if len(s) >= 50)

    coverage = {
        "titles": len(titles),
        "eraTags": len(era_tags),
        "geoTags": len(geo_tags),
        "countriesWith1": n1,
        "countriesWith10": n10,
        "countriesWith50": n50,
        "perEra": {k: len(v) for k, v in sorted(era_counts.items(), key=lambda kv: -len(kv[1]))},
        "missingCategories": missing_cats,
        "countryCounts": {k: len(v) for k, v in sorted(country_counts.items(), key=lambda kv: -len(kv[1]))},
    }
    print(json.dumps({k: coverage[k] for k in coverage if k != "countryCounts"}, indent=2)[:4000])

    doc = {
        "version": 1,
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "todayYear": TODAY,
        "notes": [
            "Tags come from Wikipedia categories and Wikidata P2408, P840, P921, P136, P495, P17, P131, and P1366.",
            "A future sub-era is applied only when a category or a Wikidata year/period supports it. Other future titles stay in Future.",
            "Historical states map onto modern countries only through Wikidata P1366 (replaced by). Otherwise they stay as historical places.",
            "Continent and UN M49 region rows are rollups of countries, plus direct tags when a narrative location is itself a continent or region.",
            "Nordics is an additional rollup of Denmark, Finland, Iceland, Norway, and Sweden under Northern Europe.",
        ],
        "eras": ERAS,
        "places": PLACES,
        "titles": list(titles.values()),
        "eraTags": era_tags,
        "geoTags": geo_tags,
        "coverage": coverage,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(doc, ensure_ascii=False))
    print("wrote", OUT, "bytes", OUT.stat().st_size)


if __name__ == "__main__":
    main()
