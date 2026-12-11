import fs from "fs";
import path from "path";
import type { PeopleDoc, TitleDetailsDoc } from "../people/types";
import type {
  ArtworkSet,
  AwardsDoc,
  FilmRecord,
  GraphDoc,
  MatchesDoc,
  MetadataDoc,
  RatingsDoc,
  ReleasesDoc,
  TitleRatings,
  VectorDoc,
  VseeMatch,
} from "./types";

/**
 * Thin data access for v1.
 * Reads generated JSON that mirrors the Convex tables we would add later
 * (films, awardEntries, eraTags, geoTags, places, vseeMatches).
 * Watchlists, households, and Letterboxd sync are not stored here.
 */

const emptyAwards = (): AwardsDoc => ({
  version: 1,
  generatedAt: "",
  notes: [],
  bodies: [],
  films: [],
  entries: [],
  omissions: [],
  coverage: {},
});

const emptyGraph = (): GraphDoc => ({
  version: 1,
  generatedAt: "",
  todayYear: 2026,
  notes: [],
  eras: [],
  places: [],
  titles: [],
  eraTags: [],
  geoTags: [],
  coverage: {
    titles: 0,
    eraTags: 0,
    geoTags: 0,
    countriesWith1: 0,
    countriesWith10: 0,
    countriesWith50: 0,
    perEra: {},
    missingCategories: [],
    countryCounts: {},
  },
});

function readJson<T>(name: string, fallback: T): T {
  const file = path.join(process.cwd(), "data", name);
  if (!fs.existsSync(file)) return fallback;
  return JSON.parse(fs.readFileSync(file, "utf8")) as T;
}

type CommonsDoc = { images?: Record<string, ArtworkSet> };

const emptyRatings = (): RatingsDoc => ({
  version: 1,
  generatedAt: "",
  notes: [],
  coverage: {
    datasetTitles: 0,
    datasetWithImdbRating: 0,
    datasetWithRottenTomatoes: 0,
    datasetWithMetacritic: 0,
  },
  byImdb: {},
});

const emptyReleases = (): ReleasesDoc => ({
  version: 1,
  generatedAt: "",
  notes: [],
  titles: [],
});

let awardsCache: AwardsDoc | null = null;
let graphCache: GraphDoc | null = null;
let matchCache: Map<string, VseeMatch> | null = null;
let commonsCache: Record<string, ArtworkSet> | null = null;
let peopleCache: PeopleDoc | null = null;
let detailCache: TitleDetailsDoc | null = null;
let ratingsCache: RatingsDoc | null = null;
let releasesCache: ReleasesDoc | null = null;

const emptyPeople = (): PeopleDoc => ({ version: 1, directors: [], credits: [], films: {} });
const emptyDetails = (): TitleDetailsDoc => ({ version: 1, titles: {} });

export function getAwards(): AwardsDoc {
  awardsCache ??= readJson("awards/awards.json", emptyAwards());
  return awardsCache;
}

export function getGraph(): GraphDoc {
  graphCache ??= readJson("graph/graph.json", emptyGraph());
  return graphCache;
}

export function getMatches(): Map<string, VseeMatch> {
  if (matchCache) return matchCache;
  const doc = readJson<MatchesDoc>("catalog/matches.json", {
    version: 1,
    generatedAt: "",
    matches: [],
  });
  matchCache = new Map(doc.matches.map((row) => [row.filmId, row]));
  return matchCache;
}

export function filmMatch(filmId: string): VseeMatch | undefined {
  return getMatches().get(filmId);
}

export function getPeople(): PeopleDoc {
  peopleCache ??= readJson("people/people.json", emptyPeople());
  return peopleCache;
}

export function getTitleDetails(): TitleDetailsDoc {
  detailCache ??= readJson("catalog/details.json", emptyDetails());
  return detailCache;
}

export function matchBySlug(type: string, slug: string): VseeMatch | undefined {
  for (const match of getMatches().values()) {
    if (match.onVsee && match.type === type && match.slug === slug) return match;
  }
  return undefined;
}

export function getRatings(): RatingsDoc {
  ratingsCache ??= readJson("ratings/ratings.json", emptyRatings());
  return ratingsCache;
}

export function ratingForImdb(imdbId: string | null | undefined): TitleRatings | undefined {
  if (!imdbId) return undefined;
  return getRatings().byImdb[imdbId];
}

export function getReleases(): ReleasesDoc {
  releasesCache ??= readJson("releases/new-releases.json", emptyReleases());
  return releasesCache;
}

function getCommons(): Record<string, ArtworkSet> {
  if (commonsCache) return commonsCache;
  const doc = readJson<CommonsDoc>("artwork/commons.json", { images: {} });
  commonsCache = doc.images || {};
  return commonsCache;
}

/** vSeeBox artwork wins. Commons fills only the roles the catalog did not have. */
export function storedArtwork(filmId: string): ArtworkSet {
  const match = filmMatch(filmId);
  const commons = getCommons()[filmId] || {};
  return {
    poster: match?.artwork?.poster || commons.poster || null,
    backdrop: match?.artwork?.backdrop || commons.backdrop || null,
    logo: match?.artwork?.logo || commons.logo || null,
  };
}

export function awardsByFilm(filmId: string) {
  return getAwards().entries.filter((entry) => entry.filmId === filmId);
}

export function filmsByEra(eraId: string): FilmRecord[] {
  const graph = getGraph();
  const ids = new Set(
    graph.eraTags.filter((tag) => tag.eraId === eraId).map((tag) => tag.titleId),
  );
  // A parent era also shows titles tagged on its children.
  const children = graph.eras.filter((era) => era.parentId === eraId).map((era) => era.id);
  for (const child of children) {
    for (const tag of graph.eraTags) {
      if (tag.eraId === child) ids.add(tag.titleId);
    }
    for (const grand of graph.eras.filter((era) => era.parentId === child)) {
      for (const tag of graph.eraTags) {
        if (tag.eraId === grand.id) ids.add(tag.titleId);
      }
    }
  }
  return graph.titles.filter((title) => ids.has(title.id));
}

/** Titles tagged directly to this era that match a vSeeBox row. Child eras stay on their own pages. */
export function onBoxTitlesForEra(eraId: string): FilmRecord[] {
  const graph = getGraph();
  const ids = new Set(graph.eraTags.filter((tag) => tag.eraId === eraId).map((tag) => tag.titleId));
  return graph.titles.filter((title) => {
    if (!ids.has(title.id)) return false;
    const match = filmMatch(title.id);
    return Boolean(match?.checked && match.onVsee);
  });
}

export function placeIdsIncluding(placeId: string): Set<string> {
  const graph = getGraph();
  const ids = new Set<string>([placeId]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const place of graph.places) {
      if (place.parentId && ids.has(place.parentId) && !ids.has(place.id)) {
        ids.add(place.id);
        grew = true;
      }
    }
  }
  return ids;
}

export function filmsAtPlace(placeId: string): { film: FilmRecord; roles: Set<string> }[] {
  const graph = getGraph();
  const ids = placeIdsIncluding(placeId);
  const roles = new Map<string, Set<string>>();
  for (const tag of graph.geoTags) {
    if (!ids.has(tag.placeId)) continue;
    const set = roles.get(tag.titleId) ?? new Set<string>();
    set.add(tag.role);
    roles.set(tag.titleId, set);
  }
  return graph.titles
    .filter((film) => roles.has(film.id))
    .map((film) => ({ film, roles: roles.get(film.id)! }));
}

const emptyMetadata = (): MetadataDoc => ({
  version: 1,
  generatedAt: "",
  notes: [],
  titles: [],
  coverage: {},
});

const emptyVectors = (): VectorDoc => ({
  version: 1,
  model: "",
  dimensions: 0,
  notes: [],
  items: [],
});

let metadataCache: MetadataDoc | null = null;
let vectorCache: VectorDoc | null = null;
let gazetteerCache: unknown = null;

/** Verified-title metadata. This is the future `titleMetadata` table. */
export function getMetadata(): MetadataDoc {
  metadataCache ??= readJson("catalog/metadata.json", emptyMetadata());
  return metadataCache;
}

/**
 * Precomputed title vectors for the same model the query embedder uses.
 * A later Convex table can store `{ filmId, vector }` and replace this read
 * with `ctx.vectorSearch`.
 */
export function getVectors(): VectorDoc {
  vectorCache ??= readJson("search/vectors.json", emptyVectors());
  return vectorCache;
}

export function getGazetteer<T>(): T {
  gazetteerCache ??= readJson("search/gazetteer.json", {
    version: 1,
    countries: [],
    regions: [],
    eras: [],
    genres: [],
    topics: [],
  });
  return gazetteerCache as T;
}

/** Country counts limited to titles confirmed on vSeeBox. */
export function countOnBoxByCountry(): Map<string, number> {
  const graph = getGraph();
  const titles = new Map<string, Set<string>>();
  for (const tag of graph.geoTags) {
    if (!tag.placeId.startsWith("country:")) continue;
    const match = getMatches().get(tag.titleId);
    if (!match?.checked || !match.onVsee) continue;
    const iso = tag.placeId.slice("country:".length);
    const set = titles.get(iso) ?? new Set<string>();
    set.add(tag.titleId);
    titles.set(iso, set);
  }
  const counts = new Map<string, number>();
  for (const [iso, set] of titles) counts.set(iso, set.size);
  return counts;
}

export function countByCountry(): Map<string, number> {
  const graph = getGraph();
  const counts = new Map<string, number>();
  const titles = new Map<string, Set<string>>();
  for (const tag of graph.geoTags) {
    if (!tag.placeId.startsWith("country:")) continue;
    const iso = tag.placeId.slice("country:".length);
    const set = titles.get(iso) ?? new Set<string>();
    set.add(tag.titleId);
    titles.set(iso, set);
  }
  for (const [iso, set] of titles) counts.set(iso, set.size);
  return counts;
}
