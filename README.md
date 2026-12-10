# vSeeBox Remote

A phone page for the projector. You ask for a game, a channel, or a title. The page answers with the Heat Live number to punch in, or which vSeeBox app to open and what to say.

It does not control the box. ADB and debugging are not part of this app, and neither is the watchonvseebox Play on TV account.

## Deploy on Vercel

1. Import this repo in Vercel. Framework preset: Next.js.
2. Leave the build command as `npm run build` and the output as Next’s default.
3. No environment variables are required. There is no passcode and no database in v1.
4. Open the deployed HTTPS URL on an iPhone. The mic uses the Web Speech API in Safari. If the mic is unavailable, type the request. Speech only works on HTTPS, which Vercel provides.

## What’s on the home screen

The mic sits on the home screen. Under it: this week’s football, what’s live, new arrivals, awards, history, and the world map. Movies, shows, and US sports are linked from home.

Football scores and crests come from the public ESPN site API, because the vSeeBox sports feed only has NFL, NBA, NHL, MLB, college football, college basketball, and MLS, and those games have no scores. Channel numbers come from the vSeeBox guide. Peacock is called out as a streaming service, not a Heat Live channel.

## Data

Live listings, the catalog, and US sports are fetched from `https://watchonvseebox.com/api/v1` and cached in Next.js (`use cache`). The public API allows about 120 requests a minute per IP. Don’t page the full channel list on every request.

Awards, history, and the map are generated JSON, shaped like the Convex tables a later version can use:

- `data/awards/awards.json` — films (Wikidata QID when we have one), award entries, omissions
- `data/graph/graph.json` — eras, places, era tags, geo tags, each tag with its source
- `data/catalog/matches.json` — vSeeBox matches. A “Not on vSeeBox” badge is only shown after a search missed.

Refresh them from the repo root:

```bash
python3 scripts/build_awards.py
python3 scripts/build_graph.py
python3 scripts/match_vsee.py
```

`build_awards.py` reads English Wikipedia ceremony pages and a few official or press pages that were checked by hand. If a year can’t be verified, it is listed under omissions and left blank. `build_graph.py` uses Wikipedia categories and Wikidata (P2408, P840, P921, P136, P495, P17, P131, P1366). A future sub-era is applied only when a category or a Wikidata year says so. Historical states become modern countries only when Wikidata says one replaced the other.

`match_vsee.py` searches the catalog by IMDb id, then by title and year. It sleeps between calls. It checks award films first, then a capped history sample. When a match has a `poster`, that URL is stored with `source: "watchonvseebox"`. The title API has no backdrop field.

## Artwork

Only real images are shown.

1. The `poster` field from watchonvseebox, when the title payload includes one. If that URL is already on the TMDB image CDN (`image.tmdb.org` or `www.themoviedb.org/t/p/`), the app asks for the `original` rendition of that same file. Other catalog CDNs are used at the URL the API returned. The title payload has no backdrop field.
2. ESPN team logos and league logos for football crests. The largest logo in the payload is the one used.
3. Wikidata P3383 (film poster), P18 (image), and P154 (logo), and only when the Commons file’s license is public domain, CC0, CC BY, or CC BY-SA. `scripts/build_commons_art.py` writes `data/artwork/commons.json` and keeps the widest file for each role.
4. TMDB posters, backdrops, and logos, only if `TMDB_API_KEY` is set. The app does not sign up for a key. Without it, that adapter returns nothing.

`next/image` builds the srcset for raster files from those hosts. SVG logos from Commons stay a plain image, because Next will not optimize SVG. A title with a backdrop but no poster shows that backdrop blurred behind the name. A title with neither shows the name in type, not a made-up picture.

`python3 scripts/artwork_coverage.py` writes `data/artwork/coverage.json`.

## Later: Convex

v1 does not provision Convex and does not use Supabase. `lib/data/store.ts` is the only reader for the JSON. Watchlists, households, and a Letterboxd sync can move onto Convex later by replacing that module. `lib/household.ts` is a single-owner seam. `lib/letterboxd.ts` is an empty interface. `lib/resolve.ts` turns a request into a tune or search action and does not know about accounts, so a future “send to TV” device can call it.

## API notes

Channel numbers exist. A Heat Live channel looks like `{ number, name, slug, app_name }` on `/live/now` and `/live/channels/{slug}`. `/sports/games` returns those channel objects and no score. Soccer leagues are not on that endpoint. Title list pages are 48 items. `quality` on a title is the best copy. Each app under `available_on` has its own quality.
