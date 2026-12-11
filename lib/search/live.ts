import { weekOfSoccer } from "../soccer";
import type { ChannelInfo, GameChannel, LeagueGame, SearchSources, SoccerFixture } from "./engine";
import type { Team } from "./teams";
import { fold } from "./text";

const VSEE = "https://watchonvseebox.com/api/v1/";

async function getJson(url: string): Promise<unknown> {
  const response = await fetch(url, {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`${response.status}`);
  return response.json();
}

function listOf(payload: unknown): Record<string, unknown>[] {
  if (Array.isArray(payload)) return payload as Record<string, unknown>[];
  if (!payload || typeof payload !== "object") return [];
  const record = payload as Record<string, unknown>;
  for (const key of ["results", "data", "games", "events"]) {
    if (Array.isArray(record[key])) return record[key] as Record<string, unknown>[];
  }
  return [];
}

function asChannel(value: unknown): GameChannel | null {
  if (!value || typeof value !== "object") return null;
  const row = value as { number?: number; name?: string; slug?: string };
  if (!row.number || !row.name) return null;
  return { number: row.number, name: row.name, slug: row.slug || "" };
}

function titleOf(value: unknown): string | null {
  if (!value) return null;
  if (typeof value === "string") {
    if (/^\d{4}-\d{2}-\d{2}T/.test(value)) return null;
    return value;
  }
  if (typeof value === "object" && value && "title" in value) {
    const title = (value as { title?: unknown }).title;
    return typeof title === "string" ? title : null;
  }
  return null;
}

function onNowTitle(payload: { on_now?: unknown; schedule?: unknown }): string | null {
  const schedule = Array.isArray(payload.schedule) ? payload.schedule : [];
  const now = Date.now();
  for (const item of schedule) {
    if (!item || typeof item !== "object") continue;
    const row = item as { title?: unknown; start?: unknown; end?: unknown };
    const start = typeof row.start === "string" ? Date.parse(row.start) : Number.NaN;
    const end = typeof row.end === "string" ? Date.parse(row.end) : Number.NaN;
    if (typeof row.title === "string" && start <= now && now < end) return row.title;
  }
  return titleOf(payload.on_now);
}

const channelCache = new Map<string, ChannelInfo | null>();

async function channelBySlug(slug: string): Promise<ChannelInfo | null> {
  if (!slug) return null;
  if (channelCache.has(slug)) return channelCache.get(slug) || null;
  try {
    const payload = await getJson(`${VSEE}live/channels/${slug}?hours=6`) as {
      channel?: { number?: number; name?: string; slug?: string };
      on_now?: unknown;
      now?: unknown;
    };
    const channel = asChannel(payload.channel);
    if (!channel) {
      channelCache.set(slug, null);
      return null;
    }
    const info = { ...channel, onNow: onNowTitle(payload) };
    channelCache.set(slug, info);
    return info;
  } catch {
    channelCache.set(slug, null);
    return null;
  }
}

async function soccer(team: Team): Promise<SoccerFixture[]> {
  try {
    const week = await weekOfSoccer();
    const name = fold(team.name);
    return week.games
      .filter((game) => fold(`${game.home.name} ${game.away.name}`).includes(name))
      .map((game) => ({
        home: game.home.name,
        away: game.away.name,
        league: game.league,
        start: game.start,
        state: game.state,
        crest: game.home.crest?.url || game.away.crest?.url || null,
        channel: game.channel,
        note: game.watch.filter(Boolean).join(" · ") || null,
      }));
  } catch {
    return [];
  }
}

export function liveSources(): SearchSources {
  return {
    games: async (league) => {
      const payload = await getJson(`${VSEE}sports/games?league=${league}`);
      return listOf(payload).map((game) => ({
        away: String(game.away || ""),
        home: String(game.home || ""),
        start: typeof game.start === "string" ? game.start : undefined,
        status: typeof game.status === "string" ? game.status : undefined,
        channels: Array.isArray(game.channels) ? game.channels.map(asChannel).filter((channel): channel is GameChannel => Boolean(channel)) : [],
      })) satisfies LeagueGame[];
    },
    soccer,
    channelBySlug,
    channelByNumber: async (channelNumber) => {
      const payload = await getJson(`${VSEE}live/now?q=${channelNumber}&per_page=20`);
      const row = listOf(payload).find((item) => {
        const channel = asChannel((item as { channel?: unknown }).channel);
        return channel?.number === channelNumber;
      }) as { channel?: unknown; on_now?: unknown } | undefined;
      const channel = asChannel(row?.channel);
      if (!channel) return null;
      return { ...channel, onNow: titleOf(row?.on_now) };
    },
  };
}
