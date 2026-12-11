import { cacheLife } from "next/cache";
import type { Artwork, RemoteAction } from "./data/types";
import {
  FETCH_LEAGUES,
  compareKickoff,
  howToWatch,
  inChicagoWindow,
  selectHomeSoccer,
  isStableCarrier,
  kickoffLabel,
  matchCarrierFeed,
  matchChannel,
  parseKickoff,
  weekStamps,
  type ChannelListing,
  type ChannelPick,
} from "./soccer-match";
import type { LiveItem, LiveRow } from "./vsee";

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
  watch: string[];
  note: string;
  action: RemoteAction | null;
};

const FIND_QUERIES = [
  "paramount+",
  "golazo",
  "cbs sports",
  "peacock",
  "apple tv",
  "fox soccer",
  "tudn",
  "vix deportes",
  "usa soccer",
  "efl",
];

const GUIDE = [
  "sky-sports-football",
  "sky-sports-main-events",
  "sky-sports-premier-league-fhd",
  "sky-sports-mix",
  "sky-sports-arena",
  "sky-sports-action",
  "tnt-bt-sports-1",
  "tnt-bt-sports-2",
  "tnt-bt-sports-3",
  "tnt-bt-sports-4",
  "tnt-sports-ultimate-uhd-4k",
  "espn",
  "espn2",
  "espn-deportes",
  "fox-sports-1",
  "fox-soccer-plus",
  "cbs-sports-network",
  "bein-sports",
  "bein-sports-laliga",
  "tudn",
  "usa-network-east",
  "telemundo-east",
  "universo-east",
  "nbc-5-chicago-wmaq",
];

const FILL_MS = 8000;
const CALL_MS = 2500;

function callSignal(parent: AbortSignal): AbortSignal {
  return AbortSignal.any([parent, AbortSignal.timeout(CALL_MS)]);
}

async function getJson(url: string, parent: AbortSignal): Promise<unknown> {
  const res = await fetch(url, {
    headers: { accept: "application/json" },
    signal: callSignal(parent),
  });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}

async function pool<T>(items: T[], limit: number, task: (item: T) => Promise<void>) {
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const index = cursor;
      cursor += 1;
      if (index >= items.length) return;
      await task(items[index]);
    }
  });
  await Promise.all(workers);
}

function largestLogo(logos: { href?: string; width?: number; height?: number; rel?: string[] }[] | undefined, role: Artwork["role"], field: string): Artwork | null {
  const usable = (logos || []).filter((logo) => logo.href);
  if (usable.length === 0) return null;
  const preferred = usable.filter((logo) => logo.rel?.includes("full") || logo.rel?.includes("default"));
  const candidates = preferred.length ? preferred : usable;
  candidates.sort((a, b) => (b.width || 0) - (a.width || 0) || (b.height || 0) - (a.height || 0));
  const best = candidates[0];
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
  const start = parseKickoff(event.date) || parseKickoff(comp.date);
  if (!start) return null;
  const status = (comp.status as { type?: { state?: string; shortDetail?: string } })?.type;
  const state = status?.state === "in" || status?.state === "post" ? status.state : "pre";
  const competitors = (comp.competitors as Record<string, unknown>[]) || [];
  const side = (row: Record<string, unknown>, home: boolean): SoccerSide => {
    const team = (row.team as Record<string, unknown>) || {};
    const name = String(team.displayName || team.name || "TBD");
    const raw = row.score;
    const score = state === "pre" || raw === null || raw === undefined || raw === "" ? undefined : String(raw);
    return {
      name,
      abbreviation: typeof team.abbreviation === "string" ? team.abbreviation : undefined,
      crest: crestOf(team),
      score,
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
  return {
    id: String(event.id || `${leagueId}-${start}`),
    leagueId,
    league,
    start,
    state,
    detail: status?.shortDetail || "",
    home,
    away,
    broadcasters: [...new Set(broadcasts)],
    leagueArt,
    pinned: /southampton/i.test(home.name) || /southampton/i.test(away.name),
    channel: null,
    watch: [],
    note: "",
    action: null,
  };
}

async function discoverSlugs(parent: AbortSignal): Promise<string[]> {
  const slugs: string[] = [];
  const seen = new Set<string>(GUIDE);
  await pool(FIND_QUERIES, 5, async (query) => {
    if (parent.aborted) return;
    try {
      const payload = await getJson(
        `https://watchonvseebox.com/api/v1/live/now?q=${encodeURIComponent(query)}&per_page=50`,
        parent,
      ) as { results?: { channel?: { slug?: string; name?: string } }[] };
      for (const row of payload.results || []) {
        const slug = row.channel?.slug || "";
        const name = row.channel?.name || "";
        if (!slug || seen.has(slug) || !isStableCarrier(name)) continue;
        seen.add(slug);
        slugs.push(slug);
      }
    } catch {
      // A search miss leaves the known guide in place.
    }
  });
  return slugs;
}

async function loadGuide(parent: AbortSignal): Promise<ChannelListing[]> {
  const listings: ChannelListing[] = [];
  const seen = new Set<string>();
  const slugs = [...GUIDE, ...(await discoverSlugs(parent))];
  await pool(slugs, 6, async (slug) => {
    if (parent.aborted) return;
    try {
      const payload = await getJson(
        `https://watchonvseebox.com/api/v1/live/channels/${slug}?hours=72`,
        parent,
      ) as {
        channel?: { number?: number; name?: string; slug?: string };
        schedule?: LiveItem[];
      };
      const channel = payload.channel;
      if (!channel?.number || !channel.name) return;
      for (const item of payload.schedule || []) {
        if (!item.title) continue;
        const key = `${channel.slug || slug}|${item.start || ""}|${item.title}`;
        if (seen.has(key)) continue;
        seen.add(key);
        listings.push({
          number: channel.number,
          name: channel.name,
          slug: channel.slug || slug,
          title: item.title,
          start: item.start,
        });
      }
    } catch {
      // A missing guide channel should not blank the soccer page.
    }
  });
  return listings;
}

function applyPick(game: SoccerGame, pick: ChannelPick) {
  game.channel = { number: pick.number, name: pick.name, slug: pick.slug };
  game.note = pick.evidence || pick.title;
  game.action = {
    kind: "tune",
    app: "heatlive",
    appName: "Heat Live",
    channelNumber: pick.number,
    channelName: pick.name,
    channelSlug: pick.slug,
    steps: ["Open Heat Live", `Punch in ${pick.number}`, `You're on ${pick.name}`],
  };
}

function attach(game: SoccerGame, listings: ChannelListing[]) {
  const query = {
    home: game.home.name,
    away: game.away.name,
    kickoff: game.start,
    broadcasters: game.broadcasters,
  };
  const pick = matchChannel(query, listings) || matchCarrierFeed(query, listings);
  if (pick) applyPick(game, pick);
  game.watch = howToWatch(game.broadcasters, game.channel, game.pinned);
}

export type SoccerHome =
  | { kind: "tonight"; date: string; games: SoccerGame[] }
  | { kind: "none"; date: string; next: SoccerGame | null };

export type SoccerWeek = {
  games: SoccerGame[];
  asOf: string;
  home: SoccerHome;
};

export async function weekOfSoccer(): Promise<SoccerWeek> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 900, expire: 3600 });
  const now = new Date();
  const parent = AbortSignal.timeout(FILL_MS);
  const games: SoccerGame[] = [];
  const seen = new Set<string>();
  const take = (leagueId: string, league: string, payload: { events?: Record<string, unknown>[]; leagues?: { logos?: { href?: string; width?: number; height?: number; rel?: string[] }[] }[] }) => {
    const leagueArt = largestLogo(payload.leagues?.[0]?.logos, "logo", "leagues.logos");
    for (const event of payload.events || []) {
      const game = parseEvent(leagueId, league, event, leagueArt);
      if (!game || seen.has(game.id) || !inChicagoWindow(game.start, now)) continue;
      seen.add(game.id);
      games.push(game);
    }
  };
  const stamps = weekStamps(now);
  const soon = stamps.slice(0, 2);
  const later = stamps.slice(2);
  const jobs = [
    ...FETCH_LEAGUES.flatMap((league) => soon.map((stamp) => ({ league, stamp }))),
    ...FETCH_LEAGUES.flatMap((league) => later.map((stamp) => ({ league, stamp }))),
  ];
  let scoreboards = 0;
  const guideTask = loadGuide(parent).catch(() => [] as ChannelListing[]);
  await pool(jobs, 8, async ({ league, stamp }) => {
    if (parent.aborted) return;
    try {
      take(league.id, league.name, await getJson(
        `https://site.api.espn.com/apis/site/v2/sports/soccer/${league.id}/scoreboard?dates=${stamp}`,
        parent,
      ) as { events?: Record<string, unknown>[]; leagues?: { logos?: { href?: string; width?: number; height?: number; rel?: string[] }[] }[] });
      scoreboards += 1;
    } catch {
      // One empty or blocked league day is skipped.
    }
  });
  const listings = await guideTask;
  for (const game of games) attach(game, listings);
  games.sort(compareKickoff);
  if (games.length === 0 && scoreboards === 0) throw new Error("Scores didn't load");
  return { games, asOf: now.toISOString(), home: selectHomeSoccer(games, now) };
}

export { kickoffLabel };
export type { LiveRow };
