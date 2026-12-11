export type AwardBodyInfo = {
  id: string;
  name: string;
  prize: string;
  group: string;
  summary: string;
  editionNoun: string | null;
};

export const AWARD_BODIES: AwardBodyInfo[] = [
  { id: "oscars", name: "Oscars", prize: "Best Picture", group: "Major", summary: "Oscar", editionNoun: "Academy Awards" },
  { id: "globes", name: "Golden Globes", prize: "Best Motion Picture", group: "Major", summary: "Globe", editionNoun: "Golden Globes" },
  { id: "bafta", name: "BAFTA", prize: "Best Film", group: "Major", summary: "BAFTA", editionNoun: "BAFTA Film Awards" },
  { id: "cannes", name: "Cannes", prize: "Palme d'Or", group: "Major", summary: "Cannes", editionNoun: "Cannes Film Festival" },
  { id: "venice", name: "Venice", prize: "Golden Lion", group: "Major", summary: "Venice", editionNoun: "Venice Film Festival" },
  { id: "sundance", name: "Sundance", prize: "Grand Jury Prize", group: "Major", summary: "Sundance", editionNoun: "Sundance Film Festival" },
  { id: "berlin", name: "Berlin", prize: "Golden Bear", group: "Major", summary: "Berlin", editionNoun: "Berlinale" },
  { id: "afa", name: "Asian Film Awards", prize: "Best Film", group: "Asian", summary: "Asian Film Awards", editionNoun: "Asian Film Awards" },
  { id: "horse", name: "Golden Horse", prize: "Best Narrative Feature", group: "Asian", summary: "Golden Horse", editionNoun: "Golden Horse Awards" },
  { id: "busan", name: "Busan", prize: "New Currents", group: "Asian", summary: "Busan", editionNoun: "Busan International Film Festival" },
  { id: "tokyo", name: "Tokyo", prize: "Grand Prix", group: "Asian", summary: "Tokyo", editionNoun: "Tokyo International Film Festival" },
  { id: "ariel", name: "Ariel", prize: "Best Picture", group: "Latin America", summary: "Ariel", editionNoun: "Ariel Awards" },
  { id: "guadalajara", name: "Guadalajara", prize: "Mezcal Award", group: "Latin America", summary: "Guadalajara", editionNoun: "Guadalajara Film Festival" },
  { id: "morelia", name: "Morelia", prize: "Best Mexican Feature", group: "Latin America", summary: "Morelia", editionNoun: "Morelia Film Festival" },
  { id: "platino", name: "Platino", prize: "Best Ibero-American Film", group: "Latin America", summary: "Platino", editionNoun: "Platino Awards" },
  { id: "mar-del-plata", name: "Mar del Plata", prize: "Golden Ástor", group: "Latin America", summary: "Mar del Plata", editionNoun: "Mar del Plata Film Festival" },
  { id: "fenavid", name: "FENAVID", prize: "Best Fiction Feature", group: "Latin America", summary: "FENAVID", editionNoun: null },
  { id: "ifta", name: "IFTA", prize: "Best Film", group: "Irish", summary: "IFTA", editionNoun: "IFTA Film & Drama Awards" },
  { id: "galway", name: "Galway", prize: "Best Irish Feature", group: "Irish", summary: "Galway", editionNoun: null },
  { id: "dublin", name: "Dublin", prize: "Audience Award", group: "Irish", summary: "Dublin", editionNoun: null },
];

const BODY_INDEX = new Map(AWARD_BODIES.map((body, index) => [body.id, index]));

const STANDALONE_PRIZES = new Set([
  "Palme d'Or",
  "Golden Lion",
  "Golden Bear",
  "Golden Ástor",
  "Caméra d'Or",
  "Volpi Cup for Best Actress",
  "Volpi Cup for Best Actor",
]);

export const CEREMONY_YEARS = [2026, 2025, 2024, 2023, 2022] as const;

export type PresentEntry = {
  filmId: string;
  bodyId: string;
  year: number;
  category: string;
  result: "winner" | "nominee" | "competition";
  source: string;
};

export type PresentFilm = {
  id: string;
  title: string;
  year: number | null;
};

export type AwardCategory = {
  category: string;
  result: "winner" | "nominee";
};

export type AwardCardModel = {
  key: string;
  filmId: string;
  bodyId: string;
  bodyName: string;
  ceremonyYear: number;
  filmYear: number | null;
  title: string;
  heading: string;
  categories: AwardCategory[];
};

export type AwardSection = {
  key: string;
  year: number;
  bodyId: string;
  heading: string;
  cards: AwardCardModel[];
};

export type FestivalRail = {
  id: string;
  label: string;
  href: string;
  cards: AwardCardModel[];
};

export function bodyById(id: string): AwardBodyInfo | undefined {
  return AWARD_BODIES.find((body) => body.id === id);
}

export function ordinalFromSource(source: string): string | null {
  let decoded = source;
  try {
    decoded = decodeURIComponent(source);
  } catch {
    decoded = source;
  }
  const match = decoded.match(/(?:^|\/)(\d+)(st|nd|rd|th)_/i);
  if (!match) return null;
  return `${match[1]}${match[2].toLowerCase()}`;
}

export function ceremonyHeading(bodyId: string, year: number, sources: string[]): string {
  const body = bodyById(bodyId);
  const name = body?.name || bodyId;
  const ordinal = sources.map((source) => ordinalFromSource(source)).find((item) => item) || null;
  if (ordinal && body?.editionNoun) return `${name} ${year} · ${ordinal} ${body.editionNoun}`;
  if (ordinal) return `${name} ${year} · ${ordinal}`;
  return `${name} ${year}`;
}

export function onVseeMatch(match: { checked?: boolean; onVsee?: boolean } | undefined): boolean {
  return Boolean(match && match.checked && match.onVsee);
}

function categorySort(a: AwardCategory, b: AwardCategory) {
  if (a.result !== b.result) return a.result === "winner" ? -1 : 1;
  return a.category.localeCompare(b.category);
}

/** One card per film inside a single award body and ceremony year. Other bodies stay separate. */
export function collapseCards<T extends PresentFilm>(entries: PresentEntry[], films: Map<string, T>): AwardCardModel[] {
  const groups = new Map<string, PresentEntry[]>();
  for (const entry of entries) {
    if (entry.result === "competition") continue;
    const key = `${entry.filmId}|${entry.bodyId}|${entry.year}`;
    const list = groups.get(key) || [];
    list.push(entry);
    groups.set(key, list);
  }
  const cards: AwardCardModel[] = [];
  for (const [key, list] of groups) {
    const first = list[0];
    const film = films.get(first.filmId);
    const categories: AwardCategory[] = [];
    const seen = new Set<string>();
    for (const entry of list) {
      if (entry.result !== "winner" && entry.result !== "nominee") continue;
      const mark = `${entry.result}|${entry.category}`;
      if (seen.has(mark)) continue;
      seen.add(mark);
      categories.push({ category: entry.category, result: entry.result });
    }
    categories.sort(categorySort);
    if (categories.length === 0) continue;
    cards.push({
      key,
      filmId: first.filmId,
      bodyId: first.bodyId,
      bodyName: bodyById(first.bodyId)?.name || first.bodyId,
      ceremonyYear: first.year,
      filmYear: film?.year ?? null,
      title: film?.title || "Untitled",
      heading: ceremonyHeading(first.bodyId, first.year, list.map((entry) => entry.source)),
      categories,
    });
  }
  return cards;
}

export function filterCards(
  cards: AwardCardModel[],
  filter: { bodyId?: string; year?: number; result?: "winner" | "nominee" | "all" },
): AwardCardModel[] {
  const result = filter.result || "winner";
  return cards
    .map((card) => {
      const categories = result === "all" ? card.categories : card.categories.filter((item) => item.result === result);
      return { ...card, categories };
    })
    .filter((card) => card.categories.length > 0)
    .filter((card) => (filter.bodyId ? card.bodyId === filter.bodyId : true))
    .filter((card) => (filter.year ? card.ceremonyYear === filter.year : true));
}

export function awardSections(cards: AwardCardModel[]): AwardSection[] {
  const groups = new Map<string, AwardCardModel[]>();
  for (const card of cards) {
    const key = `${card.ceremonyYear}|${card.bodyId}`;
    const list = groups.get(key) || [];
    list.push(card);
    groups.set(key, list);
  }
  const sections: AwardSection[] = [];
  for (const [key, list] of groups) {
    const [yearText, bodyId] = key.split("|");
    const year = Number(yearText);
    list.sort((a, b) => b.ceremonyYear - a.ceremonyYear || a.title.localeCompare(b.title));
    sections.push({
      key,
      year,
      bodyId,
      heading: list[0]?.heading || ceremonyHeading(bodyId, year, []),
      cards: list,
    });
  }
  sections.sort((a, b) => b.year - a.year || (BODY_INDEX.get(a.bodyId) ?? 99) - (BODY_INDEX.get(b.bodyId) ?? 99));
  return sections;
}

export function sortCardsByRating<T extends { rating: number | null; title: string }>(cards: T[]): T[] {
  return [...cards].sort((a, b) => {
    if (a.rating == null && b.rating == null) return a.title.localeCompare(b.title);
    if (a.rating == null) return 1;
    if (b.rating == null) return -1;
    return b.rating - a.rating || a.title.localeCompare(b.title);
  });
}

export function festivalRails(cards: AwardCardModel[], limit = 12): FestivalRail[] {
  const winners = cards
    .map((card) => ({ ...card, categories: card.categories.filter((item) => item.result === "winner") }))
    .filter((card) => card.categories.length > 0);
  const rails: FestivalRail[] = [];
  for (const body of AWARD_BODIES) {
    const bodyCards = winners
      .filter((card) => card.bodyId === body.id)
      .sort((a, b) => b.ceremonyYear - a.ceremonyYear || a.title.localeCompare(b.title));
    if (bodyCards.length === 0) continue;
    const years = bodyCards.map((card) => card.ceremonyYear).sort((a, b) => a - b);
    const span = years[0] === years[years.length - 1] ? String(years[0]) : `${years[0]}–${years[years.length - 1]}`;
    rails.push({
      id: body.id,
      label: `${body.name} · ${body.prize} ${span}`,
      href: `/awards?body=${body.id}`,
      cards: bodyCards.slice(0, limit),
    });
  }
  return rails;
}

function prefersWinner(card: AwardCardModel): number {
  return card.categories.some((item) => item.result === "winner") ? 0 : 1;
}

/** One card per film: a win beats a nomination, then the newest ceremony. */
export function oneCardPerFilm(cards: AwardCardModel[]): AwardCardModel[] {
  const ranked = [...cards].sort((a, b) => {
    const winner = prefersWinner(a) - prefersWinner(b);
    if (winner !== 0) return winner;
    if (a.ceremonyYear !== b.ceremonyYear) return b.ceremonyYear - a.ceremonyYear;
    return (BODY_INDEX.get(a.bodyId) ?? 99) - (BODY_INDEX.get(b.bodyId) ?? 99) || a.title.localeCompare(b.title);
  });
  const kept = new Map<string, AwardCardModel>();
  for (const card of ranked) {
    if (!kept.has(card.filmId)) kept.set(card.filmId, card);
  }
  return [...kept.values()];
}

function roundRobin(cards: AwardCardModel[], limit: number): AwardCardModel[] {
  const byYear = new Map<number, AwardCardModel[]>();
  for (const card of cards) {
    const list = byYear.get(card.ceremonyYear) || [];
    list.push(card);
    byYear.set(card.ceremonyYear, list);
  }
  const years = [...byYear.keys()].sort((a, b) => b - a);
  years.forEach((year, index) => {
    const list = byYear.get(year) || [];
    list.sort((a, b) => (BODY_INDEX.get(a.bodyId) ?? 99) - (BODY_INDEX.get(b.bodyId) ?? 99) || a.title.localeCompare(b.title));
    const shift = list.length ? index % list.length : 0;
    byYear.set(year, list.slice(shift).concat(list.slice(0, shift)));
  });
  const out: AwardCardModel[] = [];
  let index = 0;
  while (out.length < limit) {
    let added = false;
    for (const year of years) {
      const list = byYear.get(year) || [];
      if (index < list.length) {
        out.push(list[index]);
        added = true;
        if (out.length >= limit) break;
      }
    }
    if (!added) break;
    index += 1;
  }
  return out;
}

/**
 * Home preview: winners before nominees, one film once, newest ceremonies mixed
 * with older ones instead of a single year dumped at the front.
 */
export function mixPreview(cards: AwardCardModel[], limit = 12): AwardCardModel[] {
  const winners = oneCardPerFilm(cards.filter((card) => card.categories.some((item) => item.result === "winner")));
  const winnerIds = new Set(winners.map((card) => card.filmId));
  const nominees = oneCardPerFilm(cards.filter((card) => !winnerIds.has(card.filmId)));
  const mixed = roundRobin(winners, limit);
  if (mixed.length < limit) mixed.push(...roundRobin(nominees, limit - mixed.length));
  return mixed;
}

/** One year of the home rail: one card per film, wins before nominations. */
export function yearPreview(cards: AwardCardModel[], year: number, limit = 12): AwardCardModel[] {
  const picked = oneCardPerFilm(cards.filter((card) => card.ceremonyYear === year));
  picked.sort((a, b) => prefersWinner(a) - prefersWinner(b) || (BODY_INDEX.get(a.bodyId) ?? 99) - (BODY_INDEX.get(b.bodyId) ?? 99) || a.title.localeCompare(b.title));
  return picked.slice(0, limit);
}

export function categoryLine(categories: AwardCategory[]): string {
  return categories
    .map((item) => (item.result === "nominee" ? `${item.category} nominee` : item.category))
    .join(" · ");
}

function countLabel(count: number, word: string): string {
  return `${count} ${count === 1 ? word : `${word}s`}`;
}

/** One scannable line. The category names stay in the preview. */
export function prizeLine(bodyName: string, categories: AwardCategory[]): string {
  const wins = categories.filter((item) => item.result === "winner").length;
  const nominations = categories.filter((item) => item.result === "nominee").length;
  if (wins && nominations) return `${bodyName} · ${countLabel(wins, "win")} · ${countLabel(nominations, "nomination")}`;
  if (wins) return `${bodyName} · ${countLabel(wins, "win")}`;
  if (nominations) return `${bodyName} · ${countLabel(nominations, "nomination")}`;
  return bodyName;
}

/** Film year and ceremony on one line, for example "2025 · 98th Oscars". */
export function ceremonyStamp(filmYear: number | null, bodyName: string, year: number, sources: string[]): string {
  const ordinal = sources.map((source) => ordinalFromSource(source)).find((item) => item);
  const ceremony = ordinal ? `${ordinal} ${bodyName}` : `${bodyName} ${year}`;
  return filmYear ? `${filmYear} · ${ceremony}` : ceremony;
}

/** Wins and nominations across every body. A named prize stands alone; other Oscars say Oscar. */
export function awardSummary(entries: PresentEntry[]): string {
  const kept = entries.filter((entry) => entry.result === "winner" || entry.result === "nominee");
  const sorted = [...kept].sort((a, b) => {
    if (a.year !== b.year) return a.year - b.year;
    const bodies = (BODY_INDEX.get(a.bodyId) ?? 99) - (BODY_INDEX.get(b.bodyId) ?? 99);
    if (bodies !== 0) return bodies;
    if (a.result !== b.result) return a.result === "winner" ? -1 : 1;
    return a.category.localeCompare(b.category);
  });
  return sorted
    .map((entry) => {
      const nominee = entry.result === "nominee" ? " nominee" : "";
      if (entry.result === "winner" && STANDALONE_PRIZES.has(entry.category)) {
        return `${entry.category} ${entry.year}`;
      }
      const short = bodyById(entry.bodyId)?.summary || entry.bodyId;
      return `${short} ${entry.category}${nominee} ${entry.year}`;
    })
    .join(" · ");
}

export function groupsInOrder(): { group: string; bodies: AwardBodyInfo[] }[] {
  const groups: { group: string; bodies: AwardBodyInfo[] }[] = [];
  for (const body of AWARD_BODIES) {
    const last = groups[groups.length - 1];
    if (!last || last.group !== body.group) groups.push({ group: body.group, bodies: [body] });
    else last.bodies.push(body);
  }
  return groups;
}
