"""Sources that may place a film or series in an era.

A category is listed only when its name says the work is set in that period
or about that historical subject. Genre categories are not sources: Viking
films, Samurai films, Western films, Pirate films, Biblical films.

Wikidata anchors are checked when the script runs. The label has to match,
and the item's start, end, or point in time has to overlap the era. A wrong
QID is skipped. Future buckets are not in this list; those stay on the
categories and year statements build_graph.py already records.
"""

from __future__ import annotations

# (English Wikipedia category title, era id)
CATEGORIES: list[tuple[str, str]] = [
    ("Films set in the Viking Age", "vikings"),
    ("Television series set in the Viking Age", "vikings"),
    ("Crusades films", "crusades"),
    ("Films about the Crusades", "crusades"),
    ("Films set during the Crusades", "crusades"),
    ("Films about the American Revolution", "american-revolution"),
    ("Films set in the American Revolution", "american-revolution"),
    ("Television series about the American Revolution", "american-revolution"),
    ("American Revolutionary War films", "american-revolution"),
    ("Films about the Space Race", "space-race"),
    ("Films about the Apollo program", "space-race"),
    ("Films set in ancient Mesopotamia", "ancient-world"),
    ("Films set in ancient Persia", "ancient-world"),
    ("Films set in ancient Israel", "biblical"),
    ("Films set in the Victorian era", "victorian"),
    ("Television series set in the Victorian era", "victorian"),
    ("Films set in the American Old West", "wild-west"),
    ("Films set in the Wild West", "wild-west"),
    ("Films about the American Old West", "wild-west"),
    ("Age of Discovery films", "exploration"),
    ("Films about the Age of Discovery", "exploration"),
    ("Films set in the Age of Discovery", "exploration"),
    ("Films set in Imperial China", "imperial-china"),
    ("Films set in the Qing dynasty", "imperial-china"),
    ("Films set in the Ming dynasty", "imperial-china"),
    ("Films set in the Tang dynasty", "imperial-china"),
    ("Films set in the Han dynasty", "imperial-china"),
    ("Films set in the Song dynasty", "imperial-china"),
    ("Films set in the Edo period", "feudal-japan"),
    ("Films set in the Sengoku period", "feudal-japan"),
    ("European theatre of World War II films", "ww2-europe"),
    ("Films set in the European theatre of World War II", "ww2-europe"),
    ("Films about the dot-com bubble", "dot-com"),
    ("Films about space colonization", "space-colonization"),
    ("Films set in the Stone Age", "prehistoric"),
    ("Films set in prehistory", "prehistoric"),
    ("Films set in ancient Egypt", "ancient-egypt"),
    ("Films set in ancient Greece", "ancient-greece"),
    ("Films set in ancient Rome", "ancient-rome"),
    ("Films set in the Middle Ages", "medieval"),
    ("Films set in feudal Japan", "feudal-japan"),
    ("Films set in Tudor England", "renaissance"),
    ("Films set in the Renaissance", "renaissance"),
    ("Napoleonic Wars films", "napoleonic"),
    ("American Civil War films", "civil-war"),
    ("World War I films", "ww1"),
    ("World War II films", "ww2"),
    ("Holocaust films", "holocaust"),
    ("Pacific War films", "ww2-pacific"),
    ("Korean War films", "korean-war"),
    ("Cold War films", "cold-war"),
    ("Civil rights movement in film", "civil-rights"),
    ("Vietnam War films", "vietnam"),
    ("Films set in the 1920s", "roaring-20s"),
    ("Great Depression films", "roaring-20s"),
    ("Gulf War films", "gulf-wars"),
    ("Iraq War films", "gulf-wars"),
    ("Films about the September 11 attacks", "war-on-terror"),
    ("War on Terror films", "war-on-terror"),
]

# (era id, QID, expected English label)
# Labels are compared after case-folding and dash normalization.
ANCHORS: list[tuple[str, str, str]] = [
    ("vikings", "Q213649", "viking age"),
    ("crusades", "Q12546", "crusades"),
    ("american-revolution", "Q40949", "american revolutionary war"),
    ("american-revolution", "Q192769", "american revolution"),
    ("space-race", "Q1932", "space race"),
    ("ancient-world", "Q41493", "ancient history"),
    ("ancient-egypt", "Q11768", "ancient egypt"),
    ("ancient-greece", "Q11772", "ancient greece"),
    ("ancient-rome", "Q1747689", "ancient rome"),
    ("ancient-rome", "Q2277", "roman empire"),
    ("biblical", "Q193748", "ancient israel and judah"),
    ("biblical", "Q3185305", "united kingdom of israel"),
    ("medieval", "Q12554", "middle ages"),
    ("renaissance", "Q4692", "renaissance"),
    ("exploration", "Q133641", "age of discovery"),
    ("napoleonic", "Q78994", "napoleonic wars"),
    ("victorian", "Q182688", "victorian era"),
    ("wild-west", "Q14947899", "wild west"),
    ("civil-war", "Q8676", "american civil war"),
    ("ww1", "Q361", "world war i"),
    ("ww2", "Q362", "world war ii"),
    ("holocaust", "Q2763", "the holocaust"),
    ("ww2-pacific", "Q184425", "pacific war"),
    ("ww2-europe", "Q44700", "european theater of world war ii"),
    ("korean-war", "Q8663", "korean war"),
    ("cold-war", "Q8683", "cold war"),
    ("vietnam", "Q8740", "vietnam war"),
    ("civil-rights", "Q48537", "civil rights movement"),
    ("gulf-wars", "Q37643", "gulf war"),
    ("gulf-wars", "Q545449", "iraq war"),
    ("gulf-wars", "Q182865", "war in afghanistan (2001-2021)"),
    ("war-on-terror", "Q10806", "september 11 attacks"),
    ("war-on-terror", "Q185729", "war on terrorism"),
    ("dot-com", "Q79721", "dot-com bubble"),
    ("space-colonization", "Q686876", "space colonization"),
    ("imperial-china", "Q8733", "qing dynasty"),
]

# Follow "part of" / "time period" only for these eras. The chain is recorded
# on the tag, and a subject that points at two eras is dropped.
THIN_ERAS = {
    "vikings",
    "ancient-world",
    "crusades",
    "american-revolution",
    "space-race",
    "biblical",
    "exploration",
    "victorian",
    "wild-west",
    "imperial-china",
    "ww2-europe",
    "dot-com",
    "space-colonization",
    "prehistoric",
    "renaissance",
}

# These category and genre sources are not era evidence.
DROP_SOURCES = {
    "wikipedia-category:Viking films",
    "wikipedia-category:Samurai films",
    "wikipedia-category:Western (genre) films",
    "wikipedia-category:Pirate films",
    "wikipedia-category:Prehistoric fantasy films",
    "wikipedia-category:Biblical films",
}

# Film, television series, miniseries, and the subclasses checked by hand.
WORK_ROOTS = {"Q11424", "Q5398426", "Q1259759"}
KNOWN_WORK = WORK_ROOTS | {
    "Q202866",  # animated film
    "Q229390",  # 3D film
    "Q29168811",  # animated feature film
    "Q506240",  # television film
    "Q24862",  # short film
    "Q581714",  # animated series
}
SHOW_TYPES = {"Q5398426", "Q1259759", "Q581714"}
JUNK_TYPES = {
    "Q13406463",  # Wikimedia list article
    "Q4167410",  # disambiguation
    "Q4167836",  # Wikimedia category
    "Q5",  # human
    "Q24856",  # film series (the series page, not a film)
}
