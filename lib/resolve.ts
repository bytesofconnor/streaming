import { pathForVsee } from "./title/catalog.ts";
import type { Alternative, RemoteAction, Resolution } from "./data/types";
import type { TitleCard, TitleDetail } from "./vsee";

export type Api = (path: string) => Promise<unknown>;

type Team = {
  keys: string[];
  name: string;
  league: "nba" | "nfl" | "nhl" | "mlb";
  soccer?: boolean;
};

const TEAMS: Team[] = [
  { keys: ["miami heat", "the heat", "heat"], name: "Miami Heat", league: "nba" },
  { keys: ["timberwolves", "minnesota wolves"], name: "Minnesota Timberwolves", league: "nba" },
  { keys: ["wolves"], name: "Minnesota Timberwolves", league: "nba" },
  { keys: ["lakers"], name: "Los Angeles Lakers", league: "nba" },
  { keys: ["celtics"], name: "Boston Celtics", league: "nba" },
  { keys: ["knicks"], name: "New York Knicks", league: "nba" },
  { keys: ["bucks"], name: "Milwaukee Bucks", league: "nba" },
  { keys: ["warriors"], name: "Golden State Warriors", league: "nba" },
  { keys: ["bulls"], name: "Chicago Bulls", league: "nba" },
  { keys: ["bears"], name: "Chicago Bears", league: "nfl" },
  { keys: ["vikings"], name: "Minnesota Vikings", league: "nfl" },
  { keys: ["packers"], name: "Green Bay Packers", league: "nfl" },
  { keys: ["chiefs"], name: "Kansas City Chiefs", league: "nfl" },
  { keys: ["cowboys"], name: "Dallas Cowboys", league: "nfl" },
  { keys: ["eagles"], name: "Philadelphia Eagles", league: "nfl" },
  { keys: ["49ers", "niners"], name: "San Francisco 49ers", league: "nfl" },
  { keys: ["blackhawks"], name: "Chicago Blackhawks", league: "nhl" },
  { keys: ["minnesota wild", "the wild"], name: "Minnesota Wild", league: "nhl" },
  { keys: ["bruins"], name: "Boston Bruins", league: "nhl" },
  { keys: ["cubs"], name: "Chicago Cubs", league: "mlb" },
  { keys: ["yankees"], name: "New York Yankees", league: "mlb" },
];

const CHANNELS: { keys: string[]; slug: string; name: string }[] = [
  { keys: ["espn2", "espn 2"], slug: "espn2", name: "ESPN2" },
  { keys: ["espn+"], slug: "", name: "ESPN+" },
  { keys: ["espn"], slug: "espn", name: "ESPN" },
  { keys: ["fs1", "fox sports 1"], slug: "fox-sports-1", name: "FS1" },
  { keys: ["fox soccer plus"], slug: "fox-soccer-plus", name: "Fox Soccer Plus" },
  { keys: ["hbo"], slug: "hbo-east", name: "HBO East" },
  { keys: ["sky sports football"], slug: "sky-sports-football", name: "Sky Sports Football" },
  { keys: ["sky sports premier"], slug: "sky-sports-premier-league-fhd", name: "Sky Sports Premier League" },
  { keys: ["sky sports"], slug: "sky-sports-main-events", name: "Sky Sports Main Event" },
  { keys: ["tnt sports", "bt sport"], slug: "tnt-bt-sports-1", name: "TNT Sports 1" },
  { keys: ["cbs sports", "cbssn"], slug: "cbs-sports-network", name: "CBS Sports Network" },
  { keys: ["bein"], slug: "bein-sports", name: "beIN SPORTS" },
  { keys: ["tudn"], slug: "tudn", name: "TUDN" },
  { keys: ["usa network"], slug: "usa-network-east", name: "USA Network" },
];

const SOCCER_WORDS = /\b(football|soccer|premier|championship|epl|wolverhampton|wanderers|fc|saints|southampton)\b/;

const QUALITY = ["4k", "2160p", "1080p", "hd", "hdrip", "720p", "sd", "ts", "cam"];

function fold(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9+]+/g, " ").trim();
}

function tune(channel: { number: number; name: string; slug: string }): RemoteAction {
  return {
    kind: "tune",
    app: "heatlive",
    appName: "Heat Live",
    channelNumber: channel.number,
    channelName: channel.name,
    channelSlug: channel.slug,
    steps: [
      "Open Heat Live",
      `Punch in ${channel.number}`,
      `You're on ${channel.name}`,
    ],
  };
}

function searchAction(appKey: string, appName: string, phrase: string, quality?: string): RemoteAction {
  return {
    kind: "search",
    app: appKey,
    appName,
    phrase,
    quality,
    steps: [
      `Open ${appName}`,
      "Search, or hold the remote's voice button",
      `Say “${phrase}”`,
    ],
  };
}

function qualityRank(value?: string | null) {
  const key = (value || "").toLowerCase().replace(/\s/g, "");
  const idx = QUALITY.findIndex((item) => key.includes(item));
  return idx === -1 ? QUALITY.length : idx;
}

function asList<T>(payload: unknown): T[] {
  if (Array.isArray(payload)) return payload as T[];
  if (payload && typeof payload === "object") {
    const record = payload as Record<string, unknown>;
    for (const key of ["results", "data", "titles", "games"]) {
      if (Array.isArray(record[key])) return record[key] as T[];
    }
  }
  return [];
}

function pickChannel(channels: { number: number; name: string; slug: string }[]) {
  const national = /espn|tnt|abc|nba tv|fox|cbs|nbc$|fs1|tbs|mlb|nhl/i;
  return channels.find((channel) => national.test(channel.name) && !/live event/i.test(channel.name))
    || channels.find((channel) => !/live event/i.test(channel.name))
    || channels[0];
}

export async function resolveRequest(raw: string, api: Api): Promise<Resolution> {
  const query = raw.trim();
  const text = fold(query);
  const base: Resolution = {
    query,
    headline: "Nothing matched",
    kicker: "Try a team, a channel, or a title",
    detail: "",
    action: null,
    alternatives: [],
  };
  if (!query) return base;

  const wantsTitle = /\b(movie|film|show|series)\b/.test(text) || /\b(19|20)\d{2}\b/.test(text);
  const soccerContext = SOCCER_WORDS.test(text);

  if (!wantsTitle) {
    const channel = CHANNELS.find((item) => item.keys.some((key) => text === key || text.includes(key)));
    if (channel && !channel.slug) {
      return {
        ...base,
        headline: channel.name,
        kicker: "Not a Heat Live channel",
        detail: "ESPN+ is a streaming service. It is not a number you can punch in on Heat Live.",
      };
    }
    if (channel && (text === channel.keys[0] || /\b(on now|what's on|whats on|channel)\b/.test(text) || text.split(" ").length <= 4)) {
      const tuned = await tuneChannel(api, channel.slug, channel.name);
      if (tuned) return tuned;
    }

    const wildCue = /\b(game|tonight|hockey|nhl|play|vs|score)\b/.test(text) && !/\b(west|wilder)\b/.test(text);
    if (/\bminnesota wild\b/.test(text) || (/\bwild\b/.test(text) && wildCue)) {
      const card = await teamGame(api, { keys: ["minnesota wild"], name: "Minnesota Wild", league: "nhl" });
      if (card) return card;
    }

    const team = !soccerContext || !/\bwolves\b/.test(text)
      ? TEAMS.find((item) => item.keys.some((key) => text === key || text.includes(key)))
      : undefined;
    if (soccerContext && /\bwolves\b/.test(text)) {
      return {
        ...base,
        headline: "Wolverhampton Wanderers",
        kicker: "Championship",
        detail: "US league listings don't carry the Championship. Open Soccer for the fixtures that are on Heat Live.",
        alternatives: [{ label: "Soccer this week", href: "/soccer" }],
      };
    }
    if (team && (text === team.keys[0] || /\b(game|match|play|vs|score)\b/.test(text) || text.split(" ").length <= 3)) {
      const card = await teamGame(api, team);
      if (card) return card;
    }
  }

  return titleSearch(api, query, base);
}

async function tuneChannel(api: Api, slug: string, fallbackName: string): Promise<Resolution | null> {
  try {
    const payload = await api(`live/channels/${slug}?hours=6`) as {
      channel?: { number: number; name: string; slug: string };
      on_now?: { title?: string; description?: string } | null;
      next?: { title?: string } | null;
    };
    const channel = payload.channel;
    if (!channel?.number) return null;
    const now = payload.on_now?.title;
    const next = payload.next?.title;
    return {
      query: fallbackName,
      headline: String(channel.number),
      kicker: channel.name || fallbackName,
      detail: [now ? `On now: ${now}` : "", next ? `Next: ${next}` : ""].filter(Boolean).join(" · "),
      action: tune(channel),
      alternatives: [],
    };
  } catch {
    return null;
  }
}

async function teamGame(api: Api, team: Team): Promise<Resolution | null> {
  try {
    const payload = await api(`sports/games?league=${team.league}`);
    const games = asList<{
      away: string;
      home: string;
      start?: string;
      status?: string;
      channels?: { number: number; name: string; slug: string }[];
    }>(payload);
    const game = games.find((item) =>
      item.home?.toLowerCase().includes(team.name.split(" ").slice(-1)[0].toLowerCase())
      || item.away?.toLowerCase().includes(team.name.split(" ").slice(-1)[0].toLowerCase())
      || `${item.away} ${item.home}`.toLowerCase().includes(team.name.toLowerCase()),
    );
    if (!game) {
      return {
        query: team.name,
        headline: team.name,
        kicker: team.league.toUpperCase(),
        detail: "No game is listed in the current vSeeBox sports slate.",
        action: null,
        alternatives: [{ label: "US sports", href: "/sports" }],
      };
    }
    const channel = pickChannel(game.channels || []);
    const when = game.start ? new Date(game.start).toLocaleString("en-US", { timeZone: "America/Chicago", weekday: "short", hour: "numeric", minute: "2-digit" }) : "";
    const matchup = `${game.away} at ${game.home}`;
    if (!channel) {
      return {
        query: team.name,
        headline: matchup,
        kicker: when || team.league.toUpperCase(),
        detail: "The game is listed, but no Heat Live channel number came back.",
        action: null,
        alternatives: [],
      };
    }
    const alternatives: Alternative[] = (game.channels || [])
      .filter((item) => item.slug !== channel.slug)
      .slice(0, 3)
      .map((item) => ({ label: `${item.number} ${item.name}`, href: `/ask?q=${encodeURIComponent(item.name)}` }));
    return {
      query: team.name,
      headline: String(channel.number),
      kicker: `${channel.name} · ${matchup}`,
      detail: when,
      action: tune(channel),
      alternatives,
    };
  } catch {
    return null;
  }
}

async function titleSearch(api: Api, query: string, base: Resolution): Promise<Resolution> {
  let results: TitleCard[] = [];
  try {
    const payload = await api(`titles?q=${encodeURIComponent(query)}&sort=relevance`);
    results = asList<TitleCard>(payload);
  } catch {
    return { ...base, detail: "The catalog search didn't respond." };
  }
  const top = results[0];
  if (!top) return { ...base, headline: `No title for “${query}”` };
  let detail: TitleDetail = top;
  try {
    detail = await api(`titles/${top.type}/${top.slug}`) as TitleDetail;
  } catch {
    detail = top;
  }
  const apps = [...(detail.available_on || [])].sort((a, b) => qualityRank(a.quality) - qualityRank(b.quality));
  const best = apps[0];
  const sameName = results.filter((item) => fold(item.title) === fold(top.title)).length;
  const phrase = sameName > 1 && top.year ? `${top.title} ${top.year}` : top.title;
  const alternatives = results.slice(1, 4).map((item) => ({
    label: `${item.title}${item.year ? ` (${item.year})` : ""}`,
    href: pathForVsee(item.type, item.slug),
  }));
  if (!best) {
    return {
      query,
      headline: top.title,
      kicker: top.year ? String(top.year) : top.type,
      detail: "This title is in the catalog, but no vSeeBox app was listed.",
      action: null,
      alternatives,
    };
  }
  return {
    query,
    headline: top.title,
    kicker: [top.year, best.name, best.quality].filter(Boolean).join(" · "),
    detail: detail.overview || "",
    action: searchAction(best.key, best.name, phrase, best.quality || undefined),
    alternatives,
  };
}

export function stepsFor(action: RemoteAction | null) {
  return action?.steps || [];
}
