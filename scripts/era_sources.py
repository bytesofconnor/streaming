"""Sources that may place a film or series in an era.

A category is listed only when its name says the work is set in that period,
about that historical subject, or based on a named book. Genre categories are
not sources by themselves: Viking films, Samurai films, Western films, Biblical
films. Pirate films and sword-and-sandal films are listed because the category
is the setting. A Western counts only together with the American frontier or
a decade from the 1860s through the 1890s. A wuxia film counts only together
with a dynasty or Three Kingdoms category.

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
    ("Films set in the 17th-century Qing dynasty", "imperial-china"),
    ("Films set in the 18th-century Qing dynasty", "imperial-china"),
    ("Films set in the 19th-century Qing dynasty", "imperial-china"),
    ("Films set in the 20th-century Qing dynasty", "imperial-china"),
    ("Films set in 7th-century Tang dynasty", "imperial-china"),
    ("Films set in 8th-century Tang dynasty", "imperial-china"),
    ("Films set in 9th-century Tang dynasty", "imperial-china"),
    ("Films set in the Five Dynasties and Ten Kingdoms period", "imperial-china"),
    ("Films about Hua Mulan", "imperial-china"),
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
    # Thin-era recall. Each name states a work, a person, or a setting.
    ("Films based on the Bible", "biblical"),
    ("Films based on the Hebrew Bible", "biblical"),
    ("Films based on the New Testament", "biblical"),
    ("Portrayals of Jesus in film", "biblical"),
    ("Cultural depictions of Jesus", "biblical"),
    ("Cultural depictions of Moses", "biblical"),
    ("Cultural depictions of Noah", "biblical"),
    ("Cultural depictions of David", "biblical"),
    ("Cultural depictions of Mary Magdalene", "biblical"),
    ("Cultural depictions of Paul the Apostle", "biblical"),
    ("Cultural depictions of Samson", "biblical"),
    ("Cultural depictions of Abraham", "biblical"),
    ("Films about the Nativity of Jesus", "biblical"),
    ("Biblical Magi in film", "biblical"),
    ("Television series based on the Bible", "biblical"),
    ("Films about Jesus", "biblical"),
    ("Film portrayals of Jesus' death and resurrection", "biblical"),
    ("Portrayals of Jesus on television", "biblical"),
    ("Films about Mary, mother of Jesus", "biblical"),
    ("Cultural depictions of Cleopatra", "ancient-egypt"),
    ("Cultural depictions of Julius Caesar", "ancient-rome"),
    ("Cultural depictions of Augustus", "ancient-rome"),
    ("Films set in the Qin dynasty", "imperial-china"),
    ("Films set in the Yuan dynasty", "imperial-china"),
    ("Films set in the Three Kingdoms", "imperial-china"),
    ("Films based on Romance of the Three Kingdoms", "imperial-china"),
    ("Cultural depictions of Qin Shi Huang", "imperial-china"),
    ("Cultural depictions of Genghis Khan", "imperial-china"),
    ("Cultural depictions of Confucius", "imperial-china"),
    ("Films set in the American frontier", "wild-west"),
    ("Animated films set in the American frontier", "wild-west"),
    ("Biographical films about people of the American Old West", "wild-west"),
    ("Films about Wild West shows", "wild-west"),
    ("American Indian Wars films", "wild-west"),
    ("Films set in the Golden Age of Piracy", "exploration"),
    ("Television series set in the Golden Age of Piracy", "exploration"),
    ("Pirate films", "exploration"),
    ("Cultural depictions of Christopher Columbus", "exploration"),
    ("Films about Elizabeth I", "renaissance"),
    ("Films about Henry VIII", "renaissance"),
    ("Cultural depictions of Elizabeth I", "renaissance"),
    ("Cultural depictions of Henry VIII", "renaissance"),
    ("Cultural depictions of Leonardo da Vinci", "renaissance"),
    ("Films set in antiquity", "ancient-world"),
    ("Sword-and-sandal films", "ancient-world"),
    ("1950s sword-and-sandal films", "ancient-world"),
    ("1960s sword-and-sandal films", "ancient-world"),
    ("1980s sword-and-sandal films", "ancient-world"),
    ("Dot-com bubble", "dot-com"),
]

# (era id, QID, expected English label, properties to search)
# P144 is "based on" a book or story. P921, P674, and P180 are subject, characters, and depicts.
SUBJECTS: list[tuple[str, str, str, tuple[str, ...]]] = [
    ("biblical", "Q1845", "bible", ("P144",)),
    ("biblical", "Q9184", "book of genesis", ("P144",)),
    ("biblical", "Q9190", "exodus", ("P144",)),
    ("biblical", "Q36766", "gospel of john", ("P144",)),
    ("biblical", "Q107388", "gospel of mark", ("P144",)),
    ("biblical", "Q392302", "gospel of matthew", ("P144",)),
    ("biblical", "Q39939", "gospel of luke", ("P144",)),
    ("biblical", "Q302", "jesus christ", ("P921", "P674", "P180")),
    ("biblical", "Q9077", "moses", ("P921", "P674", "P180")),
    ("biblical", "Q81422", "noah", ("P921", "P674", "P180")),
    ("biblical", "Q41370", "david", ("P921", "P674", "P180")),
    ("biblical", "Q63070", "mary magdalene", ("P921", "P674", "P180")),
    ("biblical", "Q9200", "paul the apostle", ("P921", "P674", "P180")),
    ("biblical", "Q40662", "john the baptist", ("P921", "P674", "P180")),
    ("biblical", "Q9181", "abraham", ("P921", "P674", "P180")),
    ("biblical", "Q37085", "solomon", ("P921", "P674", "P180")),
    ("biblical", "Q214648", "samson", ("P921", "P674", "P180")),
    ("biblical", "Q345", "mary", ("P921", "P674", "P180")),
    ("ancient-egypt", "Q635", "cleopatra", ("P921", "P674", "P180")),
    ("ancient-egypt", "Q1523", "ramesses ii", ("P921", "P674", "P180")),
    ("ancient-egypt", "Q12154", "tutankhamun", ("P921", "P674", "P180")),
    ("ancient-rome", "Q1048", "julius caesar", ("P921", "P674", "P180")),
    ("ancient-rome", "Q1405", "augustus", ("P921", "P674", "P180")),
    ("ancient-greece", "Q8409", "alexander the great", ("P921", "P674", "P180")),
    ("ancient-world", "Q8409", "alexander the great", ("P921", "P674", "P180")),
    ("imperial-china", "Q7192", "qin shi huang", ("P921", "P674", "P180")),
    ("imperial-china", "Q720", "genghis khan", ("P921", "P674", "P180")),
    ("imperial-china", "Q185043", "three kingdoms", ("P921", "P180")),
    ("imperial-china", "Q70806", "the romance of the three kingdoms", ("P144",)),
    ("imperial-china", "Q204077", "cao cao", ("P921", "P674", "P180")),
    ("wild-west", "Q44616", "wyatt earp", ("P921", "P674", "P180")),
    ("wild-west", "Q213626", "jesse james", ("P921", "P674", "P180")),
    ("wild-west", "Q44200", "billy the kid", ("P921", "P674", "P180")),
    ("wild-west", "Q202285", "buffalo bill", ("P921", "P674", "P180")),
    ("wild-west", "Q43527", "sitting bull", ("P921", "P674", "P180")),
    ("wild-west", "Q190267", "american frontier", ("P921", "P840", "P180")),
    ("exploration", "Q7322", "christopher columbus", ("P921", "P674", "P180")),
    ("exploration", "Q1535601", "golden age of piracy", ("P2408", "P921")),
    ("renaissance", "Q38370", "henry viii of england", ("P921", "P674", "P180")),
    ("renaissance", "Q7207", "elizabeth i of england", ("P921", "P674", "P180")),
    ("renaissance", "Q762", "leonardo da vinci", ("P921", "P674", "P180")),
    ("space-colonization", "Q686876", "space colonization", ("P180", "P144")),
]

# Narrative location that counts only together with a date qualifier or a
# narrative period contained in the era. The place alone is not a tag.
PLACES_WITH_DATES: list[tuple[str, str, str]] = [
    ("biblical", "Q193748", "ancient israel and judah"),
    ("wild-west", "Q190267", "american frontier"),
    ("wild-west", "Q14947899", "wild west"),
    ("ancient-egypt", "Q11768", "ancient egypt"),
    ("ancient-rome", "Q1747689", "ancient rome"),
    ("ancient-greece", "Q11772", "ancient greece"),
]

# A wuxia film counts for imperial China only when it is also in one of these.
DYNASTY_CATEGORIES = [
    "Films set in the Qin dynasty",
    "Films set in the Han dynasty",
    "Films set in the Tang dynasty",
    "Films set in the Song dynasty",
    "Films set in the Yuan dynasty",
    "Films set in the Ming dynasty",
    "Films set in the Qing dynasty",
    "Films set in the 17th-century Qing dynasty",
    "Films set in the 18th-century Qing dynasty",
    "Films set in the 19th-century Qing dynasty",
    "Films set in the 20th-century Qing dynasty",
    "Films set in 7th-century Tang dynasty",
    "Films set in 8th-century Tang dynasty",
    "Films set in 9th-century Tang dynasty",
    "Films set in the Five Dynasties and Ten Kingdoms period",
    "Films set in the Three Kingdoms",
    "Films based on Romance of the Three Kingdoms",
]

# Westerns count for the Wild West only together with a frontier or decade setting.
WESTERN_DECADE_CATEGORIES = [
    "Films set in the 1860s",
    "Films set in the 1870s",
    "Films set in the 1880s",
    "Films set in the 1890s",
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

# These category names are a genre with no period. Pirate films and sword-and-sandal
# films are the setting, so they stay. A Western still needs a frontier or decade.
DROP_SOURCES = {
    "wikipedia-category:Viking films",
    "wikipedia-category:Samurai films",
    "wikipedia-category:Western (genre) films",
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
