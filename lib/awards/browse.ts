import type { AwardCategory } from "./present";

export const CEREMONY_REGIONS = [
  { id: "hollywood", label: "Hollywood" },
  { id: "europe", label: "Europe" },
  { id: "asia", label: "Asian cinema" },
  { id: "latin-america", label: "Latin America" },
  { id: "ireland", label: "Irish cinema" },
] as const;

export type BrowseCard = {
  key: string;
  filmId: string;
  title: string;
  filmYear: number | null;
  ceremonyYear: number;
  bodyId: string;
  bodyName: string;
  bodyRegion: string;
  heading: string;
  prizeLabel: string;
  ceremonyLabel: string;
  categories: AwardCategory[];
  posterUrl: string | null;
  href: string;
  quality: string | null;
  imdbId: string | null;
  cannesOscar: boolean;
};

export type BrowseQuery = {
  region?: string;
  year?: number;
  decade?: number;
  result?: "winner" | "nominee" | "all";
  body?: string;
  cross?: "4k" | "cannes-oscars";
  order?: "newest" | "oldest";
};

export type YearGroup = {
  year: number;
  heading: string;
  cards: BrowseCard[];
};

/** Decade choices appear only once an on-box ceremony reaches 2011 or earlier. */
export function decadeChoices(years: number[]): { id: number; label: string }[] {
  if (years.length === 0 || Math.min(...years) > 2011) return [];
  const decades = new Set(years.map((year) => Math.floor(year / 10) * 10));
  return [...decades]
    .sort((a, b) => b - a)
    .map((decade) => ({ id: decade, label: `${decade}s` }));
}

export function filterBrowse(cards: BrowseCard[], query: BrowseQuery): BrowseCard[] {
  const result = query.result || "winner";
  let rows = cards
    .map((card) => {
      const categories = result === "all" ? card.categories : card.categories.filter((item) => item.result === result);
      return { ...card, categories };
    })
    .filter((card) => card.categories.length > 0);
  if (query.region) rows = rows.filter((card) => card.bodyRegion === query.region);
  if (query.body) rows = rows.filter((card) => card.bodyId === query.body);
  if (query.year) rows = rows.filter((card) => card.ceremonyYear === query.year);
  if (query.decade) {
    const start = query.decade;
    rows = rows.filter((card) => card.ceremonyYear >= start && card.ceremonyYear < start + 10);
  }
  if (query.cross === "4k") {
    rows = rows.filter((card) => /4k/i.test(card.quality || "") && card.categories.some((item) => item.result === "winner"));
  }
  if (query.cross === "cannes-oscars") {
    rows = rows.filter((card) => card.cannesOscar && card.bodyId === "cannes");
  }
  return rows;
}

export function groupBrowse(cards: BrowseCard[], query: BrowseQuery): YearGroup[] {
  const order = query.order === "oldest" ? "oldest" : "newest";
  const groups = new Map<number, BrowseCard[]>();
  for (const card of cards) {
    const list = groups.get(card.ceremonyYear) || [];
    list.push(card);
    groups.set(card.ceremonyYear, list);
  }
  const years = [...groups.keys()].sort((a, b) => (order === "oldest" ? a - b : b - a));
  return years.map((year) => {
    const list = groups.get(year) || [];
    list.sort((a, b) => a.bodyName.localeCompare(b.bodyName) || a.title.localeCompare(b.title));
    const heading = query.body && list[0] ? list[0].heading : String(year);
    return { year, heading, cards: list };
  });
}

export function titleCount(cards: BrowseCard[]): number {
  return new Set(cards.map((card) => card.filmId)).size;
}

export function winCount(cards: BrowseCard[]): number {
  return cards.reduce((sum, card) => sum + card.categories.filter((item) => item.result === "winner").length, 0);
}
