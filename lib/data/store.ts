import fs from "fs";
import path from "path";
import type {
  ArtworkSet,
  AwardsDoc,
  FilmRecord,
  GraphDoc,
  MatchesDoc,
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

function readJson<T>(rel: string, fallback: T): T {
  const file = path.join(process.cwd(), rel);
  if (!fs.existsSync(file)) return fallback;
  return JSON.parse(fs.readFileSync(file, "utf8")) as T;
}

type CommonsDoc = { images?: Record<string, ArtworkSet> };

let awardsCache: AwardsDoc | null = null;
let graphCache: GraphDoc | null = null;
let matchCache: Map<string, VseeMatch> | null = null;
let commonsCache: Record<string, ArtworkSet> | null = null;

export function getAwards(): AwardsDoc {
  awardsCache ??= readJson("data/awards/awards.json", emptyAwards());
  return awardsCache;
}

export function getGraph(): GraphDoc {
  graphCache ??= readJson("data/graph/graph.json", emptyGraph());
  return graphCache;
}

export function getMatches(): Map<string, VseeMatch> {
  if (matchCache) return matchCache;
  const doc = readJson<MatchesDoc>("data/catalog/matches.json", {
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

function getCommons(): Record<string, ArtworkSet> {
  if (commonsCache) return commonsCache;
  const doc = readJson<CommonsDoc>("data/artwork/commons.json", { images: {} });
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
