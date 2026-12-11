# Stream City

A phone page for the projector. You ask for a game, a channel, or a title. The page answers with the Heat Live number to punch in, or which vSeeBox app to open and what to say.

It does not control the box. ADB and debugging are not part of this app, and neither is the watchonvseebox Play on TV account.

## Setup

Node 22. From the repo root:

```bash
npm ci
cp .env.example .env.local
npm run dev
```

## Environment

| Name | Required | What it does |
| --- | --- | --- |
| `TMDB_API_KEY` | No | When set, missing posters and backdrops can come from TMDB. Leave it empty and the app uses the vSeeBox poster field and licensed Commons files only. |

Copy `.env.example` to `.env.local`. No other variables are read. There is no passcode and no database in v1.

## Deploy on Vercel

The project name is `bytesofconnor-streaming`, so the deployment is `https://bytesofconnor-streaming.vercel.app`.

1. Import this repo. Framework preset: Next.js.
2. Install command: `npm ci`. Build command: `npm run build`. Output: Next’s default. Do not set a custom output directory.
3. Add `TMDB_API_KEY` only if you have a key. The build and the site both run without it.
4. Open the HTTPS URL on a phone. The mic uses the Web Speech API in Safari. If the mic is unavailable, type the search. Speech only works on HTTPS.

## Checks

GitHub Actions runs three jobs on pull requests and on `main`. The names to require in branch protection are `CI / checks`, `CI / accessibility`, and `CI / data`. Do not require `Auto-merge / automerge`; that job is what merges after the three succeed.

- `CI / checks` installs, lints, typechecks, runs the unit tests, and builds.
- `CI / accessibility` runs axe for WCAG 2.2 AA at 390×844 and 1920×1080.
- `CI / data` fails if the generated JSON breaks its shape, points at a missing id, or drops below `data/audit/baseline.json`.

Locally:

```bash
npm run lint
npm run typecheck
npm test
npm run test:data
npm run build && npm run test:a11y
```

## What’s on the home screen

The mic sits on the home screen. Under it: tonight’s soccer, what’s live, new arrivals, awards, history, and the world map. Movies, shows, and US sports are linked from home.

Soccer scores and crests come from the public ESPN site API, because the vSeeBox sports feed only has NFL, NBA, NHL, MLB, college football, college basketball, and MLS, and those games have no scores. A Heat Live number is shown only when a guide listing supports it. Peacock, Paramount+, ESPN+, Apple TV, FOX, and TUDN are named from the ESPN broadcaster when no number is confirmed. Southampton is always listed. `/football` redirects to `/soccer`.

## Data

Live listings, the catalog, and US sports are fetched from `https://watchonvseebox.com/api/v1` and cached in Next.js (`use cache`). The public API allows about 120 requests a minute per IP. Don’t page the full channel list on every request.

Awards, history, and the map are generated JSON, shaped like the Convex tables a later version can use:

- `data/awards/awards.json` — films (Wikidata QID when we have one), award entries, omissions
- `data/graph/graph.json` — eras, places, era tags, geo tags, each tag with its source
- `data/catalog/matches.json` — vSeeBox matches. Every published title has one, with a match key (`imdb:`, `tmdb:`, or exact `title:|year`). Misses are not stored.

Refresh them from the repo root:

```bash
python3 scripts/build_awards.py
python3 scripts/build_graph.py
python3 scripts/fill_history.py
python3 scripts/add_verified_awards.py
python3 scripts/publish_verified.py
python3 scripts/build_commons_art.py
npm run test:data
```

`fill_history.py` adds era tags from Wikidata P2408 and P921, from a subject's time period or part-of link, and from Wikipedia categories that say a work is set in or about that period. It does not treat a genre category as an era. `publish_verified.py` is the filter the site reads: a title is kept only when it matches a vSeeBox catalog row, and only when Wikidata says it is a film, television series, or miniseries. Empty eras and countries are dropped. `add_verified_awards.py` merges winners that were checked against an official page or a press report. `npm run test:data` fails if a published title has no match or if a published era or country is empty.

`build_awards.py` reads English Wikipedia ceremony pages and a few official or press pages that were checked by hand. If a year can’t be verified, it is listed under omissions and left blank. `build_graph.py` uses Wikipedia categories and Wikidata (P2408, P840, P921, P136, P495, P17, P131, P1366). A future sub-era is applied only when a category or a Wikidata year says so. Historical states become modern countries only when Wikidata says one replaced the other.

`publish_verified.py` matches the catalog by IMDb id, TMDB id, or the exact title and the same year. A year that is merely close does not count. The list API only serves pages 1–1000, so the movie index is that slice of the default sort and a title search covers anything past it. A row with no catalog poster is dropped, and Wikipedia disambiguators such as “(film)” are removed from titles. When a match has a `poster`, that URL is stored with `source: "watchonvseebox"`. The title API has no backdrop field.

## Artwork

Only real images are shown.

1. The `poster` field from watchonvseebox, when the title payload includes one. If that URL is already on the TMDB image CDN (`image.tmdb.org` or `www.themoviedb.org/t/p/`), the app asks for the `original` rendition of that same file. Other catalog CDNs are used at the URL the API returned. The title payload has no backdrop field.
2. ESPN team logos and league logos for soccer crests. The largest logo in the payload is the one used.
3. Wikidata P3383 (film poster), P18 (image), and P154 (logo), and only when the Commons file’s license is public domain, CC0, CC BY, or CC BY-SA. `scripts/build_commons_art.py` writes `data/artwork/commons.json` and keeps the widest file for each role.
4. TMDB posters, backdrops, and logos, only if `TMDB_API_KEY` is set. The app does not sign up for a key. Without it, that adapter returns nothing.

`next/image` builds the srcset for raster files from those hosts. SVG logos from Commons stay a plain image, because Next will not optimize SVG. A title with a backdrop but no poster shows that backdrop blurred behind the name. A title with neither shows the name in type, not a made-up picture.

`python3 scripts/artwork_coverage.py` writes `data/artwork/coverage.json`.

## Later: Convex

v1 does not provision Convex and does not use Supabase. `lib/data/store.ts` is the only reader for the JSON. Watchlists, households, and a Letterboxd sync can move onto Convex later by replacing that module. `lib/household.ts` is a single-owner seam. `lib/letterboxd.ts` is an empty interface. `lib/resolve.ts` turns a request into a tune or search action and does not know about accounts, so a future “send to TV” device can call it.

## API notes

Channel numbers exist. A Heat Live channel looks like `{ number, name, slug, app_name }` on `/live/now` and `/live/channels/{slug}`. `/sports/games` returns those channel objects and no score. Soccer leagues are not on that endpoint. Title list pages are 48 items. `quality` on a title is the best copy. Each app under `available_on` has its own quality.
