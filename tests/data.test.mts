import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { coverageOf, labelProblem, mergeCountries, type AiLabel, type SourcedTitle } from "../lib/countries.ts";
import { inReleaseWindow } from "../lib/releases/select.ts";

type Film = {
  id?: string;
  title?: string;
  year?: number | null;
  altTitles?: unknown;
  wikidataId?: string | null;
  imdbId?: string | null;
};
type Entry = {
  id?: string;
  filmId?: string;
  bodyId?: string;
  year?: number;
  category?: string;
  result?: string;
  source?: string;
  availability?: string;
};

const root = new URL("..", import.meta.url);

function read(rel: string) {
  return JSON.parse(readFileSync(new URL(rel, root), "utf8"));
}

const awards = read("data/awards/awards.json");
const graph = read("data/graph/graph.json");
const matches = read("data/catalog/matches.json");
const baseline = read("data/audit/baseline.json");

function atLeast(actual: number, floor: number, label: string) {
  assert.ok(actual >= floor, `${label} is ${actual}, below the DATA_AUDIT floor of ${floor}`);
}

test("awards JSON matches the film and entry shape", () => {
  assert.equal(typeof awards.version, "number");
  assert.ok(Array.isArray(awards.films));
  assert.ok(Array.isArray(awards.entries));
  assert.ok(Array.isArray(awards.bodies));
  const ids = new Set<string>();
  for (const film of awards.films as Film[]) {
    assert.equal(typeof film.id, "string");
    assert.ok(film.id);
    assert.equal(ids.has(film.id as string), false);
    ids.add(film.id as string);
    assert.equal(typeof film.title, "string");
    assert.ok(film.title);
    assert.ok(film.year === null || typeof film.year === "number");
    assert.ok(Array.isArray(film.altTitles));
    assert.ok(film.wikidataId === null || typeof film.wikidataId === "string");
    assert.ok(film.imdbId === null || typeof film.imdbId === "string");
  }
  const bodyIds = new Set((awards.bodies as { id: string }[]).map((body) => body.id));
  for (const entry of awards.entries as Entry[]) {
    for (const key of ["id", "filmId", "bodyId", "category", "source"] as const) {
      assert.equal(typeof entry[key], "string", `${entry.id} missing ${key}`);
      assert.ok(entry[key]);
    }
    assert.equal(typeof entry.year, "number");
    assert.ok(["winner", "nominee", "competition"].includes(entry.result || ""));
    assert.ok(["on-vseebox", "not-on-vseebox", "unchecked"].includes(entry.availability || ""), `${entry.id} missing availability`);
    assert.ok(ids.has(entry.filmId as string), `dangling film ${entry.filmId}`);
    assert.ok(bodyIds.has(entry.bodyId as string), `dangling body ${entry.bodyId}`);
  }
  assert.equal(awards.coverage.films, awards.films.length);
  assert.equal(awards.coverage.entries, awards.entries.length);
  assert.equal(
    awards.coverage.winners,
    (awards.entries as Entry[]).filter((entry) => entry.result === "winner").length,
  );
});

test("history JSON matches the era and place shape", () => {
  const titleIds = new Set<string>();
  for (const title of graph.titles as Film[]) {
    assert.equal(typeof title.id, "string");
    assert.ok(title.id);
    assert.equal(titleIds.has(title.id as string), false);
    titleIds.add(title.id as string);
    assert.equal(typeof title.title, "string");
  }
  const eraIds = new Set((graph.eras as { id: string; parentId: string | null }[]).map((era) => era.id));
  for (const era of graph.eras as { id: string; name: string; parentId: string | null; start: number; end: number }[]) {
    assert.equal(typeof era.name, "string");
    assert.equal(typeof era.start, "number");
    assert.equal(typeof era.end, "number");
    if (era.parentId) assert.ok(eraIds.has(era.parentId), `dangling era parent ${era.parentId}`);
  }
  const placeIds = new Set((graph.places as { id: string }[]).map((place) => place.id));
  for (const place of graph.places as { id: string; name: string; parentId: string | null; level: string }[]) {
    assert.equal(typeof place.name, "string");
    assert.ok(["continent", "region", "country", "thematic", "historical"].includes(place.level));
    if (place.parentId) assert.ok(placeIds.has(place.parentId), `dangling place parent ${place.parentId}`);
  }
  for (const tag of graph.eraTags as { titleId: string; eraId: string; source: string }[]) {
    assert.ok(titleIds.has(tag.titleId), `dangling era title ${tag.titleId}`);
    assert.ok(eraIds.has(tag.eraId), `dangling era ${tag.eraId}`);
    assert.equal(typeof tag.source, "string");
    assert.ok(tag.source);
  }
  for (const tag of graph.geoTags as { titleId: string; placeId: string; role: string; source: string }[]) {
    assert.ok(titleIds.has(tag.titleId), `dangling geo title ${tag.titleId}`);
    assert.ok(placeIds.has(tag.placeId), `dangling place ${tag.placeId}`);
    assert.ok(["setting", "origin"].includes(tag.role));
    assert.ok(tag.source);
  }
  assert.equal(graph.coverage.titles, graph.titles.length);
  assert.equal(graph.coverage.eraTags, graph.eraTags.length);
  assert.equal(graph.coverage.geoTags, graph.geoTags.length);
});

test("catalog matches point at a film in the dataset", () => {
  const ids = new Set<string>([
    ...(awards.films as Film[]).map((film) => film.id as string),
    ...(graph.titles as Film[]).map((film) => film.id as string),
  ]);
  const seen = new Set<string>();
  for (const row of matches.matches as { filmId?: string; checked?: boolean; onVsee?: boolean; matchKey?: string; poster?: string | null; slug?: string; type?: string }[]) {
    assert.equal(typeof row.filmId, "string");
    assert.equal(seen.has(row.filmId as string), false);
    seen.add(row.filmId as string);
    assert.equal(row.checked, true);
    assert.equal(row.onVsee, true);
    assert.match(row.matchKey || "", /^(imdb:tt\d+|tmdb:\d+|title:.+\|\d{1,4})$/);
    if (row.poster) assert.match(row.poster, /^https:\/\//, `${row.filmId} poster is not a URL`);
    else assert.ok(row.slug && (row.type === "movie" || row.type === "show"), `${row.filmId} has no poster or title slug`);
    assert.ok(ids.has(row.filmId as string), `dangling match ${row.filmId}`);
  }
});

test("every published title has a vSeeBox match and no era or country is empty", () => {
  const byId = new Map((matches.matches as { filmId: string; onVsee: boolean; matchKey: string }[]).map((row) => [row.filmId, row]));
  const onBoxAwardIds = new Set(
    (awards.entries as Entry[])
      .filter((entry) => entry.availability === "on-vseebox")
      .map((entry) => entry.filmId as string),
  );
  const junk = /^(list of|lists of|timeline of|index of|outline of|portrayal of)\b/i;
  const requireMatch = (film: Film) => {
    assert.equal(junk.test(film.title || ""), false, `${film.title} is not a film or series`);
    assert.equal(/\([^)]*\b(?:film|tv series|television series|miniseries)\b[^)]*\)/i.test(film.title || ""), false, `${film.title} still has a disambiguator`);
    assert.equal(/^Q\d+$/.test(film.title || ""), false, `${film.title} is a bare Wikidata id`);
    assert.equal(/ in film$/i.test(film.title || ""), false, `${film.title} is a topic page`);
    const row = byId.get(film.id as string);
    assert.ok(row, `${film.title} has no vSeeBox match`);
    assert.equal(row?.onVsee, true);
    assert.match(row?.matchKey || "", /^(imdb:tt\d+|tmdb:\d+|title:.+\|\d{1,4})$/);
  };
  for (const film of graph.titles as Film[]) requireMatch(film);
  for (const film of awards.films as Film[]) {
    assert.equal(junk.test(film.title || ""), false, `${film.title} is not a film or series`);
    assert.equal(/\([^)]*\b(?:film|tv series|television series|miniseries)\b[^)]*\)/i.test(film.title || ""), false, `${film.title} still has a disambiguator`);
    assert.equal(/^Q\d+$/.test(film.title || ""), false, `${film.title} is a bare Wikidata id`);
    assert.equal(/ in film$/i.test(film.title || ""), false, `${film.title} is a topic page`);
    if (onBoxAwardIds.has(film.id as string)) requireMatch(film);
  }
  const eras = graph.eras as { id: string; parentId: string | null }[];
  const eraTags = graph.eraTags as { eraId: string; titleId: string }[];
  const children = new Map<string, string[]>();
  for (const era of eras) {
    if (!era.parentId) continue;
    const list = children.get(era.parentId) || [];
    list.push(era.id);
    children.set(era.parentId, list);
  }
  const rollup = (id: string): Set<string> => {
    const ids = new Set<string>([id]);
    for (const child of children.get(id) || []) {
      for (const nested of rollup(child)) ids.add(nested);
    }
    return ids;
  };
  for (const era of eras) {
    const ids = rollup(era.id);
    const titles = new Set(eraTags.filter((tag) => ids.has(tag.eraId)).map((tag) => tag.titleId));
    assert.ok(titles.size > 0, `era ${era.id} is empty`);
  }
  const geo = graph.geoTags as { placeId: string; titleId: string }[];
  const places = graph.places as { id: string; level: string; parentId: string | null }[];
  const placeChildren = new Map<string, string[]>();
  for (const place of places) {
    if (!place.parentId) continue;
    const list = placeChildren.get(place.parentId) || [];
    list.push(place.id);
    placeChildren.set(place.parentId, list);
  }
  const placeRollup = (id: string): Set<string> => {
    const ids = new Set<string>([id]);
    for (const child of placeChildren.get(id) || []) {
      for (const nested of placeRollup(child)) ids.add(nested);
    }
    return ids;
  };
  for (const place of places) {
    if (place.level !== "country" && place.level !== "region" && place.level !== "continent") continue;
    const ids = placeRollup(place.id);
    const titles = new Set(geo.filter((tag) => ids.has(tag.placeId)).map((tag) => tag.titleId));
    assert.ok(titles.size > 0, `${place.level} ${place.id} is empty`);
  }
});

test("search metadata keeps a source on every value", () => {
  const metadata = read("data/catalog/metadata.json");
  const gazetteer = read("data/search/gazetteer.json");
  const vectors = read("data/search/vectors.json");
  assert.equal(typeof metadata.version, "number");
  assert.ok(Array.isArray(metadata.titles));
  assert.ok(metadata.titles.length > 0);
  const ids = new Set<string>();
  const fields = ["directors", "cast", "screenwriters", "genres", "narrativeLocations", "origins", "languages", "subjects", "aliases", "basedOn"] as const;
  for (const title of metadata.titles as Record<string, unknown>[]) {
    assert.equal(typeof title.id, "string");
    assert.equal(ids.has(title.id as string), false);
    ids.add(title.id as string);
    const verification = title.verification as { onVsee?: boolean; source?: string };
    assert.equal(verification.onVsee, true);
    assert.equal(typeof verification.source, "string");
    const vsee = title.vsee as { slug?: string; source?: string };
    assert.equal(typeof vsee.slug, "string");
    assert.equal(vsee.source, "watchonvseebox");
    for (const field of fields) {
      const value = title[field];
      const rows = Array.isArray(value) ? value : value ? [value] : [];
      for (const row of rows as { source?: string }[]) {
        assert.equal(typeof row.source, "string", `${title.id} ${field}`);
        assert.ok(row.source);
      }
    }
    for (const era of (title.eras as { eraId?: string; source?: string }[]) || []) {
      assert.equal(typeof era.eraId, "string");
      assert.ok(era.source);
    }
    for (const timed of ["runtimeMinutes", "published"] as const) {
      const row = title[timed] as { source?: string } | null;
      if (row) assert.ok(row.source);
    }
  }
  for (const [key, item] of Object.entries(metadata.coverage as Record<string, { count: number }>)) {
    assert.equal(typeof item.count, "number", key);
    assert.ok(item.count <= metadata.titles.length);
  }
  assert.ok(Array.isArray(gazetteer.countries));
  assert.ok((gazetteer.countries as { iso2?: string }[]).some((country) => country.iso2 === "BO"));
  assert.equal(vectors.model, "Xenova/all-MiniLM-L6-v2");
  assert.equal(vectors.dimensions, 384);
  assert.equal((vectors.items as { filmId: string; vector: number[] }[]).length, metadata.titles.length);
  for (const item of vectors.items as { filmId: string; vector: number[] }[]) {
    assert.ok(ids.has(item.filmId), item.filmId);
    assert.equal(item.vector.length, 384);
  }
});

test("coverage stays at or above the DATA_AUDIT baseline", () => {
  atLeast(awards.films.length, baseline.awards.films, "award films");
  atLeast(awards.entries.length, baseline.awards.entries, "award entries");
  atLeast(awards.coverage.winners, baseline.awards.winners, "award winners");
  atLeast(awards.coverage.withImdb, baseline.awards.withImdb, "films with an IMDb id");
  atLeast(awards.coverage.withQid, baseline.awards.withQid, "films with a Wikidata id");
  atLeast(graph.titles.length, baseline.graph.titles, "history titles");
  atLeast(graph.eraTags.length, baseline.graph.eraTags, "era tags");
  atLeast(graph.geoTags.length, baseline.graph.geoTags, "geo tags");
  atLeast(graph.coverage.countriesWith1, baseline.graph.countriesWith1, "countries with 1 title");
  atLeast(graph.coverage.countriesWith10, baseline.graph.countriesWith10, "countries with 10 titles");
  atLeast(graph.coverage.countriesWith50, baseline.graph.countriesWith50, "countries with 50 titles");
  for (const [era, floor] of Object.entries(baseline.graph.perEra as Record<string, number>)) {
    const count = (graph.eraTags as { eraId: string }[]).filter((tag) => tag.eraId === era).length;
    atLeast(count, floor, `era ${era}`);
  }
  const pirates = (graph.eraTags as { eraId: string; source: string }[]).filter(
    (tag) => tag.eraId === "exploration" && tag.source.includes("Pirate films"),
  ).length;
  assert.equal(pirates, baseline.graph.pirateExplorationTags);
  atLeast(matches.matches.length, baseline.matches.rows, "catalog rows");
  atLeast(
    (matches.matches as { onVsee?: boolean }[]).filter((row) => row.onVsee).length,
    baseline.matches.onVsee,
    "titles on vSeeBox",
  );
});

test("trailers are oEmbed-checked YouTube ids keyed by public slug", () => {
  const doc = read("data/trailers.json");
  assert.equal(doc.version, 1);
  assert.equal(typeof doc.generatedAt, "string");
  assert.ok(Array.isArray(doc.notes));
  const coverage = doc.coverage as {
    titles: number;
    withQid: number;
    withCandidate: number;
    verified: number;
    fromWikidata: number;
    fromTmdb: number;
    tmdbEnabled: boolean;
  };
  const trailers = doc.trailers as Record<string, { youtubeId?: string; source?: string; checkedAt?: string; oembedTitle?: string }>;
  const slugs = Object.keys(trailers);
  assert.deepEqual(slugs, [...slugs].sort());
  assert.equal(coverage.verified, slugs.length);
  assert.equal(coverage.fromWikidata + coverage.fromTmdb, slugs.length);
  assert.ok(coverage.titles >= slugs.length);
  assert.ok(coverage.withQid <= coverage.titles);
  assert.ok(coverage.withCandidate <= coverage.withQid);
  assert.equal(typeof coverage.tmdbEnabled, "boolean");
  assert.ok(slugs.length > 0);
  for (const [slug, row] of Object.entries(trailers)) {
    assert.match(slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.match(row.youtubeId || "", /^[A-Za-z0-9_-]{11}$/);
    assert.ok(row.source === "wikidata:P1651" || row.source === "tmdb:videos");
    assert.equal(Number.isNaN(Date.parse(row.checkedAt || "")), false);
    assert.equal(typeof row.oembedTitle, "string");
    assert.ok(row.oembedTitle?.trim());
  }
});

test("director index and catalog details are sourced and indexable", () => {
  const people = read("data/people/people.json");
  const details = read("data/catalog/details.json");
  assert.equal(people.index.kind, "directors");
  assert.equal(people.index.slugField, "slug");
  assert.equal(people.index.nameField, "name");
  assert.equal(people.index.idField, "wikidataId");
  assert.equal(people.index.filmsField, "filmIds");
  const onVsee = new Set(
    (matches.matches as { onVsee?: boolean; filmId?: string }[])
      .filter((row) => row.onVsee && row.filmId)
      .map((row) => row.filmId as string),
  );
  const slugs = new Set<string>();
  const directorIds = new Set<string>();
  assert.ok(people.directors.length > 0);
  for (const director of people.directors as {
    id?: string;
    slug?: string;
    name?: string;
    wikidataId?: string;
    filmIds?: string[];
    portrait?: { url?: string; license?: string; sourceField?: string } | null;
  }[]) {
    assert.equal(typeof director.slug, "string");
    assert.equal(typeof director.name, "string");
    assert.equal(director.wikidataId, director.id);
    assert.match(director.wikidataId || "", /^Q\d+$/);
    assert.equal(slugs.has(director.slug as string), false, `duplicate slug ${director.slug}`);
    slugs.add(director.slug as string);
    directorIds.add(director.id as string);
    assert.ok((director.filmIds || []).length >= 1, `${director.name} has no films`);
    for (const filmId of director.filmIds || []) assert.ok(onVsee.has(filmId), `${director.name} film ${filmId}`);
    if (director.portrait) {
      assert.match(director.portrait.url || "", /^https:\/\/upload\.wikimedia\.org\//);
      assert.ok(director.portrait.license);
      assert.equal(director.portrait.sourceField, "P18");
    }
  }
  const roles = new Set<string>();
  for (const credit of people.credits as { role?: string; filmId?: string; slug?: string; personId?: string }[]) {
    assert.ok(["director", "writer", "cast"].includes(credit.role || ""));
    roles.add(credit.role || "");
    assert.ok(onVsee.has(credit.filmId || ""));
    assert.equal(typeof credit.slug, "string");
    if (credit.role === "director") assert.ok(directorIds.has(credit.personId || ""));
  }
  assert.ok(roles.has("director"));
  const coda = (awards.films as Film[]).find((film) => film.imdbId === "tt10366460");
  assert.ok(coda?.id);
  const codaDetail = (details.titles as Record<string, { overview?: string; releaseDate?: string; scores?: { imdb?: { votes?: number }; metacritic?: { value?: number } } }>)[coda.id];
  assert.ok(codaDetail, "CODA catalog detail");
  assert.equal(typeof codaDetail.overview, "string");
  assert.match(codaDetail.releaseDate || "", /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(typeof codaDetail.scores?.imdb?.votes, "number");
  assert.equal(typeof codaDetail.scores?.metacritic?.value, "number");
});

test("oscar contenders keep a source and a capture date on every signal", () => {
  const doc = read("data/awards/oscar-contenders.json");
  assert.equal(doc.version, 1);
  assert.ok(doc.status === "contenders" || doc.status === "nominees");
  assert.match(doc.asOf, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(Array.isArray(doc.films));
  assert.ok(Array.isArray(doc.categories));
  const categoryIds = new Set((doc.categories as { id: string }[]).map((category) => category.id));
  for (const id of ["picture", "director", "actor", "actress", "supporting", "international", "animated", "documentary"]) {
    assert.ok(categoryIds.has(id), id);
  }
  const filmIds = new Set<string>();
  const signalIds = new Set<string>();
  let signals = 0;
  let onVsee = 0;
  let withPoster = 0;
  for (const film of doc.films as {
    id: string;
    title: string;
    year: number;
    signals: { id: string; source: string; captured: string; label: string; categoryId: string | null }[];
    vsee: { onVsee?: boolean; poster?: string; slug?: string; type?: string };
  }[]) {
    assert.equal(filmIds.has(film.id), false);
    filmIds.add(film.id);
    assert.equal(typeof film.title, "string");
    assert.equal(typeof film.year, "number");
    assert.ok(film.signals.length > 0, film.title);
    if (film.vsee.onVsee) {
      onVsee += 1;
      assert.equal(typeof film.vsee.slug, "string");
      assert.equal(film.vsee.type, "movie");
      if (String(film.vsee.poster || "").startsWith("https://")) withPoster += 1;
    }
    for (const signal of film.signals) {
      signals += 1;
      assert.equal(signalIds.has(signal.id), false, signal.id);
      signalIds.add(signal.id);
      assert.match(signal.source, /^https:\/\//, film.title);
      assert.match(signal.captured, /^\d{4}-\d{2}-\d{2}$/);
      assert.ok(signal.label);
      assert.ok(signal.categoryId === null || categoryIds.has(signal.categoryId));
    }
  }
  assert.equal(doc.coverage.films, doc.films.length);
  assert.equal(doc.coverage.signals, signals);
  assert.equal(doc.coverage.onVsee, onVsee);
  assert.equal(doc.coverage.onVseeWithPoster, withPoster);
  const omitted = new Set((doc.omissions as { id: string; reason: string }[]).map((row) => row.id));
  for (const id of ["afi", "tiff-official", "sag"]) assert.ok(omitted.has(id), id);
});

test("sourced ratings cover the awards and history films, and CODA is not estimated", () => {
  const ratings = read("data/ratings/ratings.json");
  const films = new Map<string, Film>();
  for (const film of [...(awards.films as Film[]), ...(graph.titles as Film[])]) {
    films.set(film.id as string, film);
  }
  assert.equal(ratings.coverage.datasetTitles, films.size);
  let withImdb = 0;
  let withRt = 0;
  let withMc = 0;
  for (const film of films.values()) {
    const record = ratings.byImdb[film.imdbId || ""];
    if (!record) continue;
    if (record.imdb) withImdb += 1;
    if (record.rottenTomatoes) withRt += 1;
    if (record.metacritic) withMc += 1;
  }
  assert.equal(ratings.coverage.datasetWithImdbRating, withImdb);
  assert.equal(ratings.coverage.datasetWithRottenTomatoes, withRt);
  assert.equal(ratings.coverage.datasetWithMetacritic, withMc);
  assert.ok(withImdb > 0);
  assert.ok(withRt > 0);

  const coda = ratings.byImdb.tt10366460;
  assert.equal(coda.wikidataId, "Q104686893");
  assert.equal(coda.imdb.source, "imdb-dataset");
  assert.equal(coda.imdb.value, 8);
  assert.equal(Number.isInteger(coda.imdb.votes), true);
  assert.ok(coda.imdb.votes > 0);
  assert.match(coda.imdb.capturedAt, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(coda.rottenTomatoes.value, 94);
  assert.equal(coda.rottenTomatoes.source, "wikidata");
  assert.equal(coda.rottenTomatoes.reviewedAt, "2022-11-29");
  assert.equal(coda.metacritic.value, 72);
  assert.equal(coda.metacritic.source, "wikidata");
  assert.equal(coda.metacritic.reviewedAt, "2025-08-30");
  assert.notEqual(coda.rottenTomatoes.value, coda.imdb.value);

  for (const record of Object.values(ratings.byImdb) as {
    imdb?: { value: number; source: string };
    rottenTomatoes?: { value: number };
    metacritic?: { value: number };
  }[]) {
    if (record.imdb) {
      assert.equal(record.imdb.source, "imdb-dataset");
      assert.ok(record.imdb.value >= 0 && record.imdb.value <= 10);
    }
    if (record.rottenTomatoes) {
      assert.equal(Number.isInteger(record.rottenTomatoes.value), true);
      assert.ok(record.rottenTomatoes.value >= 0 && record.rottenTomatoes.value <= 100);
    }
    if (record.metacritic) {
      assert.equal(Number.isInteger(record.metacritic.value), true);
      assert.ok(record.metacritic.value >= 0 && record.metacritic.value <= 100);
    }
  }
});

test("new releases are on-box titles with a month or day, not a guessed year", () => {
  const releases = read("data/releases/new-releases.json");
  assert.ok(Array.isArray(releases.titles));
  assert.ok(releases.titles.length > 100);
  const seen = new Set<string>();
  for (const title of releases.titles as {
    type: string;
    slug: string;
    title: string;
    releaseDate: string;
    precision: "day" | "month";
    source: string;
    capturedAt: string;
    poster: string | null;
  }[]) {
    assert.ok(title.type === "movie" || title.type === "show");
    assert.equal(typeof title.title, "string");
    assert.ok(title.slug);
    const key = `${title.type}:${title.slug}`;
    assert.equal(seen.has(key), false, `duplicate ${key}`);
    seen.add(key);
    assert.ok(title.source === "wikidata-p577" || title.source === "vseebox-catalog");
    assert.ok(title.precision === "day" || title.precision === "month");
    assert.match(title.capturedAt, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(inReleaseWindow(title.releaseDate, title.precision, title.capturedAt), true, title.title);
    if (title.precision === "day") assert.match(title.releaseDate, /^\d{4}-\d{2}-\d{2}$/);
    if (title.precision === "month") assert.match(title.releaseDate, /^\d{4}-\d{2}$/);
    if (title.poster) assert.ok(title.poster.startsWith("https://"));
  }
});

test("film synopses are copied Wikipedia extracts and coverage is reported", () => {
  const doc = read("data/synopses/synopses.json") as {
    source: string;
    coverage: { requested: number; withSitelink: number; withExtract: number };
    byQid: Record<string, { qid: string; extract: string; url: string; source: string; capturedAt: string }>;
  };
  assert.equal(doc.source, "https://en.wikipedia.org/api/rest_v1/page/summary/");
  assert.ok(doc.coverage.requested > 0);
  assert.ok(doc.coverage.withExtract > 0);
  assert.ok(doc.coverage.withSitelink >= doc.coverage.withExtract);
  assert.ok(doc.coverage.requested >= doc.coverage.withSitelink);
  assert.equal(Object.keys(doc.byQid).length, doc.coverage.withExtract);
  for (const [qid, row] of Object.entries(doc.byQid)) {
    assert.equal(row.qid, qid);
    assert.ok(row.extract.trim().length > 0);
    assert.ok(row.url.startsWith("https://en.wikipedia.org/"));
    assert.equal(row.source, "wikipedia-rest-summary");
    assert.match(row.capturedAt, /^\d{4}-\d{2}-\d{2}$/);
  }
});

test("on-box country coverage stays at or above the baseline", () => {
  const sourced = read("data/countries/sourced.json") as {
    titles: SourcedTitle[];
  };
  const labels = read("data/countries/ai-labels.json") as { labels: AiLabel[] };
  const snapshots = read("data/countries/snapshots.json") as {
    pages: Record<string, { text?: string; url?: string; revisionId?: number }>;
  };
  const places = read("data/countries/places.json") as {
    countries: Record<string, { name: string; aliases: string[] }>;
    places: Record<string, { iso2: string; name: string }>;
  };
  const floor = baseline.countries as {
    titles: number;
    withQid: number;
    madeIn: number;
    madeInFilms: number;
    madeInShows: number;
    setIn: number;
    setInFilms: number;
    setInShows: number;
    countriesEither: number;
  };
  assert.equal(sourced.titles.length, floor.titles);
  const merged = mergeCountries(sourced.titles, labels.labels);
  const coverage = coverageOf(merged);
  atLeast(coverage.withQid, floor.withQid, "titles with a Wikidata id");
  atLeast(coverage.madeIn, floor.madeIn, "made-in titles");
  atLeast(coverage.madeInFilms, floor.madeInFilms, "made-in films");
  atLeast(coverage.madeInShows, floor.madeInShows, "made-in shows");
  atLeast(coverage.setIn, floor.setIn, "set-in titles");
  atLeast(coverage.setInFilms, floor.setInFilms, "set-in films");
  atLeast(coverage.setInShows, floor.setInShows, "set-in shows");
  atLeast(coverage.countriesEither, floor.countriesEither, "countries with a made-in or set-in title");

  const byId = new Map(sourced.titles.map((title) => [title.id, title]));
  for (const title of sourced.titles) {
    for (const tag of title.filmedIn) assert.equal(tag.source, "wikidata:P915", title.id);
    for (const tag of title.madeIn) {
      assert.ok(
        tag.source === "wikidata:P495" || tag.source === "wikipedia:infobox:country" || tag.source === "watchonvseebox:countries",
        tag.source,
      );
    }
    for (const tag of title.setIn) assert.equal(tag.source, "wikidata:P840", `${title.id} ${tag.source}`);
    assert.equal(title.setIn.some((tag) => tag.place === "Qing dynasty"), false, title.title);
  }

  for (const label of labels.labels) {
    const title = byId.get(label.titleId);
    assert.ok(title, label.titleId);
    const field = label.field === "madeIn" ? title.madeIn : title.setIn;
    assert.equal(field.length, 0, `${label.titleId} sourced value should win`);
    const problem = labelProblem(label, snapshots.pages[label.titleId], places.countries[label.iso2], places.places);
    assert.equal(problem, null, `${label.titleId} ${problem}`);
  }

  const comeAndSee = byId.get("Q1130395");
  assert.ok(comeAndSee);
  assert.equal(comeAndSee.madeIn.length, 0);
  assert.equal(comeAndSee.historicalMadeIn?.[0]?.name, "Soviet Union");
  const cremator = byId.get("Q3178853");
  assert.ok(cremator);
  assert.equal(cremator.madeIn.length, 0);
  assert.equal(cremator.historicalMadeIn?.[0]?.name, "Czechoslovakia");
  for (const title of sourced.titles) {
    for (const tag of title.historicalMadeIn || []) {
      assert.equal(tag.source, "wikidata:P495");
      assert.equal(title.madeIn.some((made) => made.qid === tag.qid), false);
    }
  }
});
