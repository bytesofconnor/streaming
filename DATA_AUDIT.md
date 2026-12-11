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

These are the counts after filling thin eras from Wikidata, dropping the pirate-genre mapping, and adding festival winners that an official page or a press report named. The award rows in this table are that pass. The 2011–2026 section below replaces them: 3,446 films and 7,287 entries.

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

## Awards, 2011–2026

Counted on 2026-12-11 from `data/awards/awards.json` after every entry was stamped with `availability`. A title is on vSeeBox only when `availability` is `on-vseebox`, which means a watchonvseebox search hit. `not-on-vseebox` means the search ran and missed. The awards pages and the home awards row list on-vseebox titles only. The full lineup stays in the file.

The previous file covered 2022–2026, so every 2011–2021 before-count is 0. “On-box titles” is unique films that year, not prize rows. A film that wins two prizes counts once.

| | Before | After |
| --- | ---: | ---: |
| Films | 746 | 3446 |
| Entries | 1849 | 7287 |
| Winner rows | 518 | 1654 |
| Nominee rows | 1123 | 3524 |
| Competition rows | 208 | 2109 |
| Films with an IMDb id | 623 | 3070 |
| Films with a Wikidata id | 627 | 3096 |
| Unique on-box titles | 545 | 2197 |
| On-box entry rows | 1556 | 5512 |

Two later years are lower because a previous title-only catalog hit did not survive a resolved film. Galway 2025 *Christy* and Mar del Plata 2023 *Motherland* stay in the lineup as `not-on-vseebox`, and the awards pages do not list them. The 2022 Sundance lineup name Sirens matched a show, so that row is `not-on-vseebox` as well. Other year-to-year film-id dips are the same movie resolved from two unresolved ids onto one Wikidata id.

### On-box titles, winners, nominees, and competition

| Body | Year | Winners | Nominees | Competition | On-box before | On-box after |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Academy Awards | 2011 | 11 | 46 | 0 | 0 | 24 |
| Academy Awards | 2012 | 11 | 47 | 0 | 0 | 31 |
| Academy Awards | 2013 | 11 | 49 | 0 | 0 | 27 |
| Academy Awards | 2014 | 11 | 48 | 0 | 0 | 24 |
| Academy Awards | 2015 | 11 | 47 | 0 | 0 | 30 |
| Academy Awards | 2016 | 11 | 47 | 0 | 0 | 33 |
| Academy Awards | 2017 | 11 | 48 | 0 | 0 | 30 |
| Academy Awards | 2018 | 11 | 47 | 0 | 0 | 30 |
| Academy Awards | 2019 | 11 | 47 | 0 | 0 | 28 |
| Academy Awards | 2020 | 11 | 47 | 0 | 0 | 29 |
| Academy Awards | 2021 | 11 | 46 | 0 | 0 | 29 |
| Academy Awards | 2022 | 11 | 48 | 0 | 28 | 28 |
| Academy Awards | 2023 | 11 | 47 | 0 | 32 | 32 |
| Academy Awards | 2024 | 11 | 49 | 0 | 27 | 27 |
| Academy Awards | 2025 | 11 | 49 | 0 | 25 | 25 |
| Academy Awards | 2026 | 11 | 47 | 0 | 27 | 27 |
| Golden Globe Awards | 2011 | 12 | 46 | 0 | 0 | 30 |
| Golden Globe Awards | 2012 | 12 | 47 | 0 | 0 | 33 |
| Golden Globe Awards | 2013 | 12 | 47 | 0 | 0 | 32 |
| Golden Globe Awards | 2014 | 12 | 46 | 0 | 0 | 28 |
| Golden Globe Awards | 2015 | 12 | 48 | 0 | 0 | 32 |
| Golden Globe Awards | 2016 | 12 | 46 | 0 | 0 | 37 |
| Golden Globe Awards | 2017 | 12 | 48 | 0 | 0 | 32 |
| Golden Globe Awards | 2018 | 12 | 48 | 0 | 0 | 31 |
| Golden Globe Awards | 2019 | 12 | 47 | 0 | 0 | 31 |
| Golden Globe Awards | 2020 | 12 | 47 | 0 | 0 | 32 |
| Golden Globe Awards | 2021 | 12 | 48 | 0 | 0 | 34 |
| Golden Globe Awards | 2022 | 12 | 47 | 0 | 26 | 30 |
| Golden Globe Awards | 2023 | 12 | 47 | 0 | 34 | 34 |
| Golden Globe Awards | 2024 | 12 | 59 | 0 | 31 | 31 |
| Golden Globe Awards | 2025 | 12 | 59 | 0 | 38 | 38 |
| Golden Globe Awards | 2026 | 12 | 58 | 0 | 33 | 33 |
| BAFTA Film Awards | 2011 | 9 | 33 | 0 | 0 | 18 |
| BAFTA Film Awards | 2012 | 10 | 35 | 0 | 0 | 25 |
| BAFTA Film Awards | 2013 | 10 | 38 | 0 | 0 | 25 |
| BAFTA Film Awards | 2014 | 10 | 38 | 0 | 0 | 23 |
| BAFTA Film Awards | 2015 | 10 | 37 | 0 | 0 | 27 |
| BAFTA Film Awards | 2016 | 10 | 38 | 0 | 0 | 28 |
| BAFTA Film Awards | 2017 | 10 | 39 | 0 | 0 | 28 |
| BAFTA Film Awards | 2018 | 10 | 37 | 0 | 0 | 28 |
| BAFTA Film Awards | 2019 | 10 | 37 | 0 | 0 | 26 |
| BAFTA Film Awards | 2020 | 10 | 38 | 0 | 0 | 28 |
| BAFTA Film Awards | 2021 | 11 | 47 | 0 | 0 | 33 |
| BAFTA Film Awards | 2022 | 11 | 47 | 0 | 33 | 33 |
| BAFTA Film Awards | 2023 | 11 | 47 | 0 | 31 | 31 |
| BAFTA Film Awards | 2024 | 11 | 48 | 0 | 25 | 25 |
| BAFTA Film Awards | 2025 | 11 | 47 | 0 | 29 | 29 |
| BAFTA Film Awards | 2026 | 11 | 46 | 0 | 25 | 25 |
| Cannes Film Festival | 2011 | 9 | 0 | 41 | 0 | 24 |
| Cannes Film Festival | 2012 | 8 | 0 | 42 | 0 | 25 |
| Cannes Film Festival | 2013 | 8 | 0 | 38 | 0 | 26 |
| Cannes Film Festival | 2014 | 9 | 0 | 38 | 0 | 25 |
| Cannes Film Festival | 2015 | 9 | 0 | 38 | 0 | 22 |
| Cannes Film Festival | 2016 | 9 | 0 | 39 | 0 | 30 |
| Cannes Film Festival | 2017 | 9 | 0 | 37 | 0 | 25 |
| Cannes Film Festival | 2018 | 9 | 0 | 39 | 0 | 23 |
| Cannes Film Festival | 2019 | 9 | 0 | 39 | 0 | 26 |
| Cannes Film Festival | 2020 | 0 | 0 | 0 | 0 | 0 |
| Cannes Film Festival | 2021 | 10 | 0 | 44 | 0 | 32 |
| Cannes Film Festival | 2022 | 10 | 0 | 41 | 10 | 37 |
| Cannes Film Festival | 2023 | 8 | 0 | 41 | 19 | 34 |
| Cannes Film Festival | 2024 | 8 | 0 | 40 | 23 | 39 |
| Cannes Film Festival | 2025 | 9 | 0 | 42 | 21 | 38 |
| Cannes Film Festival | 2026 | 9 | 0 | 41 | 9 | 13 |
| Venice Film Festival | 2011 | 6 | 0 | 23 | 0 | 15 |
| Venice Film Festival | 2012 | 6 | 0 | 18 | 0 | 9 |
| Venice Film Festival | 2013 | 7 | 0 | 20 | 0 | 11 |
| Venice Film Festival | 2014 | 7 | 0 | 20 | 0 | 9 |
| Venice Film Festival | 2015 | 7 | 0 | 21 | 0 | 15 |
| Venice Film Festival | 2016 | 8 | 0 | 20 | 0 | 12 |
| Venice Film Festival | 2017 | 7 | 0 | 21 | 0 | 16 |
| Venice Film Festival | 2018 | 7 | 0 | 21 | 0 | 19 |
| Venice Film Festival | 2019 | 7 | 0 | 21 | 0 | 14 |
| Venice Film Festival | 2020 | 7 | 0 | 18 | 0 | 11 |
| Venice Film Festival | 2021 | 7 | 0 | 21 | 0 | 18 |
| Venice Film Festival | 2022 | 7 | 0 | 23 | 16 | 16 |
| Venice Film Festival | 2023 | 7 | 0 | 23 | 6 | 20 |
| Venice Film Festival | 2024 | 7 | 0 | 21 | 6 | 19 |
| Venice Film Festival | 2025 | 7 | 0 | 21 | 5 | 19 |
| Venice Film Festival | 2026 | 7 | 0 | 21 | 2 | 3 |
| Sundance Film Festival | 2011 | 12 | 0 | 58 | 0 | 29 |
| Sundance Film Festival | 2012 | 12 | 0 | 0 | 0 | 7 |
| Sundance Film Festival | 2013 | 12 | 0 | 0 | 0 | 4 |
| Sundance Film Festival | 2014 | 12 | 0 | 56 | 0 | 34 |
| Sundance Film Festival | 2015 | 12 | 0 | 56 | 0 | 44 |
| Sundance Film Festival | 2016 | 12 | 0 | 55 | 0 | 36 |
| Sundance Film Festival | 2017 | 12 | 0 | 56 | 0 | 38 |
| Sundance Film Festival | 2018 | 12 | 0 | 56 | 0 | 43 |
| Sundance Film Festival | 2019 | 4 | 0 | 56 | 0 | 43 |
| Sundance Film Festival | 2020 | 12 | 0 | 56 | 0 | 42 |
| Sundance Film Festival | 2021 | 12 | 0 | 39 | 0 | 31 |
| Sundance Film Festival | 2022 | 12 | 0 | 40 | 10 | 30 |
| Sundance Film Festival | 2023 | 12 | 0 | 48 | 9 | 34 |
| Sundance Film Festival | 2024 | 12 | 0 | 40 | 8 | 33 |
| Sundance Film Festival | 2025 | 12 | 0 | 40 | 8 | 29 |
| Sundance Film Festival | 2026 | 12 | 0 | 40 | 2 | 17 |
| Berlin International Film Festival | 2011 | 7 | 0 | 16 | 0 | 5 |
| Berlin International Film Festival | 2012 | 7 | 0 | 18 | 0 | 7 |
| Berlin International Film Festival | 2013 | 7 | 0 | 19 | 0 | 9 |
| Berlin International Film Festival | 2014 | 7 | 0 | 20 | 0 | 8 |
| Berlin International Film Festival | 2015 | 8 | 0 | 19 | 0 | 12 |
| Berlin International Film Festival | 2016 | 6 | 0 | 18 | 0 | 8 |
| Berlin International Film Festival | 2017 | 7 | 0 | 18 | 0 | 9 |
| Berlin International Film Festival | 2018 | 7 | 0 | 19 | 0 | 14 |
| Berlin International Film Festival | 2019 | 7 | 0 | 16 | 0 | 11 |
| Berlin International Film Festival | 2020 | 6 | 0 | 18 | 0 | 9 |
| Berlin International Film Festival | 2021 | 7 | 0 | 15 | 0 | 8 |
| Berlin International Film Festival | 2022 | 7 | 0 | 18 | 12 | 11 |
| Berlin International Film Festival | 2023 | 7 | 0 | 19 | 16 | 16 |
| Berlin International Film Festival | 2024 | 7 | 0 | 20 | 17 | 17 |
| Berlin International Film Festival | 2025 | 7 | 0 | 19 | 16 | 16 |
| Berlin International Film Festival | 2026 | 7 | 0 | 22 | 11 | 11 |
| Asian Film Awards | 2011 | 5 | 22 | 0 | 0 | 8 |
| Asian Film Awards | 2012 | 5 | 22 | 0 | 0 | 7 |
| Asian Film Awards | 2013 | 5 | 20 | 0 | 0 | 8 |
| Asian Film Awards | 2014 | 5 | 21 | 0 | 0 | 7 |
| Asian Film Awards | 2015 | 5 | 24 | 0 | 0 | 9 |
| Asian Film Awards | 2016 | 5 | 21 | 0 | 0 | 12 |
| Asian Film Awards | 2017 | 5 | 20 | 0 | 0 | 10 |
| Asian Film Awards | 2018 | 5 | 21 | 0 | 0 | 11 |
| Asian Film Awards | 2019 | 5 | 20 | 0 | 0 | 8 |
| Asian Film Awards | 2020 | 7 | 22 | 0 | 0 | 8 |
| Asian Film Awards | 2021 | 5 | 19 | 0 | 0 | 6 |
| Asian Film Awards | 2022 | 0 | 0 | 0 | 0 | 0 |
| Asian Film Awards | 2023 | 5 | 21 | 0 | 3 | 11 |
| Asian Film Awards | 2024 | 5 | 20 | 0 | 10 | 10 |
| Asian Film Awards | 2025 | 5 | 20 | 0 | 11 | 11 |
| Asian Film Awards | 2026 | 0 | 0 | 0 | 0 | 0 |
| Golden Horse Awards | 2011 | 4 | 13 | 0 | 0 | 4 |
| Golden Horse Awards | 2012 | 4 | 16 | 0 | 0 | 2 |
| Golden Horse Awards | 2013 | 5 | 20 | 0 | 0 | 7 |
| Golden Horse Awards | 2014 | 5 | 20 | 0 | 0 | 6 |
| Golden Horse Awards | 2015 | 5 | 20 | 0 | 0 | 8 |
| Golden Horse Awards | 2016 | 5 | 19 | 0 | 0 | 6 |
| Golden Horse Awards | 2017 | 5 | 20 | 0 | 0 | 5 |
| Golden Horse Awards | 2018 | 5 | 20 | 0 | 0 | 9 |
| Golden Horse Awards | 2019 | 5 | 18 | 0 | 0 | 2 |
| Golden Horse Awards | 2020 | 5 | 20 | 0 | 0 | 2 |
| Golden Horse Awards | 2021 | 5 | 18 | 0 | 0 | 3 |
| Golden Horse Awards | 2022 | 5 | 20 | 0 | 4 | 4 |
| Golden Horse Awards | 2023 | 5 | 19 | 0 | 6 | 6 |
| Golden Horse Awards | 2024 | 5 | 20 | 0 | 8 | 8 |
| Golden Horse Awards | 2025 | 5 | 20 | 0 | 4 | 4 |
| Golden Horse Awards | 2026 | 5 | 20 | 0 | 3 | 3 |
| Busan International Film Festival | 2011 | 2 | 0 | 13 | 0 | 0 |
| Busan International Film Festival | 2012 | 2 | 0 | 10 | 0 | 0 |
| Busan International Film Festival | 2013 | 2 | 0 | 12 | 0 | 2 |
| Busan International Film Festival | 2014 | 1 | 0 | 12 | 0 | 1 |
| Busan International Film Festival | 2015 | 2 | 0 | 8 | 0 | 0 |
| Busan International Film Festival | 2016 | 2 | 0 | 11 | 0 | 3 |
| Busan International Film Festival | 2017 | 4 | 0 | 10 | 0 | 3 |
| Busan International Film Festival | 2018 | 4 | 0 | 10 | 0 | 5 |
| Busan International Film Festival | 2019 | 4 | 0 | 14 | 0 | 2 |
| Busan International Film Festival | 2020 | 4 | 0 | 10 | 0 | 0 |
| Busan International Film Festival | 2021 | 5 | 0 | 11 | 0 | 3 |
| Busan International Film Festival | 2022 | 5 | 0 | 18 | 0 | 3 |
| Busan International Film Festival | 2023 | 6 | 0 | 10 | 2 | 4 |
| Busan International Film Festival | 2024 | 4 | 0 | 10 | 1 | 1 |
| Busan International Film Festival | 2025 | 2 | 0 | 14 | 0 | 5 |
| Busan International Film Festival | 2026 | 2 | 0 | 13 | 0 | 0 |
| Tokyo International Film Festival | 2011 | 4 | 0 | 0 | 0 | 3 |
| Tokyo International Film Festival | 2012 | 4 | 0 | 0 | 0 | 0 |
| Tokyo International Film Festival | 2013 | 4 | 0 | 0 | 0 | 1 |
| Tokyo International Film Festival | 2014 | 4 | 0 | 0 | 0 | 2 |
| Tokyo International Film Festival | 2015 | 4 | 0 | 0 | 0 | 1 |
| Tokyo International Film Festival | 2016 | 4 | 0 | 0 | 0 | 1 |
| Tokyo International Film Festival | 2017 | 4 | 0 | 0 | 0 | 2 |
| Tokyo International Film Festival | 2018 | 4 | 0 | 0 | 0 | 1 |
| Tokyo International Film Festival | 2019 | 4 | 0 | 0 | 0 | 1 |
| Tokyo International Film Festival | 2020 | 0 | 0 | 0 | 0 | 0 |
| Tokyo International Film Festival | 2021 | 4 | 0 | 0 | 0 | 0 |
| Tokyo International Film Festival | 2022 | 4 | 0 | 0 | 0 | 1 |
| Tokyo International Film Festival | 2023 | 4 | 0 | 0 | 2 | 2 |
| Tokyo International Film Festival | 2024 | 4 | 0 | 0 | 2 | 2 |
| Tokyo International Film Festival | 2025 | 5 | 0 | 0 | 1 | 2 |
| Tokyo International Film Festival | 2026 | 4 | 0 | 0 | 0 | 0 |
| Ariel Awards | 2011 | 0 | 0 | 0 | 0 | 0 |
| Ariel Awards | 2012 | 0 | 0 | 0 | 0 | 0 |
| Ariel Awards | 2013 | 5 | 14 | 0 | 0 | 1 |
| Ariel Awards | 2014 | 5 | 20 | 0 | 0 | 3 |
| Ariel Awards | 2015 | 5 | 20 | 0 | 0 | 4 |
| Ariel Awards | 2016 | 5 | 19 | 0 | 0 | 3 |
| Ariel Awards | 2017 | 5 | 17 | 0 | 0 | 5 |
| Ariel Awards | 2018 | 5 | 19 | 0 | 0 | 3 |
| Ariel Awards | 2019 | 5 | 16 | 0 | 0 | 5 |
| Ariel Awards | 2020 | 5 | 16 | 0 | 0 | 4 |
| Ariel Awards | 2021 | 5 | 21 | 0 | 0 | 5 |
| Ariel Awards | 2022 | 5 | 12 | 0 | 0 | 3 |
| Ariel Awards | 2023 | 5 | 20 | 0 | 5 | 5 |
| Ariel Awards | 2024 | 5 | 19 | 0 | 10 | 10 |
| Ariel Awards | 2025 | 5 | 20 | 0 | 6 | 6 |
| Ariel Awards | 2026 | 6 | 19 | 0 | 3 | 3 |
| FICG Guadalajara | 2011 | 2 | 0 | 0 | 0 | 0 |
| FICG Guadalajara | 2012 | 2 | 0 | 0 | 0 | 0 |
| FICG Guadalajara | 2013 | 2 | 0 | 0 | 0 | 0 |
| FICG Guadalajara | 2014 | 2 | 0 | 0 | 0 | 0 |
| FICG Guadalajara | 2015 | 2 | 0 | 0 | 0 | 2 |
| FICG Guadalajara | 2016 | 2 | 0 | 0 | 0 | 1 |
| FICG Guadalajara | 2017 | 2 | 0 | 0 | 0 | 0 |
| FICG Guadalajara | 2018 | 2 | 0 | 0 | 0 | 0 |
| FICG Guadalajara | 2019 | 2 | 0 | 0 | 0 | 1 |
| FICG Guadalajara | 2020 | 2 | 0 | 0 | 0 | 0 |
| FICG Guadalajara | 2021 | 2 | 0 | 0 | 0 | 0 |
| FICG Guadalajara | 2022 | 2 | 0 | 0 | 1 | 1 |
| FICG Guadalajara | 2023 | 2 | 0 | 0 | 1 | 1 |
| FICG Guadalajara | 2024 | 2 | 0 | 0 | 0 | 1 |
| FICG Guadalajara | 2025 | 1 | 0 | 0 | 1 | 1 |
| FICG Guadalajara | 2026 | 1 | 0 | 0 | 0 | 0 |
| Morelia International Film Festival | 2011 | 1 | 0 | 0 | 0 | 0 |
| Morelia International Film Festival | 2012 | 1 | 0 | 0 | 0 | 0 |
| Morelia International Film Festival | 2013 | 1 | 0 | 0 | 0 | 0 |
| Morelia International Film Festival | 2014 | 1 | 0 | 0 | 0 | 1 |
| Morelia International Film Festival | 2015 | 1 | 0 | 0 | 0 | 0 |
| Morelia International Film Festival | 2016 | 1 | 0 | 0 | 0 | 0 |
| Morelia International Film Festival | 2017 | 1 | 0 | 0 | 0 | 0 |
| Morelia International Film Festival | 2018 | 1 | 0 | 0 | 0 | 1 |
| Morelia International Film Festival | 2019 | 1 | 0 | 0 | 0 | 1 |
| Morelia International Film Festival | 2020 | 1 | 0 | 0 | 0 | 1 |
| Morelia International Film Festival | 2021 | 1 | 0 | 0 | 0 | 0 |
| Morelia International Film Festival | 2022 | 2 | 0 | 0 | 0 | 1 |
| Morelia International Film Festival | 2023 | 2 | 0 | 0 | 2 | 2 |
| Morelia International Film Festival | 2024 | 2 | 0 | 0 | 1 | 1 |
| Morelia International Film Festival | 2025 | 2 | 0 | 0 | 0 | 0 |
| Morelia International Film Festival | 2026 | 1 | 0 | 0 | 0 | 0 |
| Platino Awards | 2011 | 0 | 0 | 0 | 0 | 0 |
| Platino Awards | 2012 | 0 | 0 | 0 | 0 | 0 |
| Platino Awards | 2013 | 0 | 0 | 0 | 0 | 0 |
| Platino Awards | 2014 | 4 | 18 | 0 | 0 | 7 |
| Platino Awards | 2015 | 4 | 17 | 0 | 0 | 5 |
| Platino Awards | 2016 | 4 | 15 | 0 | 0 | 8 |
| Platino Awards | 2017 | 4 | 16 | 0 | 0 | 8 |
| Platino Awards | 2018 | 4 | 16 | 0 | 0 | 6 |
| Platino Awards | 2019 | 4 | 11 | 0 | 0 | 8 |
| Platino Awards | 2020 | 4 | 12 | 0 | 0 | 7 |
| Platino Awards | 2021 | 4 | 12 | 0 | 0 | 5 |
| Platino Awards | 2022 | 4 | 12 | 0 | 8 | 8 |
| Platino Awards | 2023 | 4 | 12 | 0 | 8 | 8 |
| Platino Awards | 2024 | 4 | 14 | 0 | 9 | 9 |
| Platino Awards | 2025 | 4 | 13 | 0 | 9 | 9 |
| Platino Awards | 2026 | 4 | 12 | 0 | 7 | 7 |
| Mar del Plata Film Festival | 2011 | 1 | 0 | 0 | 0 | 0 |
| Mar del Plata Film Festival | 2012 | 1 | 0 | 0 | 0 | 1 |
| Mar del Plata Film Festival | 2013 | 1 | 0 | 0 | 0 | 1 |
| Mar del Plata Film Festival | 2014 | 1 | 0 | 0 | 0 | 0 |
| Mar del Plata Film Festival | 2015 | 1 | 0 | 0 | 0 | 1 |
| Mar del Plata Film Festival | 2016 | 1 | 0 | 0 | 0 | 0 |
| Mar del Plata Film Festival | 2017 | 1 | 0 | 0 | 0 | 0 |
| Mar del Plata Film Festival | 2018 | 1 | 0 | 0 | 0 | 0 |
| Mar del Plata Film Festival | 2019 | 1 | 0 | 0 | 0 | 1 |
| Mar del Plata Film Festival | 2020 | 1 | 0 | 0 | 0 | 0 |
| Mar del Plata Film Festival | 2021 | 1 | 0 | 0 | 0 | 1 |
| Mar del Plata Film Festival | 2022 | 1 | 0 | 0 | 1 | 1 |
| Mar del Plata Film Festival | 2023 | 1 | 0 | 0 | 1 | 0 |
| Mar del Plata Film Festival | 2024 | 1 | 0 | 0 | 1 | 1 |
| Mar del Plata Film Festival | 2025 | 1 | 0 | 0 | 1 | 1 |
| Mar del Plata Film Festival | 2026 | 1 | 0 | 0 | 0 | 0 |
| FENAVID | 2011 | 0 | 0 | 0 | 0 | 0 |
| FENAVID | 2012 | 0 | 0 | 0 | 0 | 0 |
| FENAVID | 2013 | 0 | 0 | 0 | 0 | 0 |
| FENAVID | 2014 | 0 | 0 | 0 | 0 | 0 |
| FENAVID | 2015 | 0 | 0 | 0 | 0 | 0 |
| FENAVID | 2016 | 0 | 0 | 0 | 0 | 0 |
| FENAVID | 2017 | 0 | 0 | 0 | 0 | 0 |
| FENAVID | 2018 | 0 | 0 | 0 | 0 | 0 |
| FENAVID | 2019 | 0 | 0 | 0 | 0 | 0 |
| FENAVID | 2020 | 0 | 0 | 0 | 0 | 0 |
| FENAVID | 2021 | 0 | 0 | 0 | 0 | 0 |
| FENAVID | 2022 | 1 | 0 | 0 | 0 | 0 |
| FENAVID | 2023 | 6 | 0 | 0 | 0 | 0 |
| FENAVID | 2024 | 4 | 0 | 0 | 0 | 0 |
| FENAVID | 2025 | 2 | 0 | 0 | 0 | 0 |
| FENAVID | 2026 | 6 | 0 | 0 | 0 | 0 |
| IFTA Film & Drama Awards | 2011 | 4 | 13 | 0 | 0 | 6 |
| IFTA Film & Drama Awards | 2012 | 5 | 15 | 0 | 0 | 6 |
| IFTA Film & Drama Awards | 2013 | 5 | 16 | 0 | 0 | 5 |
| IFTA Film & Drama Awards | 2014 | 5 | 16 | 0 | 0 | 3 |
| IFTA Film & Drama Awards | 2015 | 5 | 17 | 0 | 0 | 8 |
| IFTA Film & Drama Awards | 2016 | 5 | 21 | 0 | 0 | 9 |
| IFTA Film & Drama Awards | 2017 | 3 | 12 | 0 | 0 | 7 |
| IFTA Film & Drama Awards | 2018 | 5 | 19 | 0 | 0 | 11 |
| IFTA Film & Drama Awards | 2019 | 0 | 0 | 0 | 0 | 0 |
| IFTA Film & Drama Awards | 2020 | 6 | 29 | 0 | 0 | 15 |
| IFTA Film & Drama Awards | 2021 | 5 | 20 | 0 | 0 | 10 |
| IFTA Film & Drama Awards | 2022 | 5 | 22 | 0 | 5 | 11 |
| IFTA Film & Drama Awards | 2023 | 5 | 25 | 0 | 13 | 12 |
| IFTA Film & Drama Awards | 2024 | 5 | 25 | 0 | 12 | 12 |
| IFTA Film & Drama Awards | 2025 | 5 | 23 | 0 | 11 | 11 |
| IFTA Film & Drama Awards | 2026 | 5 | 24 | 0 | 12 | 12 |
| Galway Film Fleadh | 2011 | 1 | 0 | 0 | 0 | 1 |
| Galway Film Fleadh | 2012 | 1 | 0 | 0 | 0 | 0 |
| Galway Film Fleadh | 2013 | 1 | 0 | 0 | 0 | 0 |
| Galway Film Fleadh | 2014 | 2 | 0 | 0 | 0 | 1 |
| Galway Film Fleadh | 2015 | 1 | 0 | 0 | 0 | 1 |
| Galway Film Fleadh | 2016 | 2 | 0 | 0 | 0 | 2 |
| Galway Film Fleadh | 2017 | 1 | 0 | 0 | 0 | 1 |
| Galway Film Fleadh | 2018 | 1 | 0 | 0 | 0 | 1 |
| Galway Film Fleadh | 2019 | 1 | 0 | 0 | 0 | 1 |
| Galway Film Fleadh | 2020 | 1 | 0 | 0 | 0 | 1 |
| Galway Film Fleadh | 2021 | 1 | 0 | 0 | 0 | 1 |
| Galway Film Fleadh | 2022 | 1 | 0 | 0 | 1 | 1 |
| Galway Film Fleadh | 2023 | 1 | 0 | 0 | 1 | 1 |
| Galway Film Fleadh | 2024 | 2 | 0 | 0 | 2 | 1 |
| Galway Film Fleadh | 2025 | 1 | 0 | 0 | 1 | 0 |
| Galway Film Fleadh | 2026 | 0 | 0 | 0 | 0 | 0 |
| Dublin International Film Festival | 2011 | 2 | 0 | 0 | 0 | 0 |
| Dublin International Film Festival | 2012 | 2 | 0 | 0 | 0 | 1 |
| Dublin International Film Festival | 2013 | 2 | 0 | 0 | 0 | 1 |
| Dublin International Film Festival | 2014 | 2 | 0 | 0 | 0 | 0 |
| Dublin International Film Festival | 2015 | 2 | 0 | 0 | 0 | 2 |
| Dublin International Film Festival | 2016 | 1 | 0 | 0 | 0 | 1 |
| Dublin International Film Festival | 2017 | 1 | 0 | 0 | 0 | 1 |
| Dublin International Film Festival | 2018 | 1 | 0 | 0 | 0 | 0 |
| Dublin International Film Festival | 2019 | 2 | 0 | 0 | 0 | 2 |
| Dublin International Film Festival | 2020 | 2 | 0 | 0 | 0 | 2 |
| Dublin International Film Festival | 2021 | 1 | 0 | 0 | 0 | 1 |
| Dublin International Film Festival | 2022 | 0 | 0 | 0 | 0 | 0 |
| Dublin International Film Festival | 2023 | 1 | 0 | 0 | 1 | 1 |
| Dublin International Film Festival | 2024 | 0 | 0 | 0 | 0 | 0 |
| Dublin International Film Festival | 2025 | 2 | 0 | 0 | 1 | 1 |
| Dublin International Film Festival | 2026 | 0 | 0 | 0 | 0 | 0 |

### Year range

| Body | Years in the file |
| --- | --- |
| Academy Awards | 2011–2026 |
| Golden Globe Awards | 2011–2026 |
| BAFTA Film Awards | 2011–2026. 2011 has 9 winners: the parsed table has no Best Director and no Best Documentary. |
| Cannes Film Festival | 2011–2026 except 2020, which was not held as a competition. Lineups are In Competition and Un Certain Regard. |
| Venice Film Festival | 2011–2026, main competition lineup plus the prize list. |
| Sundance Film Festival | 2011–2026 awards. The four competition sections are present except 2012 and 2013, where neither the year page nor a films-list page includes them. 2019 names four Grand Jury winners in prose and does not list the other eight slots. |
| Berlin International Film Festival | 2011–2026, including the main competition lineup. |
| Asian Film Awards | 2011–2021 and 2023–2025. No 2022 ceremony. 2026 competitive prizes were suspended, and the 19th page is missing. |
| Golden Horse Awards | 2011–2026. 2011 and 2012 have four winners: the 48th page has no screenplay prize. |
| Busan International Film Festival | 2011–2026. New Currents and Kim Jiseok through 2024. 2025 and 2026 store the section the festival renamed Competition. |
| Tokyo International Film Festival | 2011–2026 except 2020, whose edition page is missing. Several early years have the four main prizes from the hub table and no lineup. |
| Ariel Awards | 2013–2026. 2011 and 2012 have no English or Spanish ceremony page. |
| FICG Guadalajara | 2011–2026. |
| Morelia International Film Festival | 2011–2026. Documentaries are missing for 2011–2021 and 2026 because the fetched pages do not name them. |
| Platino Awards | 2014–2026. The awards began in 2014. |
| Mar del Plata Film Festival | 2011–2026, one Golden Ástor each year. |
| FENAVID | 2022–2026 only. 2011–2021 had no year-by-year list. |
| IFTA Film & Drama Awards | 2011–2018 and 2020–2026. There is no 2019 ceremony page. The 16th awards (2020) include Best Film (2019) and Best Film (2020), both stored under 2020. |
| Galway Film Fleadh | 2011–2025 Best Irish Film, from the official archive. 2014 and 2016 are joint winners. 2024 also has the Audience Award for Kneecap. No 2026 winner is listed. The archive spells one title Patrick's Days. |
| Dublin International Film Festival | 2011–2021, 2023, and 2025. 2022, 2024, and 2026 are not named on the festival page. |

Empty cells are omissions, not guesses. The 30 omission rows in the JSON name the page and the reason.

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
