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
  evidence?: string;
};

export type ScheduledMatch = {
  id: string;
  start: string;
  state: "pre" | "in" | "post";
  pinned: boolean;
  leagueId: string;
  league: string;
  channel: { number: number; name: string; slug: string } | null;
  watch?: string[];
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

const SERVICE_RULES: { id: string; label: string; test: RegExp }[] = [
  { id: "paramount", label: "Paramount+", test: /paramount\s*\+|golazo/i },
  { id: "cbssn", label: "CBS Sports Network", test: /\bcbssn\b|cbs sports network/i },
  { id: "peacock", label: "Peacock", test: /peacock/i },
  { id: "espnplus", label: "ESPN+", test: /espn\s*\+/i },
  { id: "apple", label: "Apple TV", test: /apple tv|mls season pass/i },
  { id: "fox", label: "FOX", test: /\bfs1\b|fox sports 1|fox soccer/i },
  { id: "tudn", label: "TUDN", test: /\btudn\b/i },
  { id: "vix", label: "ViX", test: /\bvix\b/i },
  { id: "usa", label: "USA Network", test: /\busa net\b|\busa network\b/i },
  { id: "nbc", label: "NBC", test: /\bnbc\b/i },
  { id: "telemundo", label: "Telemundo", test: /\btele\b|telemundo/i },
  { id: "espn", label: "ESPN", test: /\bespn\b/i },
  { id: "bein", label: "beIN", test: /\bbein\b/i },
];

/** A channel whose name is that broadcaster's feed, not a movie network that shares the brand. */
export function feedFamily(channelName: string): string | null {
  const name = channelName.toLowerCase();
  if (/paramount\s*\+/.test(name) && !/showtime|network|movies/.test(name)) return "paramount";
  if (/golazo/.test(name)) return "paramount";
  if (/cbs sports network/.test(name)) return "cbssn";
  if (/peacock/.test(name)) return "peacock";
  if (/espn\s*\+/.test(name)) return "espnplus";
  if (/apple tv|mls season pass/.test(name)) return "apple";
  if (/fox soccer plus/.test(name) || /fox sports 1/.test(name) || /\bfs1\b/.test(name)) return "fox";
  if (/\btudn\b/.test(name)) return "tudn";
  if (/vix/.test(name)) return "vix";
  if (/\befl\b/.test(name)) return "efl";
  if (/usa soccer/.test(name)) return "usa-soccer";
  if (/\bppv\b/.test(name) || /live event/.test(name)) return "event";
  return null;
}

/** Stable feeds worth a 72-hour guide pull. Numbered event and PPV slots are not. */
export function isStableCarrier(channelName: string): boolean {
  const family = feedFamily(channelName);
  if (!family || family === "event") return false;
  return true;
}

function familyMatchesBroadcaster(family: string, broadcasters: string[]): boolean {
  const blob = broadcasters.join(" ");
  if (family === "paramount" || family === "efl" || family === "usa-soccer") return /paramount\s*\+|golazo|cbssn|cbs sports/i.test(blob);
  if (family === "cbssn") return /paramount\s*\+|golazo|cbssn|cbs sports/i.test(blob);
  if (family === "peacock") return /peacock/i.test(blob);
  if (family === "espnplus") return /espn\s*\+/i.test(blob);
  if (family === "apple") return /apple tv|mls season pass/i.test(blob);
  if (family === "fox") return /\bfs1\b|fox sports 1|fox soccer/i.test(blob);
  if (family === "tudn") return /\btudn\b/i.test(blob);
  if (family === "vix") return /\bvix\b/i.test(blob);
  if (family === "event") return SERVICE_RULES.some((rule) => rule.test.test(blob));
  return false;
}

function competitionTitle(title: string): boolean {
  return /\b(efl|championship|golazo|soccer|futbol|fútbol)\b/i.test(title);
}

/**
 * A broadcaster feed counts only on a channel named for that feed, inside a
 * tight kickoff window, with a title that names a club or the competition.
 * Movie networks and unrelated sports on the same brand do not count.
 */
export function matchCarrierFeed(
  game: { home: string; away: string; kickoff: string; broadcasters: string[] },
  listings: ChannelListing[],
): ChannelPick | null {
  const kickoff = parseKickoff(game.kickoff);
  if (!kickoff) return null;
  const kick = new Date(kickoff).getTime();
  const hits: { listing: ChannelListing; delta: number; clubs: number }[] = [];
  for (const listing of listings) {
    const family = feedFamily(listing.name);
    if (!family || !listing.title || !Number.isFinite(listing.number)) continue;
    if (!familyMatchesBroadcaster(family, game.broadcasters)) continue;
    if (isUnwanted(listing.title)) continue;
    const startIso = parseKickoff(listing.start);
    if (!startIso) continue;
    const deltaMin = (new Date(startIso).getTime() - kick) / 60000;
    if (deltaMin < -TIGHT_BEFORE_MIN || deltaMin > TIGHT_AFTER_MIN) continue;
    const home = teamInTitle(game.home, listing.title);
    const away = teamInTitle(game.away, listing.title);
    const clubs = Number(home) + Number(away);
    const named = family === "paramount" || family === "efl" || family === "usa-soccer" || family === "peacock" || family === "apple";
    if (clubs === 0 && !(named && competitionTitle(listing.title))) continue;
    if (clubs === 0 && (family === "cbssn" || family === "fox" || family === "tudn" || family === "vix" || family === "espnplus" || family === "event")) continue;
    hits.push({ listing, delta: Math.abs(deltaMin), clubs });
  }
  if (hits.length === 0) return null;
  hits.sort((a, b) => b.clubs - a.clubs || a.delta - b.delta || a.listing.number - b.listing.number);
  const best = hits[0].listing;
  const delta = Math.round(hits[0].delta);
  return {
    number: best.number,
    name: best.name,
    slug: best.slug,
    title: best.title,
    evidence: `Guide “${best.title}” on ${best.name} starts ${best.start}, ${delta} minutes from kickoff.`,
  };
}

export function recognizeServices(broadcasters: string[]): { id: string; label: string }[] {
  const found: { id: string; label: string }[] = [];
  for (const rule of SERVICE_RULES) {
    if (!rule.test.test(broadcasters.join(" "))) continue;
    if (rule.id === "espn" && found.some((row) => row.id === "espnplus")) continue;
    if (found.some((row) => row.id === rule.id)) continue;
    found.push({ id: rule.id, label: rule.label });
  }
  return found;
}

function channelConfirms(serviceId: string, channelName: string): boolean {
  const family = feedFamily(channelName);
  if (serviceId === "paramount") return family === "paramount" || family === "efl" || family === "usa-soccer";
  if (serviceId === "cbssn") return family === "cbssn";
  if (serviceId === "telemundo") return /telemundo/i.test(channelName);
  if (serviceId === "usa") return /usa network/i.test(channelName);
  if (serviceId === "nbc") return /\bnbc\b/i.test(channelName) && !/cnbc/i.test(channelName);
  if (serviceId === "espn") return /\bespn\b/i.test(channelName) && !/espn\s*\+/i.test(channelName);
  return family === serviceId;
}

/** Readable watch lines. A number appears only when that channel was verified. */
export function howToWatch(
  broadcasters: string[],
  channel: { number: number; name: string } | null,
  pinned: boolean,
): string[] {
  const lines = recognizeServices(broadcasters).map((service) => {
    if (channel && channelConfirms(service.id, channel.name)) {
      return `${service.label} (US broadcaster) · Heat Live ${channel.number} ${channel.name}`;
    }
    return `${service.label} (US broadcaster) · no Heat Live channel confirmed yet`;
  });
  if (lines.length === 0 && pinned && !channel) lines.push("No US broadcaster listed yet");
  return lines;
}

export function isListed(game: { channel: unknown; pinned: boolean; watch?: string[] | null }): boolean {
  return Boolean(game.channel) || game.pinned || (game.watch?.length ?? 0) > 0;
}

export function searchToken(home: string, away: string): string | null {
  const parts = [home, away].flatMap((name) => distinctiveParts(fold(name)));
  parts.sort((a, b) => b.length - a.length);
  return parts[0] || null;
}

/** Minutes after the current half hour where a 6-hour grid still covers the kickoff. */
export function guideAhead(now: Date, kickoff: string): number | null {
  const parsed = parseKickoff(kickoff);
  if (!parsed) return null;
  const half = Math.floor(now.getTime() / 1_800_000) * 1_800_000;
  let minutes = Math.round((new Date(parsed).getTime() - half) / 60_000) - 90;
  minutes = Math.round(minutes / 30) * 30;
  if (minutes < 0) minutes = 0;
  if (minutes > 5760) return null;
  return minutes;
}

export function selectHomeSoccer<T extends ScheduledMatch>(games: T[], now: Date):
  | { kind: "tonight"; date: string; games: T[] }
  | { kind: "none"; date: string; next: T | null } {
  const today = chicagoDateKey(now);
  const watchable = games.filter((game) => isListed(game) && game.state !== "post" && chicagoDateKeyFromIso(game.start));
  const tonight = watchable.filter((game) => chicagoDateKeyFromIso(game.start) === today).sort(compareKickoff);
  if (tonight.length > 0) return { kind: "tonight", date: today, games: tonight };
  const next = watchable
    .filter((game) => game.state === "in" || new Date(game.start).getTime() >= now.getTime())
    .sort(compareKickoff)[0] ?? null;
  return { kind: "none", date: today, next };
}

export function groupByDay<T extends ScheduledMatch>(games: T[]): { key: string; label: string; games: T[] }[] {
  const sorted = games
    .filter((game) => isListed(game) && game.state !== "post" && chicagoDateKeyFromIso(game.start))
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
  listed: number;
  live: number;
  verifiedLive: number;
  broadcasters: string[];
}): string | null {
  if (options.filter === "unknown") return "That league isn't in this guide.";
  if (options.listed > 0) return null;
  if (options.filter === "live") {
    if (options.live > 0) return "Matches are live, but none are on a Heat Live channel yet.";
    return "Nothing is live right now.";
  }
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
