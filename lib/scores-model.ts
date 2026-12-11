/** ESPN scoreboard shapes. Parsing only — the network fetch lives in lib/scores.ts. */

import { namesMatch, sportOf, type SportId } from "./team-match.ts";

export type ScoreState = "pre" | "in" | "post";

export type ScoreSide = {
  name: string;
  shortName: string;
  abbreviation: string;
  score?: string;
  logo?: string;
};

export type ScoreLeader = {
  name: string;
  logo?: string;
};

export type ScoreBout = {
  state: ScoreState;
  clock: string;
  red: string;
  blue: string;
  winner?: string;
  redLogo?: string;
  blueLogo?: string;
};

export type ScoreEvent = {
  id: string;
  sport: string;
  label: string;
  state: ScoreState;
  start: string;
  clock: string;
  home?: ScoreSide;
  away?: ScoreSide;
  session?: string;
  leaders?: ScoreLeader[];
  bouts?: ScoreBout[];
};

export type ScoreCrest = {
  name: string;
  shortName: string;
  abbreviation: string;
  logo: string;
};

export type ScorePayload = {
  ok: boolean;
  events: ScoreEvent[];
  crests?: ScoreCrest[];
};

type Logo = { href?: string; rel?: string[]; width?: number };

export function espnLogo(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length === 0) return undefined;
  const https = value.replace(/^http:\/\//, "https://");
  if (!https.startsWith("https://a.espncdn.com/")) return undefined;
  return https;
}

function bestLogo(team: Record<string, unknown>): string | undefined {
  const direct = espnLogo(team.logo);
  if (direct) return direct;
  const logos = Array.isArray(team.logos) ? (team.logos as Logo[]) : [];
  const usable = logos.filter((logo) => espnLogo(logo.href));
  if (usable.length === 0) return undefined;
  const preferred = usable.filter((logo) => logo.rel?.includes("full") || logo.rel?.includes("default"));
  const pool = preferred.length ? preferred : usable;
  pool.sort((a, b) => (b.width || 0) - (a.width || 0));
  return espnLogo(pool[0]?.href);
}

function readScore(value: unknown, state: ScoreState): string | undefined {
  if (state === "pre") return undefined;
  if (value === null || value === undefined || value === "") return undefined;
  return String(value);
}

function asState(value: unknown): ScoreState {
  return value === "in" || value === "post" ? value : "pre";
}

function ordinal(period: number): string {
  if (period === 1) return "1st";
  if (period === 2) return "2nd";
  if (period === 3) return "3rd";
  return `${period}th`;
}

function clockText(value: unknown): string {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value !== "string") return "";
  return value.trim();
}

function zeroClock(value: string): boolean {
  return value === "" || value === "0:00" || value === "0.0" || value === "0";
}

export function formatClock(sport: string, state: ScoreState, period: number, displayClock: string, detail: string): string {
  if (state === "post") {
    if (/final\s*\/\s*ot|overtime/i.test(detail)) return "Final/OT";
    return "Final";
  }
  if (state !== "in") return "";
  if (/halftime|half time/i.test(detail)) return "Halftime";
  if (/^end of /i.test(detail)) return detail.replace(/\s+period$/i, "");
  const set = detail.match(/\d+(?:st|nd|rd|th)\s+set/i);
  if (set) return set[0].replace(/set/i, "Set");
  if (sport === "soccer") {
    const tick = detail.match(/\d+(?:\+\d+)?'/);
    if (tick) return tick[0];
    if (/^HT$/i.test(detail)) return "Halftime";
    if (displayClock && !zeroClock(displayClock)) return displayClock.includes("'") ? displayClock : `${displayClock}'`;
    return "";
  }
  if (sport === "nba" || sport === "ncaam" || sport === "ncaaw") {
    if (period >= 5) return !zeroClock(displayClock) ? `OT ${displayClock}` : "OT";
    if (period > 0 && !zeroClock(displayClock)) return `Q${period} ${displayClock}`;
    return "";
  }
  if (sport === "f1") {
    const lap = detail.match(/lap\s+(\d+)\s+of\s+(\d+)/i);
    if (lap) return `Lap ${lap[1]}/${lap[2]}`;
    if (period > 0) return `Lap ${period}`;
    return "";
  }
  const hockey = sport === "nhl";
  const overtime = period > (hockey ? 3 : 4) || /\bot\b|overtime/i.test(detail);
  if (overtime) return !zeroClock(displayClock) ? `OT · ${displayClock}` : "OT";
  if (period > 0 && !zeroClock(displayClock)) return `${ordinal(period)} · ${displayClock}`;
  return "";
}

function sideOf(row: Record<string, unknown>, state: ScoreState): ScoreSide | null {
  const team = (row.team as Record<string, unknown>) || (row.athlete as Record<string, unknown>) || {};
  const name = String(team.displayName || team.name || "");
  if (!name) return null;
  const score = readScore(row.score, state);
  return {
    name,
    shortName: String(team.shortDisplayName || team.shortName || name),
    abbreviation: String(team.abbreviation || ""),
    score,
    logo: bestLogo(team),
  };
}

function parseTeamEvent(sport: string, event: Record<string, unknown>): ScoreEvent | null {
  const competitions = (event.competitions as Record<string, unknown>[]) || [];
  const competition = competitions[0];
  if (!competition) return null;
  const status = (competition.status as { period?: number; displayClock?: unknown; type?: { state?: string; shortDetail?: string; detail?: string } }) || {};
  const state = asState(status.type?.state);
  const competitors = (competition.competitors as Record<string, unknown>[]) || [];
  const homeRow = competitors.find((row) => row.homeAway === "home") || competitors[1];
  const awayRow = competitors.find((row) => row.homeAway === "away") || competitors[0];
  if (!homeRow || !awayRow) return null;
  const home = sideOf(homeRow, state);
  const away = sideOf(awayRow, state);
  if (!home || !away) return null;
  const detail = status.type?.shortDetail || status.type?.detail || "";
  const period = Number(status.period || 0);
  const displayClock = clockText(status.displayClock);
  return {
    id: String(event.id || `${sport}-${event.date || home.name}`),
    sport,
    label: String(event.name || `${away.name} at ${home.name}`),
    state,
    start: typeof event.date === "string" ? event.date : "",
    clock: formatClock(sport, state, period, displayClock, detail),
    home,
    away,
  };
}

const SESSION_LABEL: Record<string, string> = {
  FP1: "Practice 1",
  FP2: "Practice 2",
  FP3: "Practice 3",
  Qual: "Qualifying",
  Race: "Race",
};

function parseF1(event: Record<string, unknown>): ScoreEvent | null {
  const competitions = (event.competitions as Record<string, unknown>[]) || [];
  if (competitions.length === 0) return null;
  const live = competitions.find((row) => asState(((row.status as { type?: { state?: string } }) || {}).type?.state) === "in");
  const race = competitions.find((row) => ((row.type as { abbreviation?: string }) || {}).abbreviation === "Race");
  const competition = live || race || competitions[competitions.length - 1];
  const status = (competition.status as { period?: number; displayClock?: unknown; type?: { state?: string; shortDetail?: string; detail?: string } }) || {};
  const state = asState(status.type?.state);
  const abbrev = ((competition.type as { abbreviation?: string }) || {}).abbreviation || "";
  const detail = status.type?.detail || status.type?.shortDetail || "";
  const period = Number(status.period || 0);
  const leaders: ScoreLeader[] = [];
  for (const row of ((competition.competitors as Record<string, unknown>[]) || []).slice().sort((a, b) => Number(a.order || 0) - Number(b.order || 0)).slice(0, 3)) {
    const athlete = (row.athlete as Record<string, unknown>) || {};
    const name = String(athlete.displayName || "");
    if (!name) continue;
    const logo = bestLogo(athlete);
    leaders.push(logo ? { name, logo } : { name });
  }
  return {
    id: String(event.id || "f1"),
    sport: "f1",
    label: String(event.shortName || event.name || "Formula 1"),
    state,
    start: typeof competition.date === "string" ? competition.date : typeof event.date === "string" ? event.date : "",
    clock: state === "post" ? "Final" : formatClock("f1", state, period, clockText(status.displayClock), detail),
    session: SESSION_LABEL[abbrev] || abbrev || undefined,
    leaders,
  };
}

function fighterLogo(id: unknown): string | undefined {
  const text = typeof id === "number" || typeof id === "string" ? String(id) : "";
  if (!/^\d+$/.test(text)) return undefined;
  return `https://a.espncdn.com/i/headshots/mma/players/full/${text}.png`;
}

function parseUfc(event: Record<string, unknown>): ScoreEvent | null {
  const competitions = (event.competitions as Record<string, unknown>[]) || [];
  const bouts: ScoreBout[] = [];
  for (const competition of competitions) {
    const status = (competition.status as { period?: number; displayClock?: unknown; type?: { state?: string; shortDetail?: string; detail?: string } }) || {};
    const state = asState(status.type?.state);
    const fighters = (competition.competitors as Record<string, unknown>[]) || [];
    if (fighters.length < 2) continue;
    const names = fighters.map((row) => {
      const athlete = (row.athlete as Record<string, unknown>) || {};
      return {
        name: String(athlete.displayName || ""),
        logo: fighterLogo(row.id),
        winner: row.winner === true,
      };
    });
    if (!names[0]?.name || !names[1]?.name) continue;
    const detail = status.type?.shortDetail || status.type?.detail || "";
    const winner = names.find((fighter) => fighter.winner)?.name;
    bouts.push({
      state,
      clock: state === "in" ? detail || "Live" : state === "post" ? "Final" : "",
      red: names[0].name,
      blue: names[1].name,
      winner,
      redLogo: names[0].logo,
      blueLogo: names[1].logo,
    });
  }
  if (bouts.length === 0) return null;
  const current = bouts.find((bout) => bout.state === "in");
  const state: ScoreState = current ? "in" : bouts.every((bout) => bout.state === "post") ? "post" : "pre";
  return {
    id: String(event.id || "ufc"),
    sport: "ufc",
    label: String(event.name || "UFC"),
    state,
    start: typeof event.date === "string" ? event.date : "",
    clock: current?.clock || (state === "post" ? "Final" : ""),
    bouts,
  };
}

export function parseCrests(payload: unknown): ScoreCrest[] {
  if (!payload || typeof payload !== "object") return [];
  const sports = (payload as { sports?: { leagues?: { teams?: { team?: Record<string, unknown> }[] }[] }[] }).sports || [];
  const crests: ScoreCrest[] = [];
  for (const sport of sports) {
    for (const league of sport.leagues || []) {
      for (const row of league.teams || []) {
        const team = row.team || {};
        const name = String(team.displayName || team.name || "");
        const logo = bestLogo(team);
        if (!name || !logo) continue;
        crests.push({
          name,
          shortName: String(team.shortDisplayName || team.shortName || name),
          abbreviation: String(team.abbreviation || ""),
          logo,
        });
      }
    }
  }
  return crests;
}

export function crestFor(name: string, crests: ScoreCrest[] | undefined): string | undefined {
  if (!name || !crests) return undefined;
  return crests.find((crest) => namesMatch(name, crest.name) || namesMatch(name, crest.shortName))?.logo;
}

export function parseBoard(sport: string, payload: unknown): ScoreEvent[] {
  if (!payload || typeof payload !== "object") return [];
  const events = ((payload as { events?: unknown }).events as Record<string, unknown>[]) || [];
  const parsed: ScoreEvent[] = [];
  for (const event of events) {
    if (!event || typeof event !== "object") continue;
    const row = sport === "f1" ? parseF1(event) : sport === "ufc" ? parseUfc(event) : parseTeamEvent(sport, event);
    if (row) parsed.push(row);
  }
  return parsed;
}

function pairMatches(teams: [string, string], event: ScoreEvent): boolean {
  if (!event.home || !event.away) return false;
  const sides = [event.home, event.away];
  const hit = (name: string) => sides.some((side) => namesMatch(name, side.name) || namesMatch(name, side.shortName) || (side.abbreviation.length >= 3 && namesMatch(name, side.abbreviation)));
  return hit(teams[0]) && hit(teams[1]);
}

function sportsCompatible(wanted: SportId, eventSport: string): boolean {
  if (wanted === "other") return eventSport !== "f1" && eventSport !== "ufc";
  if (wanted === "soccer") return eventSport === "soccer";
  if (wanted === "nba") return eventSport === "nba";
  if (wanted === "nhl") return eventSport === "nhl";
  if (wanted === "nfl") return eventSport === "nfl";
  if (wanted === "f1") return eventSport === "f1";
  if (wanted === "ufc") return eventSport === "ufc";
  return false;
}

function titleTokens(value: string): string[] {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 4);
}

export function matchEvent(events: ScoreEvent[], query: { teams?: [string, string] | null; title: string; league?: string | null }): ScoreEvent | null {
  const sport = sportOf(query.league || null, query.title);
  if (query.teams) {
    const hits = events.filter((event) => sportsCompatible(sport, event.sport) && pairMatches(query.teams as [string, string], event));
    return hits.find((event) => event.state === "in") || hits.find((event) => event.state !== "pre") || hits[0] || null;
  }
  if (sport === "f1") {
    const tokens = titleTokens(query.title);
    return events.find((event) => event.sport === "f1" && titleTokens(`${event.label} ${event.session || ""}`).some((token) => tokens.includes(token))) || events.find((event) => event.sport === "f1" && event.state === "in") || null;
  }
  if (sport === "ufc") {
    const folded = query.title.toLowerCase();
    const named = events.find((event) => event.sport === "ufc" && (event.bouts || []).some((bout) => folded.includes(bout.red.toLowerCase()) || folded.includes(bout.blue.toLowerCase())));
    if (named) return named;
    if (/\bufc\b/i.test(query.title)) return events.find((event) => event.sport === "ufc") || null;
  }
  return null;
}

export function scoreSignature(event: ScoreEvent): string {
  return [event.state, event.clock, event.away?.score ?? "", event.home?.score ?? "", (event.leaders || []).map((leader) => leader.name).join(",")].join("|");
}

export function speakScore(event: ScoreEvent): string {
  if (event.away?.score != null && event.home?.score != null) {
    const clock = event.clock ? `, ${event.clock}` : "";
    return `${event.away.name} ${event.away.score}, ${event.home.name} ${event.home.score}${clock}`;
  }
  if (event.state === "in" && event.bouts) {
    const bout = event.bouts.find((row) => row.state === "in");
    if (bout) return `${bout.red} versus ${bout.blue}, ${bout.clock || "live"}`;
  }
  if (event.leaders && event.leaders.length > 0 && event.clock) {
    return `${event.label}, ${event.clock}, led by ${event.leaders[0].name}`;
  }
  return "";
}

/** One polite announcement for every score that changed in this refresh. */
export function scoreAnnouncement(previous: ScoreEvent[], next: ScoreEvent[]): string {
  const prior = new Map(previous.map((event) => [event.id, scoreSignature(event)]));
  const lines: string[] = [];
  for (const event of next) {
    const before = prior.get(event.id);
    if (!before || before === scoreSignature(event)) continue;
    const line = speakScore(event);
    if (line) lines.push(line);
  }
  if (lines.length === 0) return "";
  if (lines.length === 1) return lines[0];
  return `${lines[0]}. ${lines.length - 1} more score ${lines.length === 2 ? "change" : "changes"}.`;
}
