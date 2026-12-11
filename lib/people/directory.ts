import { getAwards, getGraph } from "@/lib/data/store";
import { canonicalFilmId, verifiedById } from "@/lib/title/catalog";
import { slugify } from "@/lib/title/slug";
import { titleCardById, type TitleCardModel } from "@/lib/title/view";
import { creditsFor, creditsForPerson, directorList, directorRecord, personIdForSlug } from "./credits";
import type { Portrait, WikiLead } from "./types";

export type DirectorCard = {
  slug: string;
  name: string;
  href: string;
  filmCount: number;
  wins: number;
  countries: { id: string; name: string }[];
  portrait?: Portrait | null;
  posters: TitleCardModel[];
  letter: string;
};

export type PersonFilm = {
  year: number | null;
  role?: string;
  card: TitleCardModel;
};

export type PersonAward = {
  id: string;
  film: string;
  filmHref: string;
  bodyId: string;
  bodyName: string;
  year: number;
  category: string;
  result: string;
  href: string;
};

export type PersonPage = {
  id: string;
  slug: string;
  name: string;
  path: string;
  director: boolean;
  filmCount: number;
  countries: { name: string; href?: string }[];
  portrait?: Portrait | null;
  wikipedia?: WikiLead | null;
  films: PersonFilm[];
  awards: PersonAward[];
  collaborators: { name: string; href: string; count: number }[];
  similar: { name: string; href: string; reason: string }[];
};

type Stats = {
  id: string;
  slug: string;
  name: string;
  films: string[];
  eras: Map<string, string>;
  countries: Map<string, string>;
  bodies: Map<string, string>;
  wins: number;
  recordCountries: { id: string; name: string; iso2?: string }[];
};

let statsCache: Stats[] | null = null;

function letterOf(name: string): string {
  const char = name.normalize("NFKD").replace(/\p{M}/gu, "").charAt(0).toUpperCase();
  return /[A-Z]/.test(char) ? char : "#";
}

function stats(): Stats[] {
  if (statsCache) return statsCache;
  const graph = getGraph();
  const awards = getAwards();
  const bodies = new Map(awards.bodies.map((body) => [body.id, body.name]));
  const eraName = new Map(graph.eras.map((era) => [era.id, era.name]));
  const eraByFilm = new Map<string, { id: string; name: string }[]>();
  for (const tag of graph.eraTags) {
    const name = eraName.get(tag.eraId);
    if (!name) continue;
    const id = canonicalFilmId(tag.titleId);
    const list = eraByFilm.get(id) || [];
    if (!list.some((item) => item.id === tag.eraId)) list.push({ id: tag.eraId, name });
    eraByFilm.set(id, list);
  }
  const winsByFilm = new Map<string, { bodyId: string; bodyName: string }[]>();
  for (const entry of awards.entries) {
    if (entry.result !== "winner" && entry.result !== "nominee") continue;
    const id = canonicalFilmId(entry.filmId);
    const bodyName = bodies.get(entry.bodyId);
    if (!bodyName) continue;
    const list = winsByFilm.get(id) || [];
    list.push({ bodyId: entry.bodyId, bodyName });
    winsByFilm.set(id, list);
  }
  const built: Stats[] = [];
  for (const director of directorList()) {
    const films = [...new Set(director.filmIds.map((id) => canonicalFilmId(id)))].filter((id) => verifiedById(id));
    if (films.length === 0) continue;
    const eras = new Map<string, string>();
    const awardBodies = new Map<string, string>();
    for (const filmId of films) {
      for (const era of eraByFilm.get(filmId) || []) eras.set(era.id, era.name);
      for (const award of winsByFilm.get(filmId) || []) awardBodies.set(award.bodyId, award.bodyName);
    }
    const wins = awards.entries.filter((entry) => entry.result === "winner" && films.includes(canonicalFilmId(entry.filmId))).length;
    built.push({
      id: director.id,
      slug: director.slug,
      name: director.name,
      films,
      eras,
      countries: new Map((director.countries || []).map((country) => [country.wikidataId, country.name])),
      bodies: awardBodies,
      wins,
      recordCountries: (director.countries || []).map((country) => ({
        id: country.wikidataId,
        name: country.name,
        iso2: country.iso2,
      })),
    });
  }
  statsCache = built;
  return built;
}

function postersFor(filmIds: string[]): TitleCardModel[] {
  return filmIds
    .map((id) => titleCardById(id))
    .filter((card): card is TitleCardModel => Boolean(card))
    .sort((a, b) => (b.imdb ?? -1) - (a.imdb ?? -1) || (b.year || 0) - (a.year || 0))
    .slice(0, 3);
}

function toCard(row: Stats): DirectorCard {
  const record = directorRecord(row.id);
  return {
    slug: row.slug,
    name: row.name,
    href: `/person/${row.slug}`,
    filmCount: row.films.length,
    wins: row.wins,
    countries: row.recordCountries.map((country) => ({ id: country.id, name: country.name })),
    portrait: record?.portrait,
    posters: postersFor(row.films),
    letter: letterOf(row.name),
  };
}

export function directorChoices(): { slug: string; name: string }[] {
  return stats()
    .map((row) => ({ slug: row.slug, name: row.name }))
    .sort((a, b) => a.name.localeCompare(b.name) || a.slug.localeCompare(b.slug));
}

export function directorBySlug(slug: string): Stats | undefined {
  const decoded = safeDecode(slug);
  return stats().find((row) => row.slug === decoded || row.id === decoded);
}

export function filmsForDirector(slug: string, kind?: "film" | "show"): TitleCardModel[] | null {
  const row = directorBySlug(slug);
  if (!row) return null;
  return row.films
    .map((id) => verifiedById(id))
    .filter((title) => title && (!kind || title.kind === kind))
    .map((title) => titleCardById(title!.filmId))
    .filter((card): card is TitleCardModel => Boolean(card))
    .sort((a, b) => (b.year || 0) - (a.year || 0) || a.title.localeCompare(b.title));
}

export function directorIndex(params: { sort?: string; country?: string; era?: string; award?: string }) {
  const sort = params.sort === "name" || params.sort === "awards" ? params.sort : "films";
  const rows = stats().filter((row) => {
    if (params.country && !row.countries.has(params.country) && !row.recordCountries.some((country) => country.iso2 === params.country)) return false;
    if (params.era && !row.eras.has(params.era)) return false;
    if (params.award && !rowHasWin(row, params.award)) return false;
    return true;
  });
  const cards = rows.map(toCard);
  const byLetter = new Map<string, DirectorCard[]>();
  for (const card of cards) {
    const list = byLetter.get(card.letter) || [];
    list.push(card);
    byLetter.set(card.letter, list);
  }
  for (const list of byLetter.values()) {
    list.sort((a, b) => compareDirectors(a, b, sort));
  }
  const letters = [...byLetter.keys()].sort((a, b) => (a === "#" ? 1 : b === "#" ? -1 : a.localeCompare(b)));
  const countries = new Map<string, string>();
  const eras = new Map<string, string>();
  const awards = new Map<string, string>();
  for (const row of stats()) {
    for (const country of row.recordCountries) countries.set(country.id, country.name);
    for (const [id, name] of row.eras) eras.set(id, name);
    for (const [id, name] of row.bodies) {
      if (rowHasWin(row, id)) awards.set(id, name);
    }
  }
  return {
    sort,
    letters: letters.map((letter) => ({
      letter,
      directors: byLetter.get(letter) || [],
    })),
    countries: [...countries.entries()].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name)),
    eras: [...eras.entries()].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name)),
    awards: [...awards.entries()].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name)),
  };
}

function rowHasWin(row: Stats, bodyId: string): boolean {
  if (!row.bodies.has(bodyId)) return false;
  return getAwards().entries.some(
    (entry) => entry.result === "winner" && entry.bodyId === bodyId && row.films.includes(canonicalFilmId(entry.filmId)),
  );
}

function compareDirectors(a: DirectorCard, b: DirectorCard, sort: "films" | "name" | "awards") {
  if (sort === "name") return a.name.localeCompare(b.name);
  if (sort === "awards") return b.wins - a.wins || b.filmCount - a.filmCount || a.name.localeCompare(b.name);
  return b.filmCount - a.filmCount || a.name.localeCompare(b.name);
}

export function getPerson(param: string): PersonPage | null {
  const personId = personIdForSlug(param) || (param.startsWith("Q") ? param : "");
  if (!personId) return null;
  const record = directorRecord(personId);
  const credits = creditsForPerson(personId);
  const directed = credits.filter((credit) => credit.role === "director");
  const chosen = directed.length ? directed : credits;
  const seen = new Set<string>();
  const films: PersonFilm[] = [];
  for (const credit of chosen) {
    const title = verifiedById(credit.filmId);
    const card = title ? titleCardById(title.filmId) : undefined;
    if (!title || !card || seen.has(title.filmId)) continue;
    seen.add(title.filmId);
    films.push({
      year: title.year,
      role: directed.length ? undefined : roleName(credit.role),
      card,
    });
  }
  if (films.length === 0) return null;
  films.sort((a, b) => (a.year || 9999) - (b.year || 9999) || a.card.title.localeCompare(b.card.title));
  const slug = record?.slug || chosen.find((credit) => credit.slug)?.slug || slugify(record?.name || chosen[0].name);
  const name = record?.name || chosen[0].name;
  const graph = getGraph();
  const iso = new Map(graph.places.filter((place) => place.iso2).map((place) => [place.iso2 as string, place]));
  const byName = new Map(graph.places.map((place) => [place.name.toLowerCase(), place]));
  const countries = (record?.countries || []).map((country) => {
    const place = (country.iso2 && iso.get(country.iso2)) || byName.get(country.name.toLowerCase());
    return { name: country.name, href: place ? `/world/${place.id}` : undefined };
  });
  const awards = personAwards([...seen], directed.length > 0);
  const collaborators = directed.length ? collaboratorsFor(personId, [...seen]) : [];
  const similar = directed.length ? similarDirectors(personId) : [];
  return {
    id: personId,
    slug,
    name,
    path: `/person/${slug}`,
    director: directed.length > 0,
    filmCount: films.length,
    countries,
    portrait: record?.portrait,
    wikipedia: record?.wikipedia,
    films,
    awards,
    collaborators,
    similar,
  };
}

function roleName(role: string): string {
  if (role === "writer") return "Writer";
  if (role === "cast") return "Cast";
  if (role === "director") return "Director";
  return role;
}

function personAwards(filmIds: string[], directed: boolean): PersonAward[] {
  if (!directed) return [];
  const awards = getAwards();
  const bodies = new Map(awards.bodies.map((body) => [body.id, body.name]));
  const ids = new Set(filmIds);
  const rows: PersonAward[] = [];
  for (const entry of awards.entries) {
    const filmId = canonicalFilmId(entry.filmId);
    if (!ids.has(filmId)) continue;
    const title = verifiedById(filmId);
    const bodyName = bodies.get(entry.bodyId);
    const result = entry.result === "winner" ? "Winner" : entry.result === "nominee" ? "Nominee" : entry.result === "competition" ? "Competition" : "";
    if (!title || !bodyName || !result) continue;
    rows.push({
      id: entry.id,
      film: title.title,
      filmHref: title.path,
      bodyId: entry.bodyId,
      bodyName,
      year: entry.year,
      category: entry.category,
      result,
      href: `/awards?body=${encodeURIComponent(entry.bodyId)}&year=${entry.year}`,
    });
  }
  rows.sort((a, b) => a.bodyName.localeCompare(b.bodyName) || b.year - a.year || a.category.localeCompare(b.category));
  return rows;
}

function collaboratorsFor(personId: string, filmIds: string[]): { name: string; href: string; count: number }[] {
  const counts = new Map<string, { name: string; href: string; count: number }>();
  for (const filmId of filmIds) {
    for (const credit of creditsFor(filmId, "cast")) {
      if (!credit.slug || credit.personId === personId) continue;
      const href = `/person/${credit.slug}`;
      const current = counts.get(credit.personId) || { name: credit.name, href, count: 0 };
      current.count += 1;
      counts.set(credit.personId, current);
    }
  }
  return [...counts.values()]
    .filter((person) => person.count > 1)
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 8);
}

function similarDirectors(personId: string): { name: string; href: string; reason: string }[] {
  const self = stats().find((row) => row.id === personId);
  if (!self) return [];
  const ranked = stats()
    .filter((row) => row.id !== self.id)
    .map((row) => {
      const eras = [...self.eras.keys()].filter((id) => row.eras.has(id)).map((id) => self.eras.get(id) || "");
      const countries = [...self.countries.keys()].filter((id) => row.countries.has(id)).map((id) => self.countries.get(id) || "");
      const bodies = [...self.bodies.keys()].filter((id) => row.bodies.has(id)).map((id) => self.bodies.get(id) || "");
      const reason = [...eras.slice(0, 1), ...countries.slice(0, 1), ...bodies.slice(0, 1)].filter(Boolean);
      return { row, score: eras.length + countries.length + bodies.length, reason: reason.join(" · ") };
    })
    .filter((item) => item.score > 0 && item.reason)
    .sort((a, b) => b.score - a.score || b.row.films.length - a.row.films.length || a.row.name.localeCompare(b.row.name))
    .slice(0, 6);
  return ranked.map((item) => ({ name: item.row.name, href: `/person/${item.row.slug}`, reason: item.reason }));
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value.trim());
  } catch {
    return value.trim();
  }
}
