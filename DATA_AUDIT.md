# Data audit

Generated 2026-12-10 from the JSON in this repo and from live checks the same day. The machine-readable copy of that first pass is `data/audit/stats.json`, produced by `scripts/data_audit.py`. The floors the CI data job enforces are `data/audit/baseline.json`.

There is no preview deploy yet.

## Verified on vSeeBox only

Generated 2026-12-11. A title is published only when it matches one vSeeBox catalog row by IMDb id, TMDB id, or the exact title and the same year, and that row has an https poster. Wikipedia disambiguators such as “(film)” and “(2004 film)” are removed. Items that are not a film, television series, or miniseries, including list and category pages, are dropped. An era, country, region, or award body with nothing left is omitted. The machine-readable copy is `data/audit/verified-pass.json`. “Before” is the previous unique-title count, including titles that had not been checked against vSeeBox. “After” is unique titles that passed this filter. A zero in After means the era is not on the site. The After column counts titles tagged directly to that era. A parent page also lists its sub-eras, so the World War II page shows 207 verified titles: 124 tagged to the war itself, plus Holocaust, Pacific, and the European theater, without counting a title twice.

| | Before | After |
| --- | ---: | ---: |
| History titles | 4,194 | 2,527 |
| Era tags | 3,004 | 2,700 |
| Geo tags | 11,098 | 5,313 |
| Award films | 746 | 407 |
| Award entries | 1,849 | 1,306 |
| Winner rows | 518 | 354 |
| Catalog rows | 1,145 (671 on vSeeBox) | 2,907, every one on vSeeBox |

| Era | Before | After |
| --- | ---: | ---: |
| Prehistoric | 28 | 20 |
| Ancient World | 1 | 14 |
| Ancient Egypt | 35 | 8 |
| Ancient Greece | 60 | 27 |
| Ancient Rome | 99 | 24 |
| Biblical era | 1 | 5 |
| Medieval Europe | 101 | 132 |
| Vikings | 0 | 27 |
| Feudal Japan and Samurai | 34 | 19 |
| Imperial China | 1 | 19 |
| The Crusades | 3 | 11 |
| Renaissance and Tudor | 32 | 9 |
| Age of Exploration and Pirates | 0 | 3 |
| American Revolution | 5 | 24 |
| Napoleonic | 100 | 28 |
| Victorian and Industrial | 0 | 89 |
| Wild West | 0 | 4 |
| American Civil War | 101 | 75 |
| 20th century | 576 | 506 |
| World War I | 14 | 53 |
| Roaring 20s and Depression | 190 | 149 |
| World War II | 116 | 124 |
| Holocaust | 63 | 42 |
| WW2 Pacific | 100 | 86 |
| WW2 European theater | 0 | 1 |
| Korean War | 92 | 26 |
| Cold War | 102 | 150 |
| Civil Rights era | 29 | 21 |
| Vietnam War | 100 | 103 |
| Space Race | 3 | 13 |
| The 70s and 80s | 176 | 97 |
| Gulf War, Iraq, and Afghanistan | 79 | 59 |
| 9/11 and the War on Terror | 103 | 28 |
| Technology | 52 | 30 |
| Early Silicon Valley | 0 | 0, not published |
| Personal computer and the 90s internet | 0 | 0, not published |
| Dot-com era | 1 | 0, not published |
| Social media and smartphones | 100 | 73 |
| AI era | 103 | 74 |
| Future | 75 | 48 |
| Near future | 17 | 15 |
| Far future | 94 | 56 |
| Space colonization | 2 | 1 |
| Post-apocalyptic | 60 | 44 |
| Distant or cosmic future | 3 | 2 |

Early Silicon Valley stays empty: a title needs narrative location Silicon Valley and a narrative period contained in 1970–1989, and none of the matches had both. The personal-computer era stays empty for the same kind of reason inside 1975–1999. The one dot-com title is not on vSeeBox. Viking films, Samurai films, Biblical films, and Western (genre) films are not used on their own. Pirate films and sword-and-sandal films are setting categories. A Western still needs the American frontier or a setting in the 1860s, 1870s, 1880s, or 1890s. A wuxia film still needs a dynasty or period category.

Ten new tags, drawn with seed 20261211, were checked again against the source. All ten still had the statement or the category:

| Title | Year | Era | Source |
| --- | ---: | --- | --- |
| Young Sherlock Holmes | 1985 | Victorian and Industrial | Wikipedia category “Films set in the Victorian era” |
| The Big Parade | 1925 | World War I | Wikidata P921 is World War I (Q361) |
| Alexander | 2004 | Ancient World | Wikipedia category “Films set in ancient Persia” |
| Northmen: A Viking Saga | 2014 | Vikings | Wikipedia category “Films set in the Viking Age” |
| The Color Purple | 2023 | Roaring 20s and Depression | Wikipedia category “Films set in the 1920s” |
| Mulan | 1998 | Imperial China | Wikipedia category “Films set in the Han dynasty” |
| Victor Frankenstein | 2015 | Victorian and Industrial | Wikipedia category “Films set in the Victorian era” |
| The Sword in the Stone | 1963 | Medieval Europe | Wikidata P2408 is the Middle Ages (Q12554) |
| The Thing from Another World | 1951 | Cold War | Wikipedia category “Cold War films” |
| Meteor | 1979 | Cold War | Wikipedia category “Cold War films” |

## Thin-era recall

Generated 2026-12-11. “Before” is the verified unique count already on this branch (the After column above). “After” is unique titles still on vSeeBox after widening the sources. A tag still needs a Wikidata statement or a Wikipedia category. Release year is not a setting. The tech eras stay unpublished because the search found no verified title.

New sources: P144 for the Bible and its books; P921, P674, and P180 for biblical, historical, and dynastic figures; a narrative location only with a date qualifier or a period inside the era; Wikipedia categories for those figures, for dynasty and century-qualified dynasty settings, for Films about Jesus, and for sword-and-sandal films. Westerns count only together with Films set in the American frontier or a film set in the 1860s–1890s. Wuxia counts only together with a dynasty or Three Kingdoms category. Pirate films is an Age of Exploration source, along with the Golden Age of Piracy and the Age of Discovery.

| Era | Before | After |
| --- | ---: | ---: |
| 20th century | 506 | 506 |
| 9/11 and the War on Terror | 28 | 28 |
| AI era | 74 | 74 |
| Age of Exploration and Pirates | 3 | 90 |
| American Civil War | 75 | 75 |
| American Revolution | 24 | 24 |
| Ancient Egypt | 8 | 20 |
| Ancient Greece | 27 | 28 |
| Ancient Rome | 24 | 36 |
| Ancient World | 14 | 52 |
| Biblical era | 5 | 121 |
| Civil Rights era | 21 | 21 |
| Cold War | 150 | 150 |
| Distant or cosmic future | 2 | 2 |
| Dot-com era | 0 | 0, not published |
| Early Silicon Valley | 0 | 0, not published |
| Far future | 56 | 56 |
| Feudal Japan and Samurai | 19 | 19 |
| Future | 48 | 48 |
| Gulf War, Iraq, and Afghanistan | 59 | 59 |
| Holocaust | 42 | 42 |
| Imperial China | 19 | 73 |
| Korean War | 26 | 26 |
| Medieval Europe | 132 | 132 |
| Napoleonic | 28 | 28 |
| Near future | 15 | 15 |
| Personal computer and the 90s internet | 0 | 0, not published |
| Post-apocalyptic | 44 | 44 |
| Prehistoric | 20 | 20 |
| Renaissance and Tudor | 9 | 46 |
| Roaring 20s and Depression | 149 | 149 |
| Social media and smartphones | 73 | 73 |
| Space Race | 13 | 13 |
| Space colonization | 1 | 1 |
| Technology | 30 | 30 |
| The 70s and 80s | 97 | 97 |
| The Crusades | 11 | 11 |
| Victorian and Industrial | 89 | 89 |
| Vietnam War | 103 | 103 |
| Vikings | 27 | 27 |
| WW2 European theater | 1 | 1 |
| WW2 Pacific | 86 | 86 |
| Wild West | 4 | 160 |
| World War I | 53 | 53 |
| World War II | 124 | 124 |

Published history titles are 2,928. Every one matches a vSeeBox row with an https poster.

Biblical sanity titles, all on vSeeBox and tagged: The Ten Commandments (1956), Ben-Hur (1959), Ben-Hur (2016), The Passion of the Christ (2004), Noah (2014), Exodus: Gods and Kings (2014), The Prince of Egypt (1998), Son of God (2014), Risen (2016), Mary Magdalene (2018), The Last Temptation of Christ (1988), Jesus Christ Superstar (1973), Samson (2018), The Nativity Story (2006), Paul, Apostle of Christ (2018), House of David (2025), Mary (2024), The King of Kings (2025), and The Chosen. The Chosen’s catalog row is the 2019 show with IMDb tt5622316. Wikidata P345 on the same series is the duplicate id tt9471404, so the published match key is tt5622316. The graph year is the 2017 start date from Wikidata P580.

Imperial China sanity titles, all on vSeeBox and tagged: Hero (2002), Red Cliff (2008), Curse of the Golden Flower (2006), The Last Emperor (1987), Crouching Tiger, Hidden Dragon (2000), House of Flying Daggers (2004), Mulan (2020), The Emperor and the Assassin (1998). Crouching Tiger, House of Flying Daggers, and Curse of the Golden Flower come from a wuxia category paired with a century-qualified dynasty or the Five Dynasties and Ten Kingdoms. Mulan (2020) is in Films about Hua Mulan.

Space colonization stayed at one verified title. Depicts and based-on for space colonization (Q686876) returned no further works, and Films about space colonization added none that are on vSeeBox. Early Silicon Valley and the personal-computer era still need a narrative period inside 1970–1989 or 1975–1999; a place or a device alone is not enough, and that search returned nothing. The dot-com bubble category had pages, and none of the films were on vSeeBox.

Ten tags drawn with seed 20261211 from the tags that survived this pass were checked against the source again. All ten still had the statement or the category:

| Title | Year | Era | Source |
| --- | ---: | --- | --- |
| Alexander | 2004 | Ancient Greece | Wikidata P921 is Alexander the Great (Q8409) |
| Bill & Ted Face the Music | 2020 | Biblical era | Wikipedia category “Portrayals of Jesus in film” |
| Kingdom 4: Return of the Great General | 2024 | Imperial China | Wikipedia category “Films set in the Qin dynasty” |
| Labou | 2008 | Age of Exploration and Pirates | Wikipedia category “Pirate films” |
| The Myth | 2005 | Imperial China | Wikipedia category “Films set in the Qin dynasty” |
| The King of Kings | 1927 | Biblical era | Wikidata P674 includes Jesus (Q302) |
| Messalina | 1960 | Ancient World | Wikipedia category “1960s sword-and-sandal films” |
| Another Man, Another Chance | 1977 | Wild West | Films set in the 1870s, and a Western (genre) category |
| Home on the Range | 2004 | Wild West | Wikidata P921 is the American frontier (Q190267) |
| The Other Boleyn Girl | 2008 | Renaissance and Tudor | Wikidata P674 includes Henry VIII (Q38370) |

## Film synopses

Card previews copy the English Wikipedia REST page summary. The join is the Wikidata `enwiki` sitelink. The extract is stored as returned, with `source` set to `wikipedia-rest-summary`. Films with no sitelink or no extract have no synopsis on the card.

| | Count |
| --- | ---: |
| Requested (on-box award films and new releases with a Wikidata id) | 1,239 |
| English Wikipedia sitelink | 1,077 |
| Extract cached | 1,077 |

Captured 2026-12-11. Refresh with `npm run refresh:synopses`.

## Wikidata and festival pass

These are the counts after filling thin eras from Wikidata, dropping the pirate-genre mapping, and adding festival winners that an official page or a press report named. The sections further down are the earlier snapshot.

| | Before | After |
| --- | ---: | ---: |
| History titles | 3,596 | 4,194 |
| Era tags | 2,411 | 3,004 |
| Geo tags | 11,098 | 11,098 |
| Award films | 730 | 746 |
| Award entries | 1,819 | 1,849 |
| Winner rows | 488 | 518 |
| Winner film-years on vSeeBox | 303 of 391 (77.5%) | 311 of 413 (75.3%) |
| Catalog rows | 1,143 | 1,145 |
| Catalog rows on vSeeBox | 672 | 671 |

The catalog row count went up when newly verified films were searched, then 14 rows whose film id was no longer in the awards or history files were removed. Four of those removed rows had been on vSeeBox, which is why 675 hits became 671.

| Era | Before | After | How |
| --- | ---: | ---: | --- |
| 20th century | 0 | 576 | P2408 is the 20th century. The search reported 2,096 films; the first 600 results were fetched and 576 were films. |
| 9/11 and the War on Terror | 0 | 104 | P921 is the September 11 attacks or the War on Terrorism. |
| American Revolution | 0 | 5 | P2408 or P921 is the American Revolutionary War. |
| Space Race | 0 | 3 | P921 is the space race. P2408 for that item returned nothing. |
| Space colonization | 0 | 2 | P921 is space colonization. |
| Ancient World | 0 | 1 | P2408 is ancient history, and that period’s dates sit inside the era. |
| Biblical era | 0 | 1 | *House of David* is set in the United Kingdom of Israel. No other film had a biblical-period statement. |
| Dot-com era | 0 | 1 | P921 is the dot-com bubble. |
| Early Silicon Valley | 0 | 0 | Five items are set in Silicon Valley. None also has a period statement inside 1970–1989, so none were tagged. |
| Personal computer and the 90s internet | 0 | 0 | 513 items have P921 personal computer. None of them is a film. |
| Age of Exploration | 100 | 0 | The Pirate films category was removed. Age of Discovery statements exist, and none of those items is a film. |

| Festival year | Before | After |
| --- | ---: | --- |
| Asian Film Awards 2022 | 0 of 5 | Still empty. There was no 2022 ceremony. The 15th was in 2021 and the 16th was on 12 March 2023. |
| Asian Film Awards 2023 | 0 of 5 | 5 winner rows, 4 films, 3 on vSeeBox. *Where the Wind Blows* was searched and is not in the catalog. |
| Asian Film Awards 2026 | 0 of 5 | Still empty. Competitive prizes were suspended. Special honors are not film prizes. |
| Ariel 2022 | 0 of 5 | 5 winner rows, 2 films, neither on vSeeBox. Spanish Wikipedia names *Noche de fuego* and *Una película de policías*. |
| Guadalajara 2022 | 0 of 2 | 2 films. *Carajita* is on vSeeBox. *El reino de Dios* is not. |
| Morelia 2022 | 0 of 2 | 2 films, neither on vSeeBox. |
| Morelia 2023 | 0 of 2 | 2 films, both on vSeeBox (*Tótem*, *The Echo*). |
| Mar del Plata 2026 | 0 of 1 | 1 film, *The Night Arezou Disappeared*, not on vSeeBox. |
| FENAVID 2022 | empty | Bolivian documentary only: *Héroes de piedra*. The other feature prizes were not named in the closing reports. |
| FENAVID 2023 | empty | Fiction, documentary, both SIGNIS feature prizes, audience, and Bolivian feature, from the official winners page. None of the three films is on vSeeBox. |
| FENAVID 2024 | empty | Fiction, documentary, and both SIGNIS feature prizes, from the official list. Audience and Bolivian feature were not named. |
| FENAVID 2025 | empty | Best film and best documentary, from El Deber. SIGNIS and the audience award were not in that report. |

Matching now searches the original title and up to eight alternate titles, and still accepts a year within one. The TMDB adapter is unchanged and still returns nothing until `TMDB_API_KEY` is set.

## What was corrected before these numbers

- Oscar adapted-screenplay cells italicize the source novel. *Erasure* and *Vineland* had been stored as if they were films. Italics after “based on” or “adapted from” are now skipped.
- The 94th Oscars label the documentary prize “Best Documentary (Feature)”. That label was missing from the allow-list, so *Summer of Soul* was absent. It is in the file now.
- The 83rd Golden Globes renamed the acting prizes (“Best Male Actor…”, “Best Female Actor…”). Those six 2026 winners were not collected. They are in the file now.
- A Cannes line that was only the words “Caméra d’Or” had been stored as a film. A film whose title is the prize name is now dropped. The 2026 winner kept is *Ben'Imana*.
- One Wikidata place was being copied onto every modern country it could be walked to. The Soviet Union, the Roman Empire, and the Mediterranean each became a dozen or more country tags. `scripts/repair_geo.py` removed 3,067 of those country tags and kept 366 historical places instead. A future graph build does the same: a historical state maps to a modern country only when Wikidata `P1366` names exactly one successor.
- Four Western-category pages that are not films were removed: “list of Western films”, “Golden Boot Awards”, “portrayal of Native Americans in film”, and “Black and white hat symbolism in film”.

## vSeeBox live and channels

Fetched from `https://watchonvseebox.com/api/v1` on 2026-12-10.

Channel numbers exist. `/live/now` returns `channel.number`. The first row in that response was A&E, channel 1, slug `a-and-e`.

| | |
| --- | ---: |
| Live channels (`/live/now` total) | 2,992 |
| Sports | 686 |
| Movies | 93 |
| News | 48 |
| UK | 25 |
| Catalog movies | 76,258 |
| Catalog shows | 30,299 |
| Heat VOD titles | 67,108 |
| VOD Ultra titles | 68,106 |

`/meta` said the catalog was updated 2026-12-10 15:12 and the live guide 2026-12-10 15:15. The sports feed still has no soccer leagues and no scores. Title payloads have a `poster` field and no backdrop field.

## Awards, 2022–2026

These counts are from before the festival pass above.

730 films, 1,819 entries (488 winners, 1,123 nominees, 208 competition rows). 625 films have a Wikidata id. 621 have an IMDb id.

Every winner film was searched on vSeeBox. “On vSeeBox” is a match by IMDb id, or by normalized title and year within one year. The percent is unique films that year, not prize rows. A shared prize (two Grand Prix winners) raises the found count above the slot count.

Expected slots, when the ceremony has a stable set:

| Body | Slots | What that means |
| --- | ---: | --- |
| Oscars | 11 | Picture, directing, four acting, two screenplays, international, animated, documentary |
| Globes | 12 | Two main pictures, animated, non-English, director, screenplay, four lead acting, two supporting. Documentary is not collected. |
| BAFTA | 11 | Film, director, four acting, two screenplays, not-in-English, animated, documentary |
| Cannes | 8 | Palme, Grand Prix, Jury Prize, director, actor, actress, screenplay, Caméra d’Or. Ties add extra rows. |
| Venice | 6 | Golden Lion, Grand Jury, Silver Lion, both Volpi Cups, screenplay |
| Sundance | 12 | Jury, audience, and directing across four programs |
| Berlin | 7 | Golden Bear, two jury prizes, director, leading, supporting, screenplay |
| Asian Film Awards, Golden Horse, Ariel | 5 | The five film prizes named in the brief |
| Tokyo, Platino | 4 | |
| Guadalajara, Morelia | 2 | |
| Mar del Plata | 1 | Golden Ástor |

Busan, FENAVID, Galway, and Dublin do not have a fixed slot count. Their pages name a varying number of films.

### Winners found, and how many of those films are on vSeeBox

| Festival | Year | Found | Expected | Films | On vSeeBox | % of films |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Oscars | 2022 | 11 | 11 | 8 | 8 | 100 |
| Oscars | 2023 | 11 | 11 | 6 | 6 | 100 |
| Oscars | 2024 | 11 | 11 | 8 | 8 | 100 |
| Oscars | 2025 | 11 | 11 | 8 | 8 | 100 |
| Oscars | 2026 | 11 | 11 | 7 | 7 | 100 |
| Globes | 2022 | 11 | 12 | 7 | 7 | 100 |
| Globes | 2023 | 12 | 12 | 8 | 8 | 100 |
| Globes | 2024 | 12 | 12 | 6 | 6 | 100 |
| Globes | 2025 | 12 | 12 | 8 | 8 | 100 |
| Globes | 2026 | 12 | 12 | 7 | 7 | 100 |
| BAFTA | 2022 | 11 | 11 | 9 | 9 | 100 |
| BAFTA | 2023 | 11 | 11 | 6 | 6 | 100 |
| BAFTA | 2024 | 11 | 11 | 8 | 8 | 100 |
| BAFTA | 2025 | 11 | 11 | 7 | 6 | 85.7 |
| BAFTA | 2026 | 11 | 11 | 7 | 7 | 100 |
| Cannes | 2022 | 10 | 8 | 10 | 10 | 100 |
| Cannes | 2023 | 8 | 8 | 8 | 8 | 100 |
| Cannes | 2024 | 8 | 8 | 7 | 7 | 100 |
| Cannes | 2025 | 9 | 8 | 9 | 8 | 88.9 |
| Cannes | 2026 | 9 | 8 | 9 | 2 | 22.2 |
| Venice | 2022 | 6 | 6 | 5 | 4 | 80 |
| Venice | 2023 | 6 | 6 | 6 | 6 | 100 |
| Venice | 2024 | 6 | 6 | 6 | 6 | 100 |
| Venice | 2025 | 6 | 6 | 6 | 5 | 83.3 |
| Venice | 2026 | 6 | 6 | 5 | 2 | 40 |
| Sundance | 2022 | 12 | 12 | 12 | 10 | 83.3 |
| Sundance | 2023 | 12 | 12 | 12 | 9 | 75 |
| Sundance | 2024 | 12 | 12 | 10 | 8 | 80 |
| Sundance | 2025 | 8 | 12 | 8 | 8 | 100 |
| Sundance | 2026 | 12 | 12 | 10 | 2 | 20 |
| Berlin | 2022 | 7 | 7 | 6 | 4 | 66.7 |
| Berlin | 2023 | 7 | 7 | 7 | 6 | 85.7 |
| Berlin | 2024 | 7 | 7 | 7 | 7 | 100 |
| Berlin | 2025 | 7 | 7 | 7 | 6 | 85.7 |
| Berlin | 2026 | 7 | 7 | 6 | 4 | 66.7 |
| Asian Film Awards | 2022 | 0 | 5 | 0 | 0 | — |
| Asian Film Awards | 2023 | 0 | 5 | 0 | 0 | — |
| Asian Film Awards | 2024 | 5 | 5 | 5 | 4 | 80 |
| Asian Film Awards | 2025 | 5 | 5 | 5 | 4 | 80 |
| Asian Film Awards | 2026 | 0 | 5 | 0 | 0 | — |
| Golden Horse | 2022 | 5 | 5 | 4 | 1 | 25 |
| Golden Horse | 2023 | 5 | 5 | 5 | 2 | 40 |
| Golden Horse | 2024 | 5 | 5 | 4 | 4 | 100 |
| Golden Horse | 2025 | 5 | 5 | 4 | 1 | 25 |
| Golden Horse | 2026 | 5 | 5 | 3 | 1 | 33.3 |
| Busan | 2022 | 5 | — | 5 | 0 | 0 |
| Busan | 2023 | 6 | — | 6 | 2 | 33.3 |
| Busan | 2024 | 4 | — | 4 | 1 | 25 |
| Busan | 2025 | 1 | — | 1 | 0 | 0 |
| Busan | 2026 | 2 | — | 2 | 0 | 0 |
| Tokyo | 2022 | 1 | 4 | 1 | 0 | 0 |
| Tokyo | 2023 | 4 | 4 | 4 | 2 | 50 |
| Tokyo | 2024 | 4 | 4 | 2 | 2 | 100 |
| Tokyo | 2025 | 1 | 4 | 1 | 1 | 100 |
| Tokyo | 2026 | 1 | 4 | 1 | 0 | 0 |
| Ariel | 2022 | 0 | 5 | 0 | 0 | — |
| Ariel | 2023 | 5 | 5 | 4 | 3 | 75 |
| Ariel | 2024 | 5 | 5 | 3 | 1 | 33.3 |
| Ariel | 2025 | 5 | 5 | 3 | 3 | 100 |
| Ariel | 2026 | 6 | 5 | 4 | 2 | 50 |
| Guadalajara | 2022 | 0 | 2 | 0 | 0 | — |
| Guadalajara | 2023 | 2 | 2 | 2 | 1 | 50 |
| Guadalajara | 2024 | 1 | 2 | 1 | 0 | 0 |
| Guadalajara | 2025 | 1 | 2 | 1 | 1 | 100 |
| Guadalajara | 2026 | 1 | 2 | 1 | 0 | 0 |
| Morelia | 2022 | 0 | 2 | 0 | 0 | — |
| Morelia | 2023 | 0 | 2 | 0 | 0 | — |
| Morelia | 2024 | 2 | 2 | 2 | 1 | 50 |
| Morelia | 2025 | 2 | 2 | 2 | 0 | 0 |
| Morelia | 2026 | 1 | 2 | 1 | 0 | 0 |
| Platino | 2022 | 4 | 4 | 2 | 2 | 100 |
| Platino | 2023 | 4 | 4 | 3 | 2 | 66.7 |
| Platino | 2024 | 4 | 4 | 2 | 2 | 100 |
| Platino | 2025 | 4 | 4 | 2 | 2 | 100 |
| Platino | 2026 | 4 | 4 | 2 | 2 | 100 |
| Mar del Plata | 2022 | 1 | 1 | 1 | 1 | 100 |
| Mar del Plata | 2023 | 1 | 1 | 1 | 1 | 100 |
| Mar del Plata | 2024 | 1 | 1 | 1 | 1 | 100 |
| Mar del Plata | 2025 | 1 | 1 | 1 | 1 | 100 |
| Mar del Plata | 2026 | 0 | 1 | 0 | 0 | — |
| FENAVID | 2026 | 6 | — | 5 | 0 | 0 |
| IFTA | 2022 | 1 | 5 | 1 | 0 | 0 |
| IFTA | 2023 | 5 | 5 | 5 | 4 | 80 |
| IFTA | 2024 | 5 | 5 | 3 | 3 | 100 |
| IFTA | 2025 | 5 | 5 | 3 | 3 | 100 |
| IFTA | 2026 | 5 | 5 | 3 | 3 | 100 |
| Galway | 2022 | 1 | — | 1 | 1 | 100 |
| Galway | 2023 | 1 | — | 1 | 1 | 100 |
| Galway | 2024 | 2 | — | 2 | 2 | 100 |
| Galway | 2025 | 1 | — | 1 | 1 | 100 |
| Dublin | 2023 | 1 | — | 1 | 1 | 100 |
| Dublin | 2025 | 2 | — | 2 | 1 | 50 |

Adding the per-year film counts (a film that wins in two years is counted twice) gives 391 winner films, 303 of them on vSeeBox, 77.5%.

Cannes 2022 is 10 rather than 8 because *Close* and *Stars at Noon* shared the Grand Prix, and *EO* and *The Eight Mountains* shared the Jury Prize. Ariel 2026 stored two Best Director lines (*On the Road* and *La reserva*). That second line was not confirmed as a tie.

The 2022 Globes table did not yield a separate animated-picture winner, so that year is 11 of 12. Sundance 2025 is missing the four directing awards; the page that was parsed did not list them.

## History

These counts are the category crawl, before the Wikidata pass above.

3,596 titles, 2,411 era tags, 11,098 geo tags. Counts are titles carrying that tag, not a sample.

The ten thinnest eras were empty at this point. The category crawl got nothing back for the Wikipedia categories that were supposed to fill them (rate limiting and missing category names). They were not filled by guessing.

| Era | Titles |
| --- | ---: |
| 20th century | 0 |
| 9/11 and the War on Terror | 0 |
| American Revolution | 0 |
| Ancient World | 0 |
| Biblical era | 0 |
| Dot-com era | 0 |
| Early Silicon Valley | 0 |
| Personal computer and the 90s internet | 0 |
| Space Race | 0 |
| Space colonization | 0 |

The fullest eras are the 70s and 80s (198), the 1920s and the Depression (191), far future (145), the AI era (121), and World War II (119). Several of those are capped near 100 because the category crawl stops at 100 pages.

### Continents and regions

A title tagged to a country counts for that country’s region and continent. “Direct” is a tag on the continent or region itself (“set in Africa”), not a rollup.

| Continent | Titles | Direct |
| --- | ---: | ---: |
| Americas | 1,919 | 10 |
| Europe | 1,551 | 106 |
| Asia | 745 | 53 |
| Africa | 309 | 112 |
| Oceania | 128 | 0 |

115 country codes have at least one title. At this snapshot, 102 of those had a place record the app can open. The other 13 were real tags whose ISO code was outside the M49 table the builder used: Armenia, Azerbaijan, Bhutan, Costa Rica, Georgia, Kyrgyzstan, Kiribati, Liechtenstein, Madagascar, Marshall Islands, Solomon Islands, Vatican City, and `YU` (Yugoslavia). The pass above added those place rows. None of those 13 has 10 titles, so the thicker thresholds are unchanged.

| Threshold | Countries |
| --- | ---: |
| At least 1 title | 115 codes, 102 with a place page |
| At least 10 | 42 |
| At least 50 | 19 |

The ten thinnest regions:

| Region | Titles |
| --- | ---: |
| Polynesia | 0 |
| Middle Africa | 1 |
| Central Asia | 3 |
| Melanesia | 3 |
| Eastern Africa | 7 |
| Caribbean | 15 |
| West Africa | 46 |
| Middle East (Western Asia) | 62 |
| Southern Africa | 84 |
| Northern Africa | 85 |

Largest countries: United States 1,681, United Kingdom 502, France 380, Italy 356, Germany 300, Japan 191, India 176, Canada 147, Spain 147, Australia 123.

### Ten most suspicious tags

At this snapshot, 100 tags were broader than the era they were filed under. 96 were “Pirate films” filed as Age of Exploration, including *A Hijacking* (2012). That mapping was removed in the pass above, and the era is now empty because no film has an Age of Discovery statement. Four more were Western-genre labels used as a Wild West setting; the non-film pages in that category have been removed.

The ten to look at first:

| Title | Year | Filed as | Why it is suspicious |
| --- | ---: | --- | --- |
| A Hijacking | 2012 | Age of Exploration and Pirates | Modern piracy, from the Pirate films category |
| 7 Sea Pirates | 2012 | Age of Exploration and Pirates | Same category, not a period statement |
| 12 Paces Without a Head | 2009 | Age of Exploration and Pirates | Pirate films category |
| A High Wind in Jamaica | 1965 | Age of Exploration and Pirates | Pirate films category |
| Aayirathil Oruvan | 1965 | Age of Exploration and Pirates | Pirate films category |
| Abbott and Costello Meet Captain Kidd | 1952 | Age of Exploration and Pirates | Pirate comedy, same category |
| list of Western films | — | Wild West | Not a film. Removed. |
| Golden Boot Awards | — | Wild West | Not a film. Removed. |
| portrayal of Native Americans in film | — | Wild West | Topic page. Removed. |
| Black and white hat symbolism in film | — | Wild West | Topic page. Removed. |

### Spot check

Seed 20261210. Ten era links and ten country links, rechecked against Wikidata and, for category tags, against the English Wikipedia categories of the sitelink. After the country repair, none of the 20 were wrong.

| Title | Link | Source | Result |
| --- | --- | --- | --- |
| The Emperor in August | World War II | `wikidata:P2408:Q362` | Statement still present |
| Colossus: The Forbin Project | Cold War | Category:Cold War films | Category still on the page |
| Appleseed Alpha | Far future | Category:Films set in the 22nd century | Category still on the page |
| Sadako DX | Technology | Category:Films about the Internet | Category still on the page |
| Bataan | WW2 Pacific | Category:Pacific War films | Category still on the page |
| The Beguiled (2017) | American Civil War | Category:American Civil War films | Category still on the page |
| American Murder: The Family Next Door | Social media | Category:Films about social media | Category still on the page |
| Formosa Betrayed | Cold War | Category:Cold War films | Category still on the page |
| Sharpshooter | Korean War | Category:Korean War films | Category still on the page. The Wikidata label is Sharpshooter; the English article is *Sniper* (2022). |
| Fair Wind to Java | Age of Exploration | Category:Pirate films | Category still on the page. This is one of the broad pirate tags above. |
| 1917 | France | `P840:Q142` | France, ISO matches |
| Anthony of Padua | Italy | `P840:Q38` | Italy, ISO matches |
| After the War | France | `P495:Q142` | France, ISO matches |
| Calvary | Ireland | `P495:Q27` | Ireland, ISO matches |
| Iyore | Nigeria | Category:Films set in Nigeria | Category still on the page |
| Fantastic Four: Rise of the Silver Surfer | United Kingdom | `P840:Q84` (London) | The London statement is still on the item. The ISO walk did not return a code, so the United Kingdom rollup was not re-proven. It was not marked wrong. |
| Carry On... Up the Khyber | India | `P840:Q668` | India, ISO matches |
| Campfire Tales | United States | `P495:Q30` | United States, ISO matches |
| Back Street | United States | `P495:Q30` | United States, ISO matches |
| Napoleon (2023) | United Kingdom | `P495:Q145` | United Kingdom, ISO matches |

An earlier sample, taken before the repair, did find wrong country links. They came from expanding one place onto every successor or shoreline. They are no longer stored as those countries:

| Title | What was wrong |
| --- | --- |
| Autumn (1990) | Country of origin is the Soviet Union (`Q15180`). It had been tagged as Russia, Ukraine, Lithuania, and the other successor states. |
| The Courier (2020) | Narrative location is the Soviet Union. It had been tagged as Lithuania and every other successor. |
| His Excellency (1952) | Narrative location `Q4918` had been tagged as Italy, Spain, France, and a long list of other Mediterranean countries. |
| Sahara (2005) | Narrative location `Q3542` had been tagged as Guinea, Benin, Mali, Niger, and Nigeria. Wikidata’s country on that item is Benin. |

## Soccer, next 7 days

ESPN scoreboards for 2026-12-10 through 2026-12-16, America/Chicago. Crests are the team `logo` field.

| League | Fixtures | Crests |
| --- | ---: | --- |
| Premier League | 10 | every side |
| Championship | 12 | every side |
| Champions League | 0 | — |
| Europa League | 18 | every side |
| FA Cup | 0 | — |
| Carabao Cup | 3 | every side |
| La Liga | 10 | every side |
| Serie A | 10 | every side |
| Bundesliga | 9 | every side |
| Ligue 1 | 9 | every side |
| MLS | 2 | every side |

166 of 166 sides had a crest. 100%.

Champions League and the FA Cup have no fixtures in this window. That is the scoreboard, not a missed request. Premier League examples in the window: Brentford at Fulham, Newcastle at Ipswich, Leeds at Liverpool. Championship examples include Wrexham at Bolton. Carabao Cup: Bradford City at Manchester City, Sunderland at Crystal Palace, Bournemouth at Liverpool.

## Artwork

The denominator is the 4,301 titles in the awards file plus the history file, counted once.

| | Titles | Share |
| --- | ---: | ---: |
| Poster, catalog or a licensed Commons file | 1,166 | 27.1% |
| Backdrop | 77 | 1.8% |
| Catalog poster, among titles the matcher found on vSeeBox | 672 of 672 | 100% |
| Catalog backdrop, among those same titles | 0 of 672 | 0% |

Commons kept 806 licensed files (public domain, CC0, CC BY, CC BY-SA) and rejected 4. Of the dataset posters, 665 come from the vSeeBox `poster` field and 608 from Commons; a title can have both, and the catalog poster wins. The vSeeBox title payload has no backdrop, so every backdrop in the 1.8% is a licensed Commons image.

Crests, in the soccer table above, are 100% for the fixtures in the window.

`TMDB_API_KEY` is not set. The TMDB adapter is in the app and returns nothing until a key is present. No TMDB account was created.

History titles beyond the award films and a 400-title sample were not all searched on vSeeBox, so most of the dataset’s missing posters are “not checked”, not “the catalog has no poster”.

## Gaps left open

- Asian Film Awards 2022 had no ceremony, and 2026 suspended competitive prizes. FENAVID 2022 is still missing the fiction feature, the international documentary, both SIGNIS prizes, and the audience award. FENAVID 2024 does not name an audience award or a Bolivian feature. FENAVID 2025 does not name SIGNIS or the audience award.
- IFTA 2022 stored only Best Film. The page did not bold the other film prizes.
- Tokyo 2022, 2025, and 2026 stored only the Grand Prix. Director, actor, and actress were not in the parsed prize list.
- Guadalajara is missing one of the two prizes in 2024, 2025, and 2026. Morelia 2026 is missing the documentary.
- Busan 2025 stored one winner. The page did not name a second New Currents or Kim Jiseok film.
- Sundance 2025 is missing four directing awards.
- Globe documentary prizes are not collected.
- Early Silicon Valley, the personal-computer era, and the Age of Exploration are still empty. The statements that were checked did not name a film inside those eras. Forty-four Wikipedia categories returned no members, including “American films”, “French films”, and “Films set in the United States”. Country totals still come from Wikidata `P495` and `P840`.
- The 20th-century era stores 576 of the 2,096 films the Wikidata search reported.
- The thirteen country codes that had tags and no place row now have one. Yugoslavia is a historical place, not a modern country, and it is not copied onto the successor states.
- Category crawls stop at 70 or 100 pages, so the large eras are samples of the Wikipedia category, not the whole category.
- Redirecting category members were dropped on the original graph build. The builder now keeps the redirect source. The current JSON was not rebuilt, so those members are still absent.
- No preview URL.

<!-- search-metadata-start -->
## Search metadata

Generated by `scripts/build_metadata.py`. Each field is present only when Wikidata or the vSeeBox catalog had that statement. Percents are of the verified titles in `data/catalog/metadata.json`.

Verified titles: 806. Of those, 135 were added in this build after a Wikidata P345 IMDb id matched a catalog title. The rest were already in `data/catalog/matches.json`.

| Field | Titles | Percent |
| --- | ---: | ---: |
| Director (P57) | 767 | 95.2 |
| Cast, top billed (P161) | 677 | 84.0 |
| Screenwriter (P58) | 639 | 79.3 |
| Genre (P136) | 759 | 94.2 |
| Narrative location (P840) | 344 | 42.7 |
| Set in a country, after rollup | 290 | 36.0 |
| Country of origin (P495) | 788 | 97.8 |
| Original language (P364) | 761 | 94.4 |
| Main subject (P921) | 287 | 35.6 |
| Narrative period, existing era id | 106 | 13.2 |
| Runtime (P2047) | 729 | 90.4 |
| Publication date (P577) | 779 | 96.7 |
| Alias in English, Spanish, or the original language | 534 | 66.3 |
| Based on (P144) | 186 | 23.1 |
| Series (P179) | 48 | 6.0 |
| Wikidata id | 788 | 97.8 |
| IMDb id | 788 | 97.8 |

A city or region in P840 is kept, and it is also stored as a country when P17, a P131 chain, or a single P1366 successor names one. Several successors are not collapsed into one modern country. UN M49 region and continent codes come from the place tree, not from a guess about the story.
<!-- search-metadata-end -->

## Ratings and new releases, 2026-12-10

Before this pass the site stored no ratings. IMDb, Rotten Tomatoes, and Metacritic coverage of the dataset was 0.

The denominator is the unique films in the awards file and the history graph, counted once: 4,910 titles. A film with no IMDb id counts as missing. Extra catalog ids stored beside the dataset are not in the denominator.

| | Titles | Share |
| --- | ---: | ---: |
| IMDb rating | 4,553 | 92.7% |
| Rotten Tomatoes | 2,038 | 41.5% |
| Metacritic | 1,296 | 26.4% |

IMDb `averageRating` and `numVotes` are copied from `title.ratings.tsv.gz` and joined on the IMDb id. The file was captured on 2026-12-10. Rotten Tomatoes and Metacritic are Wikidata P444 values with qualifier P447 (Q105584 and Q150248). The latest P585 point-in-time is kept. Two different values on that date are both dropped. A score written as 7.9/10 is not turned into a percent. OMDb was not called.

CODA (`tt10366460`, Q104686893) is IMDb 8.0 with 235,620 votes from the IMDb dataset, Rotten Tomatoes 94% reviewed 2022-11-29, and Metacritic 72 reviewed 2025-08-30. Both critic scores come from Wikidata.

New releases are titles the vSeeBox catalog returned whose publication date falls in the 12 months ending on the Chicago day of the crawl, 2025-12-10 through 2026-12-10.

| | Titles |
| --- | ---: |
| On vSeeBox with a date in that window | 4,458 |
| Date from Wikidata P577 | 766 |
| Date from the vSeeBox `release_date` field | 3,692 |

A United States P291 statement wins when Wikidata has one. Otherwise the earliest month or day is kept. Year-only Wikidata values are ignored. When Wikidata has a month or day outside the window, the catalog date is not used as a fallback. The catalog `year` field is not a date. The vSeeBox `/new` feed is recently added, so it is not this list. The page drops a stored title once its date leaves the rolling 12-month window. 115 title lookups answered HTTP 502 on the first pass; the retry recovered 3 titles that belonged in the window.

## Country tags, 2026-12-11

The denominator is every on-vSeeBox title in `data/catalog/matches.json`: 3,444 titles (3,321 films and 123 shows). Before is the previous `/world` map, which counted graph geo tags whose place id starts with `country:` and whose title is on the box. Made-in there is role `origin`. Set-in is role `setting`. After the sourced pass is Wikidata, the English Wikipedia infobox country line, and the vSeeBox `countries` field. After the text pass, a reviewed Wikipedia quote fills a field the sourced file left empty. Filming locations (Wikidata P915) are stored and are not counted in either column.

| | Before | After sourced | After text |
| --- | ---: | ---: | ---: |
| Made-in films | 1,470 | 3,306 | 3,307 |
| Made-in shows | 11 | 123 | 123 |
| Made-in titles | 1,481 | 3,429 | 3,430 |
| Made-in countries | 70 | 100 | 100 |
| Set-in films | 934 | 1,885 | 1,940 |
| Set-in shows | 3 | 31 | 35 |
| Set-in titles | 937 | 1,916 | 1,975 |
| Set-in countries | 75 | 103 | 103 |
| Countries with either | 95 | 126 | 126 |
| Titles with either | 1,494 | 3,436 | 3,436 |

3,426 of 3,444 titles already had a Wikidata id (99.5%). The other 18 have no IMDb id on the match, so a P345 lookup did not run. A title-and-year search with a film or series type check matched none of them. Made-in uses P495, then the infobox `country` parameter (8 titles), then the vSeeBox `countries` field (31 titles). Set-in uses P840 only, rolled through P17, a P131 walk, or one non-deprecated P1366 successor. The Qing dynasty has three successors, so those films are not tagged Taiwan. The Soviet Union has many successors and Czechoslovakia has none, so neither is copied onto a modern country. Those titles, and the same kind of production state (Yugoslavia, the German Reich, East Germany), are listed as the state itself, for example “Soviet Union (historical)”. The made-in line on `/world` counts them, so it reads 3,444 of 3,444. The modern-country columns in the table above do not: Come and See stays out of Russia, and The Cremator stays out of the Czech Republic. 1,361 titles have a filming location. It is not made-in and it is not set-in.

The text pass kept 63 labels and the quote check dropped none. A sample of 25, drawn with seed `20261211`, was read again against the snapshot. 25 were right, so precision is 25/25. Quotes that were read and not kept include: The Odyssey (filmed in Malta, Turkey, and England; the story is the Mediterranean), Five Weeks in a Balloon (set in Africa, filmed in California), 24: Redemption (a United States inauguration is the clock, not the setting), Sisu: Road to Revenge (the previous film’s Lapland setting, and Estonia as a filming location), Nimona (Eugene Lee Yang is a person), Tai Chi II (the Qing dynasty), Nate and Hayes (a United States release title; the story is the South Pacific), and The Creator (Los Angeles is a past detonation, not the stated setting).
