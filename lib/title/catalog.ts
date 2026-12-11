import { getAwards, getGraph, getMatches } from "../data/store.ts";
import type { FilmRecord, VseeMatch } from "../data/types";
import { slugify, titleSlug } from "./slug.ts";

export type VerifiedTitle = {
  filmId: string;
  kind: "film" | "show";
  slug: string;
  path: string;
  title: string;
  year: number | null;
  vseeSlug: string | null;
  vseeType: "movie" | "show" | null;
  match: VseeMatch;
  film: FilmRecord | null;
  aliasIds: string[];
};

type Group = { primary: Row; aliases: Row[] };
type Row = { filmId: string; match: VseeMatch; film: FilmRecord | null };

type Index = {
  titles: VerifiedTitle[];
  byFilmId: Map<string, VerifiedTitle>;
  byParam: Map<string, VerifiedTitle>;
};

let cache: Index | null = null;

function filmMap(): Map<string, FilmRecord> {
  const map = new Map<string, FilmRecord>();
  for (const film of getGraph().titles) map.set(film.id, film);
  for (const film of getAwards().films) {
    const prev = map.get(film.id);
    if (!prev) {
      map.set(film.id, film);
      continue;
    }
    map.set(film.id, {
      ...prev,
      ...film,
      wikidataId: film.wikidataId || prev.wikidataId,
      imdbId: film.imdbId || prev.imdbId,
      altTitles: film.altTitles?.length ? film.altTitles : prev.altTitles,
      type: film.type || prev.type,
    });
  }
  return map;
}

function rows(): Row[] {
  const films = filmMap();
  const list: Row[] = [];
  for (const match of getMatches().values()) {
    if (!match.onVsee || !match.filmId || !(match.title || films.get(match.filmId)?.title)) continue;
    list.push({ filmId: match.filmId, match, film: films.get(match.filmId) || null });
  }
  return list;
}

function kindOf(row: Row): "film" | "show" {
  const type = row.match.type || row.film?.type;
  return type === "show" ? "show" : "film";
}

function sameWork(a: Row, b: Row): boolean {
  if (!a.match.slug || a.match.slug !== b.match.slug) return false;
  const left = slugify(a.match.title || a.film?.title || "");
  const right = slugify(b.match.title || b.film?.title || "");
  if (!left || left !== right) return false;
  const imdbA = a.film?.imdbId;
  const imdbB = b.film?.imdbId;
  if (imdbA && imdbB && imdbA !== imdbB) return false;
  return true;
}

function preference(row: Row): number {
  if (row.filmId.startsWith("Q")) return 0;
  if (row.film?.wikidataId) return 1;
  return 2;
}

function dedupe(list: Row[]): Group[] {
  const used = new Set<string>();
  const ordered = [...list].sort((a, b) => preference(a) - preference(b) || a.filmId.localeCompare(b.filmId));
  const groups: Group[] = [];
  for (const row of ordered) {
    if (used.has(row.filmId)) continue;
    used.add(row.filmId);
    const aliases: Row[] = [];
    for (const other of list) {
      if (other.filmId === row.filmId || used.has(other.filmId)) continue;
      if (!sameWork(row, other)) continue;
      used.add(other.filmId);
      aliases.push(other);
    }
    groups.push({ primary: row, aliases });
  }
  return groups;
}

function addParam(map: Map<string, VerifiedTitle>, value: string | null | undefined, title: VerifiedTitle) {
  if (!value) return;
  const trimmed = value.trim();
  if (!trimmed || map.has(trimmed)) return;
  map.set(trimmed, title);
  const lower = trimmed.toLowerCase();
  if (!map.has(lower)) map.set(lower, title);
}

function build(): Index {
  if (cache) return cache;
  const groups = dedupe(rows());
  const byBase = new Map<string, Group[]>();
  for (const group of groups) {
    const title = group.primary.match.title || group.primary.film?.title || "";
    const year = group.primary.match.year ?? group.primary.film?.year ?? null;
    const base = titleSlug(title, year);
    const list = byBase.get(base) || [];
    list.push(group);
    byBase.set(base, list);
  }
  const titles: VerifiedTitle[] = [];
  for (const [base, list] of byBase) {
    list.sort((a, b) => a.primary.filmId.localeCompare(b.primary.filmId));
    list.forEach((group, index) => {
      const row = group.primary;
      const slug = index === 0 ? base : `${base}-${slugify(row.filmId) || row.filmId.toLowerCase()}`;
      const kind = kindOf(row);
      titles.push({
        filmId: row.filmId,
        kind,
        slug,
        path: `/${kind}/${slug}`,
        title: row.match.title || row.film?.title || "",
        year: row.match.year ?? row.film?.year ?? null,
        vseeSlug: row.match.slug || null,
        vseeType: row.match.type === "show" || row.match.type === "movie" ? row.match.type : null,
        match: row.match,
        film: row.film,
        aliasIds: group.aliases.map((alias) => alias.filmId),
      });
    });
  }
  titles.sort((a, b) => a.title.localeCompare(b.title) || (b.year || 0) - (a.year || 0));
  const byFilmId = new Map<string, VerifiedTitle>();
  const byParam = new Map<string, VerifiedTitle>();
  for (const title of titles) {
    byFilmId.set(title.filmId, title);
    for (const alias of title.aliasIds) byFilmId.set(alias, title);
    addParam(byParam, title.slug, title);
    addParam(byParam, title.filmId, title);
    addParam(byParam, title.film?.wikidataId, title);
    addParam(byParam, title.film?.imdbId, title);
    addParam(byParam, title.vseeSlug, title);
    for (const alias of title.aliasIds) addParam(byParam, alias, title);
  }
  cache = { titles, byFilmId, byParam };
  return cache;
}

export function listVerified(): VerifiedTitle[] {
  return build().titles;
}

export function verifiedById(filmId: string): VerifiedTitle | undefined {
  return build().byFilmId.get(filmId);
}

export function canonicalFilmId(filmId: string): string {
  return build().byFilmId.get(filmId)?.filmId || filmId;
}

export function lookupTitle(param: string): { title: VerifiedTitle; canonical: boolean } | null {
  let decoded = param.trim();
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    decoded = param.trim();
  }
  const title = build().byParam.get(decoded) || build().byParam.get(decoded.toLowerCase());
  if (!title) return null;
  return { title, canonical: decoded === title.slug };
}

export function pathForVsee(type: string | undefined, slug: string): string {
  const found = lookupTitle(slug);
  if (found) return found.title.path;
  const kind = type === "show" ? "show" : "film";
  return `/${kind}/${slug}`;
}
