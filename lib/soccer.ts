import { cacheLife } from "next/cache";
import type { Artwork, RemoteAction } from "./data/types";
import { vseeSlow, type LiveItem, type LiveRow } from "./vsee";

export type SoccerSide = {
  name: string;
  abbreviation?: string;
  crest: Artwork | null;
  score?: string;
  home: boolean;
};

export type SoccerGame = {
  id: string;
  leagueId: string;
  league: string;
  start: string;
  state: "pre" | "in" | "post";
  detail: string;
  home: SoccerSide;
  away: SoccerSide;
  broadcasters: string[];
  leagueArt: Artwork | null;
  pinned: boolean;
  channel: { number: number; name: string; slug: string } | null;
  note: string;
  action: RemoteAction | null;
};

const WEEK = [
  { id: "eng.1", name: "Premier League" },
  { id: "eng.2", name: "Championship" },
  { id: "uefa.champions", name: "Champions League" },
  { id: "uefa.europa", name: "Europa League" },
];

const MATCHDAY = [
  { id: "eng.fa", name: "FA Cup" },
  { id: "eng.league_cup", name: "Carabao Cup" },
  { id: "esp.1", name: "La Liga" },
  { id: "ita.1", name: "Serie A" },
  { id: "ger.1", name: "Bundesliga" },
  { id: "fra.1", name: "Ligue 1" },
  { id: "usa.1", name: "MLS" },
];

const GUIDE = [
  "sky-sports-football",
  "sky-sports-main-events",
  "sky-sports-premier-league-fhd",
  "sky-sports-mix",
  "tnt-bt-sports-1",
  "tnt-bt-sports-2",
  "tnt-bt-sports-3",
  "tnt-bt-sports-4",
  "tnt-sport-uhd-4k",
  "espn",
  "espn2",
  "fox-sports-1",
  "fox-soccer-plus",
  "cbs-sports-network",
  "bein-sports",
  "tudn",
  "usa-network-east",
];

const BROADCASTER: { test: RegExp; slug: string }[] = [
  { test: /espn\s*2/i, slug: "espn2" },
  { test: /espn\+/i, slug: "" },
  { test: /\bespn\b/i, slug: "espn" },
  { test: /fs1|fox sports 1/i, slug: "fox-sports-1" },
  { test: /fox soccer/i, slug: "fox-soccer-plus" },
  { test: /cbs sports|cbssn/i, slug: "cbs-sports-network" },
  { test: /bein/i, slug: "bein-sports" },
  { test: /tudn/i, slug: "tudn" },
  { test: /usa network/i, slug: "usa-network-east" },
  { test: /sky sports premier/i, slug: "sky-sports-premier-league-fhd" },
  { test: /sky sports football|sky sports main/i, slug: "sky-sports-football" },
  { test: /tnt|bt sport/i, slug: "tnt-bt-sports-1" },
];

async function espn(path: string) {
  "use cache";
  cacheLife("hours");
  const res = await fetch("https://site.api.espn.com/apis/site/v2/sports/soccer/" + path, {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`${res.status} ${path}`);
  return res.json();
}

function chicagoStamp(offsetDays: number) {
  const when = new Date(Date.now() + offsetDays * 86400000);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Chicago",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(when);
  return parts.replaceAll("-", "");
}

function tokens(name: string) {
  return name
    .toLowerCase()
    .replace(/&/g, " and ")
    .split(/[^a-z0-9]+/)
    .filter((part) => part.length > 3 && !["city", "club", "football", "real", "united"].includes(part) || part === "united");
}

function listingHits(title: string, home: string, away: string) {
  const text = title.toLowerCase();
  const hit = (name: string) => {
    const parts = tokens(name);
    if (parts.length === 0) return text.includes(name.toLowerCase());
    return parts.every((part) => text.includes(part));
  };
  return hit(home) && hit(away);
}

function within(start: string | undefined, kickoff: string) {
  if (!start) return true;
  const a = new Date(start).getTime();
  const b = new Date(kickoff).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return true;
  return Math.abs(a - b) <= 4 * 60 * 60 * 1000;
}

type GuideChannel = {
  number: number;
  name: string;
  slug: string;
  items: LiveItem[];
};

async function loadGuide(): Promise<GuideChannel[]> {
  const out: GuideChannel[] = [];
  for (const slug of GUIDE) {
    try {
      const payload = await vseeSlow<{
        channel?: { number: number; name: string; slug: string };
        on_now?: LiveItem | null;
        next?: LiveItem | null;
        schedule?: LiveItem[];
      }>(`live/channels/${slug}?hours=72`);
      const channel = payload.channel;
      if (!channel?.number) continue;
      const items = [
        ...(payload.on_now ? [payload.on_now] : []),
        ...(payload.next ? [payload.next] : []),
        ...(payload.schedule || []),
      ];
      out.push({ number: channel.number, name: channel.name, slug: channel.slug || slug, items });
    } catch {
      // A missing guide channel should not blank the football page.
    }
  }
  return out;
}

function largestLogo(logos: { href?: string; width?: number; height?: number; rel?: string[] }[] | undefined, role: Artwork["role"], field: string): Artwork | null {
  const usable = (logos || []).filter((logo) => logo.href);
  if (usable.length === 0) return null;
  const preferred = usable.filter((logo) => logo.rel?.includes("full") || logo.rel?.includes("default"));
  const pool = preferred.length ? preferred : usable;
  pool.sort((a, b) => (b.width || 0) - (a.width || 0) || (b.height || 0) - (a.height || 0));
  const best = pool[0];
  return {
    role,
    url: best.href || "",
    width: best.width,
    height: best.height,
    source: "espn",
    sourceField: field,
  };
}

function crestOf(team: Record<string, unknown>): Artwork | null {
  const fromList = largestLogo(team.logos as { href?: string; width?: number; height?: number; rel?: string[] }[] | undefined, "crest", "team.logos");
  if (fromList) return fromList;
  const logo = team.logo;
  if (typeof logo === "string" && logo.startsWith("https://")) {
    return { role: "crest", url: logo, source: "espn", sourceField: "team.logo" };
  }
  return null;
}

function parseEvent(leagueId: string, league: string, event: Record<string, unknown>, leagueArt: Artwork | null): SoccerGame | null {
  const comps = (event.competitions as Record<string, unknown>[] | undefined) || [];
  const comp = comps[0];
  if (!comp) return null;
  const status = (comp.status as { type?: { state?: string; shortDetail?: string } })?.type;
  const competitors = (comp.competitors as Record<string, unknown>[]) || [];
  const side = (row: Record<string, unknown>, home: boolean): SoccerSide => {
    const team = (row.team as Record<string, unknown>) || {};
    const name = String(team.displayName || team.name || "TBD");
    return {
      name,
      abbreviation: typeof team.abbreviation === "string" ? team.abbreviation : undefined,
      crest: crestOf(team),
      score: row.score ? String(row.score) : undefined,
      home,
    };
  };
  const homeRow = competitors.find((row) => row.homeAway === "home") || competitors[1];
  const awayRow = competitors.find((row) => row.homeAway === "away") || competitors[0];
  if (!homeRow || !awayRow) return null;
  const broadcasts = [
    ...((comp.broadcasts as { names?: string[] }[]) || []).flatMap((row) => row.names || []),
    ...((comp.geoBroadcasts as { media?: { shortName?: string } }[]) || []).map((row) => row.media?.shortName || ""),
  ].filter(Boolean);
  const home = side(homeRow, true);
  const away = side(awayRow, false);
  const pinned = /southampton/i.test(home.name) || /southampton/i.test(away.name);
  return {
    id: String(event.id || `${leagueId}-${event.date}`),
    leagueId,
    league,
    start: String(event.date || ""),
    state: (status?.state as SoccerGame["state"]) || "pre",
    detail: status?.shortDetail || "",
    home,
    away,
    broadcasters: [...new Set(broadcasts)],
    leagueArt,
    pinned,
    channel: null,
    note: "",
    action: null,
  };
}

function attach(game: SoccerGame, guide: GuideChannel[]) {
  for (const channel of guide) {
    const hit = channel.items.find((item) => item.title && listingHits(item.title, game.home.name, game.away.name) && within(item.start, game.start));
    if (hit) {
      game.channel = channel;
      game.note = hit.title || "";
      game.action = {
        kind: "tune",
        app: "heatlive",
        appName: "Heat Live",
        channelNumber: channel.number,
        channelName: channel.name,
        channelSlug: channel.slug,
        steps: ["Open Heat Live", `Punch in ${channel.number}`, `You're on ${channel.name}`],
      };
      return;
    }
  }
  const names = game.broadcasters.join(" ");
  if (/peacock/i.test(names)) {
    game.note = "ESPN lists Peacock. That isn't a Heat Live channel. Sky Sports and TNT Sports are the linear places to look.";
  }
  const mapped = BROADCASTER.find((row) => row.test.test(names));
  if (mapped?.slug) {
    const channel = guide.find((row) => row.slug === mapped.slug);
    if (channel) {
      game.channel = channel;
      game.note = game.note || `US broadcaster ${game.broadcasters[0] || channel.name}. The guide didn't name both clubs, so confirm the listing.`;
      game.action = {
        kind: "tune",
        app: "heatlive",
        appName: "Heat Live",
        channelNumber: channel.number,
        channelName: channel.name,
        channelSlug: channel.slug,
        steps: ["Open Heat Live", `Punch in ${channel.number}`, `You're on ${channel.name}`],
      };
    }
  } else if (!game.note && /nbc/i.test(names)) {
    game.note = "NBC doesn't have one national Heat Live number. Check Sky Sports or TNT Sports for the Championship and Premier League.";
  }
}

export async function weekOfSoccer(): Promise<SoccerGame[]> {
  "use cache";
  cacheLife("hours");
  const games: SoccerGame[] = [];
  const seen = new Set<string>();
  const take = (leagueId: string, league: string, payload: { events?: Record<string, unknown>[]; leagues?: { logos?: { href?: string; width?: number; height?: number; rel?: string[] }[] }[] }) => {
    const leagueArt = largestLogo(payload.leagues?.[0]?.logos, "logo", "leagues.logos");
    for (const event of payload.events || []) {
      const game = parseEvent(leagueId, league, event, leagueArt);
      if (!game || seen.has(game.id)) continue;
      seen.add(game.id);
      games.push(game);
    }
  };
  for (const league of WEEK) {
    for (let day = 0; day < 7; day++) {
      try {
        take(league.id, league.name, await espn(`${league.id}/scoreboard?dates=${chicagoStamp(day)}`));
      } catch {
        // One empty or blocked league day is skipped.
      }
    }
  }
  for (const league of MATCHDAY) {
    try {
      take(league.id, league.name, await espn(`${league.id}/scoreboard`));
    } catch {
      // Matchday scoreboard is optional.
    }
  }
  let guide: GuideChannel[] = [];
  try {
    guide = await loadGuide();
  } catch {
    guide = [];
  }
  for (const game of games) attach(game, guide);
  const order = [...WEEK, ...MATCHDAY].map((league) => league.name);
  games.sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    const league = order.indexOf(a.league) - order.indexOf(b.league);
    if (league !== 0) return league;
    return a.start.localeCompare(b.start);
  });
  return games;
}

export function kickoffLabel(iso: string) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago",
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export type { LiveRow };
