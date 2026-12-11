import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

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
  for (const row of matches.matches as { filmId?: string; checked?: boolean; onVsee?: boolean; matchKey?: string }[]) {
    assert.equal(typeof row.filmId, "string");
    assert.equal(seen.has(row.filmId as string), false);
    seen.add(row.filmId as string);
    assert.equal(row.checked, true);
    assert.equal(row.onVsee, true);
    assert.match(row.matchKey || "", /^(imdb:tt\d+|tmdb:\d+|title:.+\|\d{1,4})$/);
    assert.match((row as { poster?: string }).poster || "", /^https:\/\//, `${row.filmId} has no catalog poster`);
    assert.ok(ids.has(row.filmId as string), `dangling match ${row.filmId}`);
  }
});

test("every published title has a vSeeBox match and no era or country is empty", () => {
  const byId = new Map((matches.matches as { filmId: string; onVsee: boolean; matchKey: string }[]).map((row) => [row.filmId, row]));
  const published = [...(graph.titles as Film[]), ...(awards.films as Film[])];
  const junk = /^(list of|lists of|timeline of|index of|outline of|portrayal of)\b/i;
  for (const film of published) {
    assert.equal(junk.test(film.title || ""), false, `${film.title} is not a film or series`);
    assert.equal(/\([^)]*\b(?:film|tv series|television series|miniseries)\b[^)]*\)/i.test(film.title || ""), false, `${film.title} still has a disambiguator`);
    assert.equal(/^Q\d+$/.test(film.title || ""), false, `${film.title} is a bare Wikidata id`);
    assert.equal(/ in film$/i.test(film.title || ""), false, `${film.title} is a topic page`);
    const row = byId.get(film.id as string);
    assert.ok(row, `${film.title} has no vSeeBox match`);
    assert.equal(row?.onVsee, true);
    assert.match(row?.matchKey || "", /^(imdb:tt\d+|tmdb:\d+|title:.+\|\d{1,4})$/);
  }
  for (const entry of awards.entries as Entry[]) {
    assert.ok(entry.result === "winner" || entry.result === "nominee", `${entry.id} is not a winner or nominee`);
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
    const count = new Set((graph.eraTags as { eraId: string; titleId: string }[]).filter((tag) => tag.eraId === era).map((tag) => tag.titleId)).size;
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
