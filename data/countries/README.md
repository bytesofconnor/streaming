# Country labels

`sourced.json` is every on-vSeeBox title. `madeIn` is the production country. `setIn` is the narrative location, rolled up to one modern country. `historicalMadeIn` is a production state that has several successors, or none, such as the Soviet Union. It is listed as “Soviet Union (historical)” and is not copied onto a modern country. `filmedIn` is Wikidata P915 and is not counted as either.

Rebuild the sourced file from the repo root:

```bash
python3 scripts/build_countries.py
```

That uses Wikidata P345 when a title has an IMDb id, then the title and year with a film or series type check. Made-in comes from P495, then the English Wikipedia infobox `country` parameter, then the vSeeBox `countries` field. Set-in comes from P840. Cities and regions use P17 or a P131 walk. A historical state is kept only when P1366 names one successor. Language and the title string are not used.

## Text labels for what is still missing

`ai-labels.json` fills a made-in or set-in field only when the sourced file left that field empty. Each label has an evidence quote, the Wikipedia URL, the revision id, and `method` `ai-assisted`.

To label new titles later:

1. Run `python3 scripts/build_countries.py`. Titles that are still missing a field are written to `snapshots.json` with the Wikipedia lead, infobox country line, and plot.
2. Read those snapshots. For each field you can support, add a label whose quote is copied from that snapshot and names the country, or a city or region in `places.json` that resolves to it. Leave the field out when the text does not say. Do not use the language, the cast, or the title.
3. Run `node --experimental-strip-types scripts/validate_country_labels.mts`. It drops a label when the quote is not in the snapshot, the revision does not match, the quote does not name the country, a set-in quote has no setting phrase, or the sourced file already has that field.
4. Sample 25 kept labels with seed `20261211` and read them again before raising the floor in `data/audit/baseline.json`.

Sourced values always win. The map counts text labels with the others and can say “from Wikipedia text” on the title.
