import type { LiveItem, LiveRow } from "@/lib/vsee";
import { chicagoDateKey, chicagoDateKeyFromIso } from "./soccer-match.ts";
import { matchEvent, type ScoreEvent } from "./scores-model.ts";
import { channelLogo, chooseBroadcast, namesMatch, sportOf, sportRank, type SportId } from "./team-match.ts";

export type LiveKind = "game" | "movie" | "news";

export type LivePick = {
  id: string;
  kind: LiveKind;
  title: string;
  league: string | null;
  teams: [string, string] | null;
  versus: "at" | "vs" | null;
  channel: { number: number; name: string; slug: string; logo?: string };
  start: string;
  end: string;
  phase: "now" | "next";
  nextTitle: string | null;
  catalog: { type: string; slug: string } | null;
  score: number;
  alsoOn: { number: number; name: string; slug: string; logo?: string }[];
};

export type LiveGuide = {
  now: string;
  heroes: LivePick[];
  games: LivePick[];
  movies: LivePick[];
  news: LivePick[];
};

const FILLER = /^(on now|to be announced|tba|programming|local programming|no listing|paid programming|infomercial|classic|classics)$/i;
const FILLER_PART = /paid programming|infomercial|shop at home|gem shopping/i;
const CLASSIC_CHANNEL = /\bclassics?\b|turner classic|\btcm\b/i;
const NOT_LIVE = /highlights?|rewind|replay|\bclassics\b|retro|\bgold\b|post[\s-]?game|pre[\s-]?game|ceremony|reunion|local programming|alt-cast|unobstructed/i;
const ENTERTAINMENT = /shark tank|\bcops\b|carol burnett|pawn stars|family guy|the office|seinfeld|friends\b/i;
const NEWS_NETWORK = /abc news|bbc|cnn|fox news|msnbc|bloomberg|pbs|cbs news|nbc news|sky news|al jazeera|c-span|cspn|newsnation|scripps news/i;
const LOCAL_NEWS = /news 12|spectrum news|necn|your news|fox weather|weather channel/i;

export function foldTitle(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function progressPercent(start: string, end: string, now: string) {
  const began = Date.parse(start);
  const ends = Date.parse(end);
  const at = Date.parse(now);
  if (!Number.isFinite(began) || !Number.isFinite(ends) || !Number.isFinite(at) || ends <= began) return null;
  if (at < began || at >= ends) return null;
  return Math.round(((at - began) / (ends - began)) * 100);
}

export function formatWindow(start: string, end: string) {
  const began = new Date(start);
  const ends = new Date(end);
  if (Number.isNaN(began.getTime()) || Number.isNaN(ends.getTime())) return "";
  const time = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago",
    hour: "numeric",
    minute: "2-digit",
  });
  const day = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago",
    month: "short",
    day: "numeric",
  });
  const sameDay = day.format(began) === day.format(ends);
  const startText = time.format(began).replace(":00", "");
  const endText = time.format(ends).replace(":00", "");
  return sameDay ? `${startText}–${endText} CT` : `${day.format(began)} ${startText}–${day.format(ends)} ${endText} CT`;
}

export function formatStart(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const time = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
  return `${time} CT`;
}

export function minutesLeft(start: string, end: string, now: string) {
  const began = Date.parse(start);
  const ends = Date.parse(end);
  const at = Date.parse(now);
  if (!Number.isFinite(began) || !Number.isFinite(ends) || !Number.isFinite(at)) return null;
  if (at < began || at >= ends || ends <= began) return null;
  return Math.max(1, Math.ceil((ends - at) / 60_000));
}

export function onTonight(start: string, nowIso: string) {
  if (!nowIso) return false;
  const key = chicagoDateKeyFromIso(start);
  const today = Number.isNaN(Date.parse(nowIso)) ? "" : chicagoDateKey(new Date(nowIso));
  return Boolean(key && today && key === today);
}

function isFiller(title: string, channelName: string) {
  const clean = title.trim();
  if (!clean) return true;
  if (FILLER.test(clean) || FILLER_PART.test(clean)) return true;
  if (CLASSIC_CHANNEL.test(channelName) || /\bclassics\b/i.test(clean)) return true;
  return false;
}

function splitVersus(text: string) {
  const match = text.match(/^(.*)\s+(at|vs\.?|v|@)\s+(.+)$/i);
  if (!match) return null;
  const left = match[1].trim();
  const right = match[3].trim();
  if (left.length < 2 || right.length < 2 || left.length > 80 || right.length > 48) return null;
  return { left, right, versus: /^at$/i.test(match[2]) ? "at" as const : "vs" as const };
}

const SEPARATOR = /\s+-\s+|\s*:\s+/;

function peelTeam(left: string) {
  const first = left.match(new RegExp(`^(.+?)(?:${SEPARATOR.source})(.+)$`));
  if (!first) {
    const league = left.match(/^(NBA|NHL|NFL|MLB|MLS|WNBA|NCAA|UFC|F1|PGA)\b\s+(.+)$/i);
    if (league) return { league: league[1].toUpperCase(), team: league[2].trim() };
    return { league: null as string | null, team: left };
  }
  let team = first[2].trim();
  const separators = [...team.matchAll(new RegExp(SEPARATOR.source, "g"))];
  if (separators.length > 0) {
    const last = separators[separators.length - 1];
    team = team.slice((last.index ?? 0) + last[0].length).trim();
  }
  return { league: first[1].trim(), team };
}

export function parseGame(title: string) {
  const clean = title.replace(/^live\s+/i, "").trim();
  const split = splitVersus(clean);
  if (!split) return null;
  const peeled = peelTeam(split.left);
  if (peeled.team.length < 2 || peeled.team.length > 48) return null;
  return { league: peeled.league, teams: [peeled.team, split.right] as [string, string], versus: split.versus };
}

function movieName(title: string, catalog: LivePick["catalog"]) {
  const prefixed = title.match(/^movie\s*-\s*(.+)$/i);
  if (prefixed) return prefixed[1].trim();
  if (catalog?.type === "movie") return title.replace(/\s*\(\d{4}\)\s*$/, "").trim();
  return null;
}

function catalogOf(item: LiveItem): LivePick["catalog"] {
  const type = item.catalog_title?.type;
  const slug = item.catalog_title?.slug;
  if (!type || !slug) return null;
  return { type, slug };
}

function notableNews(channelName: string, category: string, title: string, catalog: LivePick["catalog"]) {
  if (LOCAL_NEWS.test(channelName)) return false;
  if (ENTERTAINMENT.test(title)) return false;
  if (catalog?.type === "movie") return false;
  const national = NEWS_NETWORK.test(channelName) || (category.toLowerCase() === "news" && /news/i.test(channelName));
  const briefing = /squawk|market|briefing|news|report/i.test(title);
  if (!national && !(category.toLowerCase() === "news" && briefing)) return false;
  if (/ - /.test(title) && !/news|report|briefing|election|debate/i.test(title)) return false;
  if (foldTitle(title) === foldTitle(channelName)) return false;
  return title.trim().split(/\s+/).length >= 2;
}

function isEvent(title: string) {
  return /championship|grand prix|\bf1\b|olympics|election|debate|inauguration|\bawards?\b|state of the union|world cup|super bowl/i.test(title);
}

function gameScore(title: string, channelName: string) {
  let score = 12;
  if (/nba|nfl|nhl|mlb|wnba|mls|premier league|champions league|ufc|formula 1|\bf1\b/i.test(title)) score += 40;
  if (/championship|tournament|playoff|world series|stanley cup|super bowl|world cup/i.test(title)) score += 28;
  if (/college|ncaa/i.test(title)) score += 16;
  if (/^live\b/i.test(title)) score += 10;
  if (/plus|alt|overflow|\b2\b/i.test(channelName)) score -= 6;
  return score;
}

function channelOf(row: LiveRow): LivePick["channel"] {
  const logo = channelLogo(row.channel);
  return {
    number: row.channel.number,
    name: row.channel.name,
    slug: row.channel.slug,
    ...(logo ? { logo } : {}),
  };
}

function consider(row: LiveRow, item: LiveItem | null | undefined, phase: "now" | "next", current: LiveItem | null): LivePick | null {
  const title = item?.title?.trim() || "";
  const start = item?.start || "";
  const end = item?.end || "";
  if (!title || !start || !end) return null;
  if (isFiller(title, row.channel.name)) return null;
  const catalog = catalogOf(item || {});
  const skipped = NOT_LIVE.test(title);
  const game = skipped ? null : parseGame(title);
  if (game) {
    return {
      id: `${row.channel.slug}-${start}`,
      kind: "game",
      title,
      league: game.league,
      teams: game.teams,
      versus: game.versus,
      channel: channelOf(row),
      start,
      end,
      phase,
      nextTitle: null,
      catalog,
      score: gameScore(title, row.channel.name) + (phase === "now" ? 8 : 0),
      alsoOn: [],
    };
  }
  if (phase === "next") {
    const currentTitle = current?.title || "";
    const currentMovie = movieName(currentTitle, catalogOf(current || {}));
    if (currentMovie) return null;
  }
  const movie = movieName(title, catalog);
  if (movie && !skipped) {
    return {
      id: `${row.channel.slug}-${start}`,
      kind: "movie",
      title: movie,
      league: null,
      teams: null,
      versus: null,
      channel: channelOf(row),
      start,
      end,
      phase,
      nextTitle: null,
      catalog,
      score: 20 + (catalog?.type === "movie" ? 8 : 0) + (phase === "now" ? 4 : 0),
      alsoOn: [],
    };
  }
  if (phase === "next") return null;
  const category = row.channel.category || "";
  if (notableNews(row.channel.name, category, title, catalog) || (isEvent(title) && !skipped)) {
    return {
      id: `${row.channel.slug}-${start}`,
      kind: "news",
      title,
      league: isEvent(title) ? "Event" : "News",
      teams: null,
      versus: null,
      channel: channelOf(row),
      start,
      end,
      phase,
      nextTitle: null,
      catalog,
      score: 14,
      alsoOn: [],
    };
  }
  return null;
}

function shortNext(item: LiveItem | null | undefined) {
  const title = item?.title?.trim() || "";
  if (!title || FILLER.test(title) || FILLER_PART.test(title)) return null;
  const game = NOT_LIVE.test(title) ? null : parseGame(title);
  if (game) return `${game.teams[0]} ${game.versus} ${game.teams[1]}`;
  const movie = title.match(/^movie\s*-\s*(.+)$/i);
  if (movie) return movie[1].trim();
  return title;
}

function prefer(current: LivePick, incoming: LivePick) {
  if (current.phase !== incoming.phase) return current.phase === "now" ? current : incoming;
  if (current.score !== incoming.score) return current.score >= incoming.score ? current : incoming;
  return current.channel.number <= incoming.channel.number ? current : incoming;
}

function samePick(a: LivePick, b: LivePick) {
  if (a.kind !== b.kind) return false;
  if (a.teams && b.teams) {
    if (sportOf(a.league, a.title) !== sportOf(b.league, b.title)) return false;
    const direct = namesMatch(a.teams[0], b.teams[0]) && namesMatch(a.teams[1], b.teams[1]);
    const flipped = namesMatch(a.teams[0], b.teams[1]) && namesMatch(a.teams[1], b.teams[0]);
    return direct || flipped;
  }
  if (a.teams || b.teams) return false;
  return foldTitle(a.title) === foldTitle(b.title);
}

function collapse(group: LivePick[]): LivePick {
  let best = group[0];
  for (const pick of group.slice(1)) best = prefer(best, pick);
  const chosen = chooseBroadcast(group.map((pick) => pick.channel));
  if (!chosen) return { ...best, alsoOn: [] };
  return { ...best, channel: chosen.primary, alsoOn: chosen.alsoOn };
}

function dedupe(picks: LivePick[]) {
  const groups: LivePick[][] = [];
  for (const pick of picks) {
    const group = groups.find((rows) => samePick(rows[0], pick));
    if (group) group.push(pick);
    else groups.push([pick]);
  }
  return groups.map(collapse);
}

function byRank(a: LivePick, b: LivePick) {
  const sport = sportRank(a.league, a.title) - sportRank(b.league, b.title);
  if (sport !== 0) return sport;
  if (a.phase !== b.phase) return a.phase === "now" ? -1 : 1;
  return b.score - a.score || a.channel.number - b.channel.number;
}

export function curateLive(rows: LiveRow[], nowIso: string): LiveGuide {
  const picks: LivePick[] = [];
  const seenChannels = new Set<string>();
  for (const row of rows) {
    if (seenChannels.has(row.channel.slug)) continue;
    seenChannels.add(row.channel.slug);
    const current = consider(row, row.on_now, "now", null);
    const upcoming = consider(row, row.next, "next", row.on_now || null);
    if (current) {
      current.nextTitle = shortNext(row.next);
      picks.push(current);
    }
    if (upcoming && (!current || current.kind !== upcoming.kind || foldTitle(current.title) !== foldTitle(upcoming.title))) {
      picks.push(upcoming);
    }
  }
  const games = dedupe(picks.filter((pick) => pick.kind === "game")).sort(byRank);
  const movies = dedupe(picks.filter((pick) => pick.kind === "movie")).sort(byRank);
  const news = dedupe(picks.filter((pick) => pick.kind === "news")).sort(byRank);
  const nowGames = games.filter((pick) => pick.phase === "now");
  const laterGames = games.filter((pick) => pick.phase === "next");
  const heroes: LivePick[] = [];
  for (const pick of nowGames) {
    if (heroes.length >= 2) break;
    heroes.push(pick);
  }
  if (heroes.length < 2) {
    for (const pick of laterGames) {
      if (heroes.length >= 2) break;
      heroes.push(pick);
    }
  }
  if (heroes.length < 2) {
    for (const pick of movies.filter((item) => item.phase === "now")) {
      if (heroes.length >= 2) break;
      heroes.push(pick);
    }
  }
  const heroIds = new Set(heroes.map((pick) => pick.id));
  return {
    now: nowIso,
    heroes,
    games: [...nowGames.filter((pick) => !heroIds.has(pick.id)), ...laterGames.filter((pick) => !heroIds.has(pick.id))].slice(0, 9),
    movies: movies.filter((pick) => !heroIds.has(pick.id)).slice(0, 8),
    news: news.slice(0, 6),
  };
}

export function homeHighlights(guide: LiveGuide) {
  const pool = [
    ...guide.heroes,
    guide.movies.find((pick) => pick.phase === "now"),
    guide.news.find((pick) => pick.phase === "now"),
    ...guide.games,
    ...guide.movies,
    ...guide.news,
  ];
  const seen = new Set<string>();
  const picks: LivePick[] = [];
  for (const pick of pool) {
    if (!pick || seen.has(pick.id)) continue;
    seen.add(pick.id);
    picks.push(pick);
    if (picks.length === 4) break;
  }
  return picks;
}

export function guideHasPicks(guide: LiveGuide) {
  return guide.heroes.length + guide.games.length + guide.movies.length + guide.news.length > 0;
}

const TONIGHT_SPORTS: { id: SportId; title: string }[] = [
  { id: "nhl", title: "Tonight’s hockey" },
  { id: "nba", title: "Tonight’s basketball" },
  { id: "nfl", title: "Tonight’s football" },
  { id: "f1", title: "Tonight’s F1" },
  { id: "ufc", title: "Tonight’s UFC" },
];

export function sportSections(guide: LiveGuide) {
  const pool = [...guide.heroes, ...guide.games, ...guide.news];
  return TONIGHT_SPORTS.map((section) => ({
    ...section,
    picks: pool.filter((pick) => sportOf(pick.league, pick.title) === section.id && (pick.phase === "now" || onTonight(pick.start, guide.now))),
  })).filter((section) => section.picks.length > 0);
}

export function soccerOnNow(guide: LiveGuide) {
  return [...guide.heroes, ...guide.games].filter((pick) => sportOf(pick.league, pick.title) === "soccer" && (pick.phase === "now" || onTonight(pick.start, guide.now)));
}

export type ListingRole = "live" | "final" | "upcoming" | "replay" | "classic" | "airing" | "pending";

const CLASSIC_LISTING = /\bclassics?\b|throwback|\bretro\b|vintage|greatest games/i;
const SPORTS_BROADCAST = /world cup|grand prix|\bf1\b|formula 1|olympics|super bowl|stanley cup|world series|\bufc\b|\bmma\b/i;

type ListingPick = {
  kind: LiveKind;
  title: string;
  league: string | null;
  teams: [string, string] | null;
  phase: "now" | "next";
  channel: { name: string };
};

/** Live treatment only when ESPN has this game in progress. A sports listing with no live event is a replay or a classic. */
export function listingRole(pick: ListingPick, events: ScoreEvent[] | null): ListingRole {
  const sports = pick.kind === "game" || (pick.kind === "news" && SPORTS_BROADCAST.test(`${pick.title} ${pick.league || ""}`));
  if (!sports) return "airing";
  if (!events) return "pending";
  const matched = matchEvent(events, { teams: pick.teams, title: pick.title, league: pick.league });
  if (matched?.state === "in") return "live";
  if (matched?.state === "post") return "final";
  if (matched?.state === "pre") return "upcoming";
  if (pick.phase !== "now") return "upcoming";
  if (CLASSIC_LISTING.test(`${pick.title} ${pick.league || ""} ${pick.channel.name}`)) return "classic";
  return "replay";
}

const ROLE_RANK: Record<ListingRole, number> = {
  live: 0,
  final: 1,
  upcoming: 2,
  airing: 3,
  pending: 4,
  replay: 5,
  classic: 6,
};

export function orderByCoverage<T extends ListingPick>(picks: T[], events: ScoreEvent[] | null): T[] {
  return picks
    .map((pick, index) => ({ pick, index, rank: ROLE_RANK[listingRole(pick, events)] }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map((row) => row.pick);
}
