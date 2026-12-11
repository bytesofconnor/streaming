import fs from "fs";
import path from "path";
import { formatRelease, qualityLabel } from "../title/format.ts";

/**
 * Picture rail for the home Awards year toggle.
 * Mount OscarContenders only when items.length is greater than zero.
 */

export type OscarSignal = {
  id: string;
  body: string;
  bodyId: string;
  result: string;
  label: string;
  prize: string;
  categoryId: string | null;
  source: string;
  captured: string;
  rank: number | null;
};

export type OscarFilm = {
  id: string;
  title: string;
  year: number;
  altTitles: string[];
  signals: OscarSignal[];
  vsee: {
    checked?: boolean;
    onVsee?: boolean;
    slug?: string;
    type?: string;
    year?: number | null;
    poster?: string | null;
    quality?: string | null;
  };
};

export type OscarContendersDoc = {
  version: number;
  status: string;
  season: string;
  ceremony: string;
  filmsYear: number;
  asOf: string;
  generatedAt: string;
  notes: string[];
  omissions: { id: string; url: string; reason: string }[];
  categories: { id: string; name: string }[];
  films: OscarFilm[];
  coverage: {
    films: number;
    signals: number;
    onVsee: number;
    onVseeWithPoster: number;
  };
};

export type OscarContenderItem = {
  slug: string;
  title: string;
  year: number;
  poster: string;
  signals: string[];
  quality?: string;
  href: string;
};

export type OscarSignalLink = {
  label: string;
  href: string;
};

export type OscarCategoryFilm = OscarContenderItem & {
  sources: OscarSignalLink[];
};

export type OscarCategoryGroup = {
  id: string;
  name: string;
  films: OscarCategoryFilm[];
};

export type OscarRailModel = {
  items: OscarContenderItem[];
  asOf: string;
  status: "contenders" | "nominees";
  seeAllHref: string;
};

const FESTIVALS = new Set(["cannes", "venice", "tiff"]);
const SEE_ALL = "/awards/oscars-2027";

let cache: OscarContendersDoc | null = null;

export function getOscarContenders(): OscarContendersDoc {
  if (!cache) {
    const file = path.join(process.cwd(), "data/awards/oscar-contenders.json");
    cache = JSON.parse(fs.readFileSync(file, "utf8")) as OscarContendersDoc;
  }
  return cache;
}

export function oscarStatus(value: string): "contenders" | "nominees" {
  return value === "nominees" ? "nominees" : "contenders";
}

export function oscarGuideTitle(status: "contenders" | "nominees"): string {
  return status === "nominees" ? "2027 Oscar nominees" : "2027 Oscar predictions";
}

export function oscarAsOfLine(status: "contenders" | "nominees", asOf: string): string {
  const date = formatRelease(asOf) || asOf;
  if (status === "nominees") return `Academy nominees as of ${date}.`;
  return `Based on precursor awards and published predictions as of ${date}.`;
}

function posterOf(film: OscarFilm): string | null {
  const poster = film.vsee.poster;
  if (!film.vsee.onVsee || !poster || !poster.startsWith("https://") || !film.vsee.slug) return null;
  return poster;
}

function priority(signal: OscarSignal): number {
  if (FESTIVALS.has(signal.bodyId) && (signal.result === "winner" || signal.result === "honoree")) return 0;
  if (signal.result === "winner") return 1;
  if (signal.result === "runner-up") return 2;
  if (signal.result === "honoree") return 3;
  if (signal.result === "nominee") return 4;
  if (signal.bodyId === "goldderby") return 5;
  if (signal.label.toLowerCase().includes("predicted winner")) return 6;
  return 7;
}

function relevant(signal: OscarSignal, categoryId: string): boolean {
  return signal.categoryId === categoryId || signal.categoryId == null;
}

function rankedSignals(film: OscarFilm, categoryId: string): OscarSignal[] {
  return film.signals
    .filter((signal) => relevant(signal, categoryId))
    .slice()
    .sort((a, b) => priority(a) - priority(b) || a.label.localeCompare(b.label));
}

function labelsFor(film: OscarFilm, categoryId: string, limit: number): string[] {
  const labels: string[] = [];
  for (const signal of rankedSignals(film, categoryId)) {
    if (labels.includes(signal.label)) continue;
    labels.push(signal.label);
    if (labels.length >= limit) break;
  }
  return labels;
}

function sourcesFor(film: OscarFilm, categoryId: string): OscarSignalLink[] {
  const links: OscarSignalLink[] = [];
  for (const signal of rankedSignals(film, categoryId)) {
    if (links.some((link) => link.label === signal.label)) continue;
    if (!signal.source.startsWith("https://")) continue;
    links.push({ label: signal.label, href: signal.source });
  }
  return links;
}

function goldRank(film: OscarFilm, categoryId: string): number {
  const ranks = film.signals
    .filter((signal) => signal.categoryId === categoryId && signal.bodyId === "goldderby" && typeof signal.rank === "number")
    .map((signal) => signal.rank as number);
  return ranks.length ? Math.min(...ranks) : 1000;
}

function varietyWinner(film: OscarFilm, categoryId: string): boolean {
  return film.signals.some(
    (signal) =>
      signal.categoryId === categoryId &&
      signal.bodyId === "variety" &&
      signal.label.toLowerCase().includes("predicted winner"),
  );
}

function filmsIn(categoryId: string): OscarFilm[] {
  return getOscarContenders()
    .films.filter((film) => posterOf(film) && film.signals.some((signal) => signal.categoryId === categoryId))
    .slice()
    .sort((a, b) => {
      const rank = goldRank(a, categoryId) - goldRank(b, categoryId);
      if (rank) return rank;
      const predicted = Number(varietyWinner(b, categoryId)) - Number(varietyWinner(a, categoryId));
      if (predicted) return predicted;
      const count = b.signals.length - a.signals.length;
      if (count) return count;
      return a.title.localeCompare(b.title);
    });
}

function toItem(film: OscarFilm, categoryId: string): OscarCategoryFilm | null {
  const poster = posterOf(film);
  const slug = film.vsee.slug;
  if (!poster || !slug) return null;
  const quality = qualityLabel(film.vsee.quality);
  return {
    slug,
    title: film.title,
    year: typeof film.vsee.year === "number" ? film.vsee.year : film.year,
    poster,
    signals: labelsFor(film, categoryId, 3),
    ...(quality ? { quality } : {}),
    href: film.vsee.type === "show" ? `/show/${slug}` : `/film/${slug}`,
    sources: sourcesFor(film, categoryId),
  };
}

export function oscarCategoryGroups(): OscarCategoryGroup[] {
  const groups: OscarCategoryGroup[] = [];
  for (const category of getOscarContenders().categories) {
    const films = filmsIn(category.id)
      .map((film) => toItem(film, category.id))
      .filter((film): film is OscarCategoryFilm => film !== null);
    if (films.length) groups.push({ id: category.id, name: category.name, films });
  }
  return groups;
}

function railItem(film: OscarCategoryFilm): OscarContenderItem {
  return {
    slug: film.slug,
    title: film.title,
    year: film.year,
    poster: film.poster,
    signals: film.signals,
    ...(film.quality ? { quality: film.quality } : {}),
    href: film.href,
  };
}

export function oscarContenderRail(categoryId = "picture"): OscarRailModel {
  const doc = getOscarContenders();
  const items = filmsIn(categoryId)
    .map((film) => toItem(film, categoryId))
    .filter((film): film is OscarCategoryFilm => film !== null)
    .map(railItem);
  return {
    items,
    asOf: doc.asOf,
    status: oscarStatus(doc.status),
    seeAllHref: SEE_ALL,
  };
}

export function oscarContenderRailModel(): OscarRailModel {
  return oscarContenderRail("picture");
}
