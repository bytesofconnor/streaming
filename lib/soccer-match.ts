/** Chicago kickoff dates and verified Heat Live matching. No network. */

export const CHICAGO = "America/Chicago";

export const LEAGUES = [
  { id: "eng.1", name: "Premier League" },
  { id: "esp.1", name: "La Liga" },
  { id: "fra.1", name: "Ligue 1" },
  { id: "ger.1", name: "Bundesliga" },
  { id: "eng.2", name: "Championship" },
  { id: "usa.1", name: "MLS" },
  { id: "mex.1", name: "Liga MX" },
  { id: "bol.1", name: "Bolivian División Profesional" },
  { id: "col.1", name: "Colombian Primera A" },
  { id: "ita.1", name: "Serie A" },
  { id: "uefa.champions", name: "Champions League" },
  { id: "uefa.europa", name: "Europa League" },
] as const;

export const CUPS = [
  { id: "eng.fa", name: "FA Cup" },
  { id: "eng.league_cup", name: "Carabao Cup" },
] as const;

export const FETCH_LEAGUES = [...LEAGUES, ...CUPS];

export type LeagueFilter = "all" | "live" | "unknown" | (typeof FETCH_LEAGUES)[number]["id"];

const GENERIC = new Set([
  "fc", "afc", "cf", "sc", "ac", "sv", "cd", "club", "football", "soccer",
  "the", "and", "de", "la", "el", "los", "las", "real", "city", "town",
  "united", "utd", "wanderers", "albion", "hotspur", "rovers", "athletic",
  "county", "sporting",
]);

/** Tokens that more than one club shares, so they never match on their own. */
const SHARED = new Set(["manchester", "sheffield", "madrid", "milan", "inter", "paris"]);

/** Short names that show up in Heat Live titles. Keyed by the folded club name. */
const ALIASES: Record<string, string[]> = {
  "manchester city": ["man city"],
  "manchester united": ["man utd", "man united"],
  "nottingham forest": ["nottm forest", "n forest"],
  "crystal palace": ["c palace"],
  "west bromwich albion": ["west brom", "w brom"],
  "wolverhampton wanderers": ["wolves"],
  "tottenham hotspur": ["spurs"],
  "sheffield united": ["sheff utd", "sheff united"],
  "sheffield wednesday": ["sheff weds", "sheff wed"],
  "west ham united": ["west ham"],
  "afc bournemouth": ["bmouth"],
  "preston north end": ["preston", "preston ne"],
  "queens park rangers": ["qpr"],
  "middlesbrough": ["mboro"],
  "brighton and hove albion": ["brighton"],
  "hamburg sv": ["hamburger sv"],
  "schalke 04": ["fc schalke"],
};

const LIVE_BEFORE_MIN = 90;
const LIVE_AFTER_MIN = 20;
const TIGHT_BEFORE_MIN = 20;
const TIGHT_AFTER_MIN = 15;

export type ChannelListing = {
  number: number;
  name: string;
  slug: string;
  title: string;
  start?: string;
};

export type ChannelPick = {
  number: number;
  name: string;
  slug: string;
  title: string;
};

export type ScheduledMatch = {
  id: string;
  start: string;
  state: "pre" | "in" | "post";
  pinned: boolean;
  leagueId: string;
  league: string;
  channel: { number: number; name: string; slug: string } | null;
};

export function chicagoDateKey(instant: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: CHICAGO,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
}

/** Accept an ESPN instant only when it carries an explicit offset. */
export function parseKickoff(value: unknown): string | null {
  if (typeof value !== "string" || value.length === 0) return null;
  if (!/(?:Z|[+-]\d{2}:?\d{2})$/.test(value)) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

export function chicagoDateKeyFromIso(iso: string): string | null {
  const parsed = parseKickoff(iso);
  if (!parsed) return null;
  return chicagoDateKey(new Date(parsed));
}

/** Add calendar days to a YYYY-MM-DD key. This does not add 24-hour chunks. */
export function addChicagoDays(key: string, days: number): string {
  const [year, month, day] = key.split("-").map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day + days));
  const y = utc.getUTCFullYear();
  const m = String(utc.getUTCMonth() + 1).padStart(2, "0");
  const d = String(utc.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function chicagoStamp(key: string): string {
  return key.replaceAll("-", "");
}

export function weekStamps(now: Date, days = 7): string[] {
  const start = chicagoDateKey(now);
  return Array.from({ length: days }, (_, index) => chicagoStamp(addChicagoDays(start, index)));
}

export function inChicagoWindow(iso: string, now: Date, days = 7): boolean {
  const key = chicagoDateKeyFromIso(iso);
  if (!key) return false;
  const start = chicagoDateKey(now);
  const end = addChicagoDays(start, days - 1);
  return key >= start && key <= end;
}

export function kickoffLabel(iso: string): string {
  const parsed = parseKickoff(iso);
  if (!parsed) return "";
  return new Intl.DateTimeFormat("en-US", {
    timeZone: CHICAGO,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(parsed));
}

export function chicagoDayLabel(key: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: CHICAGO,
    weekday: "long",
    month: "short",
    day: "numeric",
  }).format(new Date(`${key}T18:00:00Z`));
}

export function compareKickoff<T extends { start: string; pinned: boolean; league: string }>(a: T, b: T): number {
  const byTime = a.start.localeCompare(b.start);
  if (byTime !== 0) return byTime;
  if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
  return a.league.localeCompare(b.league);
}

export function parseLeagueFilter(value: string | undefined): LeagueFilter {
  if (!value || value === "all") return "all";
  if (value === "live") return "live";
  const known = FETCH_LEAGUES.find((league) => league.id === value);
  return known ? known.id : "unknown";
}

export function leagueName(id: string): string | undefined {
  return FETCH_LEAGUES.find((league) => league.id === id)?.name;
}

function fold(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9+]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function phraseIn(text: string, phrase: string): boolean {
  if (!phrase) return false;
  const body = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+");
  return new RegExp(`(?:^|\\s)${body}(?:\\s|$)`).test(text);
}

function distinctiveParts(folded: string): string[] {
  return folded.split(" ").filter((part) => part.length >= 5 && !GENERIC.has(part) && !/^\d+$/.test(part));
}

export function teamInTitle(name: string, title: string): boolean {
  const text = fold(title);
  const folded = fold(name);
  if (!text || !folded) return false;
  if (phraseIn(text, folded)) return true;
  for (const alias of ALIASES[folded] || []) {
    if (phraseIn(text, alias)) return true;
  }
  const parts = distinctiveParts(folded);
  if (parts.length === 0) return false;
  if (parts.length === 1) {
    if (SHARED.has(parts[0])) return false;
    return phraseIn(text, parts[0]);
  }
  return parts.every((part) => phraseIn(text, part));
}

function isUnwanted(title: string): boolean {
  const text = fold(title);
  if (/\b(wsl|women|womens|femenil|femenino)\b/.test(text)) return true;
  if (/\b(retro|greatest|highlight|highlights|hlts|reload|preview|netbusters|mornings|reaction|fanzone|stories)\b/.test(text)) return true;
  if (/\bgoal zone\b/.test(text) || /\blive scores\b/.test(text)) return true;
  if (/\ben 60\b/.test(text) || /\b90 in 30\b/.test(text) || /\bin 60\b/.test(text) || /\bhl\b/.test(text)) return true;
  if (/\b\d{2}\s*\/\s*\d{2}\b/.test(title) && !/\b26\s*\/\s*27\b/.test(title)) return true;
  if (/\b\d{2}\s*-\s*\d{2}\b/.test(title)) return true;
  if (/\b(?:19|20)\d{2}\b/.test(title) && !/\b202[6-9]\b/.test(title)) return true;
  return false;
}

function isLiveStyle(title: string): boolean {
  if (/\blive\s+(efl|pl|snf)\b/i.test(title)) return true;
  if (/\bsoccer\s*-\s*/i.test(title)) return true;
  if (/f[uú]tbol\s+.+\s-\s+/i.test(title)) return true;
  return false;
}

function broadcasterHit(blob: string, channel: string): boolean {
  if (/usa network/.test(channel) && /\busa\b/.test(blob)) return true;
  if (/telemundo/.test(channel) && /\b(tele|telemundo)\b/.test(blob)) return true;
  if (/universo/.test(channel) && /\buniverso\b/.test(blob)) return true;
  if (/cbs sports/.test(channel) && /\b(cbssn|golazo)\b/.test(blob)) return true;
  if (/\bnbc\b/.test(channel) && !/\bcnbc\b/.test(channel) && /\bnbc\b/.test(blob)) return true;
  if (/sky sports/.test(channel) && /\bsky\b/.test(blob)) return true;
  if (/\btnt\b/.test(channel) && /\b(tnt|bt sport)\b/.test(blob)) return true;
  if (/bein/.test(channel) && /\bbein\b/.test(blob)) return true;
  if (/\btudn\b/.test(channel) && /\btudn\b/.test(blob)) return true;
  if (/fox soccer/.test(channel) && /fox soccer/.test(blob)) return true;
  if (/espn\+/.test(channel) && /espn\+/.test(blob)) return true;
  if (/\bespn\b/.test(channel) && !/deportes/.test(channel) && /\bespn\b/.test(blob) && !/espn\+/.test(blob)) return true;
  return false;
}

function listingPenalty(listing: ChannelListing): number {
  const raw = listing.name.toLowerCase();
  const name = fold(listing.name);
  let score = 0;
  if (/backup|-2|live event/.test(raw)) score += 5;
  if (/\bwest\b/.test(name) && /usa network|telemundo|universo/.test(name)) score += 1;
  return score;
}

/**
 * A Heat Live listing counts only when the title names both clubs and the
 * program starts at that kickoff. Broadcaster names break ties. They never
 * create a channel on their own.
 */
export function matchChannel(
  game: { home: string; away: string; kickoff: string; broadcasters: string[] },
  listings: ChannelListing[],
): ChannelPick | null {
  const kickoff = parseKickoff(game.kickoff);
  if (!kickoff) return null;
  const kick = new Date(kickoff).getTime();
  const blob = fold(game.broadcasters.join(" "));
  const hits: { listing: ChannelListing; delta: number; broadcaster: boolean }[] = [];
  for (const listing of listings) {
    if (!listing.title || !Number.isFinite(listing.number)) continue;
    if (isUnwanted(listing.title)) continue;
    if (!teamInTitle(game.home, listing.title) || !teamInTitle(game.away, listing.title)) continue;
    const startIso = parseKickoff(listing.start);
    if (!startIso) continue;
    const deltaMin = (new Date(startIso).getTime() - kick) / 60000;
    const live = isLiveStyle(listing.title);
    const before = live ? LIVE_BEFORE_MIN : TIGHT_BEFORE_MIN;
    const after = live ? LIVE_AFTER_MIN : TIGHT_AFTER_MIN;
    if (deltaMin < -before || deltaMin > after) continue;
    hits.push({
      listing,
      delta: Math.abs(deltaMin),
      broadcaster: broadcasterHit(blob, fold(listing.name)),
    });
  }
  if (hits.length === 0) return null;
  hits.sort((a, b) => {
    if (a.broadcaster !== b.broadcaster) return a.broadcaster ? -1 : 1;
    if (a.delta !== b.delta) return a.delta - b.delta;
    const penalty = listingPenalty(a.listing) - listingPenalty(b.listing);
    if (penalty !== 0) return penalty;
    return a.listing.number - b.listing.number;
  });
  const best = hits[0].listing;
  return { number: best.number, name: best.name, slug: best.slug, title: best.title };
}

export function selectHomeSoccer<T extends ScheduledMatch>(games: T[], now: Date):
  | { kind: "tonight"; date: string; games: T[] }
  | { kind: "none"; date: string; next: T | null } {
  const today = chicagoDateKey(now);
  const watchable = games.filter((game) => game.channel && game.state !== "post" && chicagoDateKeyFromIso(game.start));
  const tonight = watchable.filter((game) => chicagoDateKeyFromIso(game.start) === today).sort(compareKickoff);
  if (tonight.length > 0) return { kind: "tonight", date: today, games: tonight };
  const next = watchable
    .filter((game) => game.state === "in" || new Date(game.start).getTime() >= now.getTime())
    .sort(compareKickoff)[0] ?? null;
  return { kind: "none", date: today, next };
}

export function groupByDay<T extends ScheduledMatch>(games: T[]): { key: string; label: string; games: T[] }[] {
  const sorted = games
    .filter((game) => game.channel && game.state !== "post" && chicagoDateKeyFromIso(game.start))
    .sort(compareKickoff);
  const groups: { key: string; label: string; games: T[] }[] = [];
  for (const game of sorted) {
    const key = chicagoDateKeyFromIso(game.start);
    if (!key) continue;
    const last = groups[groups.length - 1];
    if (!last || last.key !== key) groups.push({ key, label: chicagoDayLabel(key), games: [game] });
    else last.games.push(game);
  }
  return groups;
}

function streamingServices(broadcasters: string[]): string[] {
  const blob = broadcasters.join(" ");
  const found: string[] = [];
  if (/peacock/i.test(blob)) found.push("Peacock");
  if (/paramount\s*\+/i.test(blob)) found.push("Paramount+");
  if (/espn\s*\+/i.test(blob)) found.push("ESPN+");
  return found;
}

function joinList(items: string[]): string {
  if (items.length <= 1) return items[0] || "";
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

export function leagueFilterCopy(options: {
  filter: LeagueFilter;
  leagueName?: string;
  upcoming: number;
  verified: number;
  live: number;
  verifiedLive: number;
  broadcasters: string[];
}): string | null {
  if (options.filter === "unknown") return "That league isn't in this guide.";
  if (options.filter === "live") {
    if (options.verifiedLive > 0) return null;
    if (options.live > 0) return "Matches are live, but none are on a Heat Live channel yet.";
    return "Nothing is live right now.";
  }
  if (options.verified > 0) return null;
  if (options.upcoming === 0) {
    return options.leagueName
      ? `No upcoming ${options.leagueName} matches this week.`
      : "No upcoming soccer matches this week.";
  }
  const noun = options.upcoming === 1 ? "match" : "matches";
  const lead = options.leagueName
    ? `${options.leagueName} has ${options.upcoming} upcoming ${noun}.`
    : `There are ${options.upcoming} upcoming ${noun}.`;
  const services = streamingServices(options.broadcasters);
  const serviceLine = services.length
    ? ` ESPN lists ${joinList(services)}. ${services.length === 1 ? "That isn't a Heat Live channel." : "Those aren't Heat Live channels."}`
    : "";
  return `${lead} None are on a Heat Live channel yet.${serviceLine}`;
}
