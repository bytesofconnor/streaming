import { getPeople } from "@/lib/data/store";
import { canonicalFilmId } from "@/lib/title/catalog";
import type { Credit, DirectorRecord, FilmExtra } from "./types";

export type LinkedPerson = { name: string; href?: string };

type CreditIndex = {
  byFilm: Map<string, Credit[]>;
  byPerson: Map<string, Credit[]>;
  bySlug: Map<string, string>;
  directors: DirectorRecord[];
  directorById: Map<string, DirectorRecord>;
};

let cache: CreditIndex | null = null;

function pushUnique(list: Credit[], credit: Credit) {
  if (list.some((item) => item.personId === credit.personId && item.role === credit.role && item.filmId === credit.filmId)) return;
  list.push(credit);
}

function index(): CreditIndex {
  if (cache) return cache;
  const doc = getPeople();
  const byFilm = new Map<string, Credit[]>();
  const byPerson = new Map<string, Credit[]>();
  const bySlug = new Map<string, string>();
  const directorById = new Map<string, DirectorRecord>();
  const directors = (doc.directors || []).filter((director) => director && director.id && director.slug && director.name);
  for (const director of directors) {
    directorById.set(director.id, director);
    bySlug.set(director.slug, director.id);
    if (director.wikidataId) bySlug.set(director.wikidataId, director.id);
  }
  for (const credit of doc.credits || []) {
    if (!credit?.personId || !credit.filmId || !credit.name || !credit.role) continue;
    const filmId = canonicalFilmId(credit.filmId);
    const copy: Credit = { ...credit, filmId };
    const films = byFilm.get(filmId) || [];
    pushUnique(films, copy);
    byFilm.set(filmId, films);
    const people = byPerson.get(credit.personId) || [];
    pushUnique(people, copy);
    byPerson.set(credit.personId, people);
    if (credit.slug && !bySlug.has(credit.slug)) bySlug.set(credit.slug, credit.personId);
  }
  cache = { byFilm, byPerson, bySlug, directors, directorById };
  return cache;
}

export function creditsFor(filmId: string, role?: string): Credit[] {
  const list = index().byFilm.get(canonicalFilmId(filmId)) || [];
  const filtered = role ? list.filter((credit) => credit.role === role) : list;
  return [...filtered].sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name));
}

export function linkedCredits(filmId: string, role: string): LinkedPerson[] {
  return creditsFor(filmId, role).map((credit) => ({
    name: credit.name,
    href: credit.slug ? `/person/${credit.slug}` : undefined,
  }));
}

export function personIdForSlug(slug: string): string | undefined {
  const decoded = safeDecode(slug);
  return index().bySlug.get(decoded) || index().bySlug.get(decoded.toLowerCase());
}

export function creditsForPerson(personId: string): Credit[] {
  return index().byPerson.get(personId) || [];
}

export function directorRecord(personId: string): DirectorRecord | undefined {
  return index().directorById.get(personId);
}

export function directorList(): DirectorRecord[] {
  return index().directors;
}

export function filmExtra(filmId: string, aliasIds: string[] = []): FilmExtra | undefined {
  const films = getPeople().films || {};
  const ids = [canonicalFilmId(filmId), filmId, ...aliasIds];
  for (const id of ids) {
    if (films[id]) return films[id];
  }
  return undefined;
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value.trim());
  } catch {
    return value.trim();
  }
}
