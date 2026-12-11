import { cacheLife } from "next/cache";
import { FETCH_LEAGUES, chicagoDateKey, chicagoStamp, addChicagoDays } from "./soccer-match";
import { parseBoard, parseCrests, type ScoreCrest, type ScoreEvent, type ScorePayload } from "./scores-model";

const CALL_MS = 2500;
const FILL_MS = 7000;

const BOARDS: { sport: string; path: string }[] = [
  { sport: "nfl", path: "football/nfl" },
  { sport: "nhl", path: "hockey/nhl" },
  { sport: "nba", path: "basketball/nba" },
  { sport: "f1", path: "racing/f1" },
  { sport: "ufc", path: "mma/ufc" },
  { sport: "ncaaf", path: "football/college-football" },
  { sport: "ncaam", path: "basketball/mens-college-basketball" },
  { sport: "ncaaw", path: "basketball/womens-college-basketball" },
  { sport: "ncaawv", path: "volleyball/womens-college-volleyball" },
  { sport: "ncaah", path: "hockey/mens-college-hockey" },
];

function callSignal(parent: AbortSignal): AbortSignal {
  return AbortSignal.any([parent, AbortSignal.timeout(CALL_MS)]);
}

async function getJson(url: string, parent: AbortSignal): Promise<unknown> {
  const response = await fetch(url, {
    headers: { accept: "application/json" },
    signal: callSignal(parent),
  });
  if (!response.ok) throw new Error(`${response.status}`);
  return response.json();
}

async function pool<T>(items: T[], limit: number, task: (item: T) => Promise<void>) {
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      if (index >= items.length) return;
      await task(items[index]);
    }
  });
  await Promise.all(workers);
}

async function collect(parent: AbortSignal): Promise<ScoreEvent[]> {
  const events: ScoreEvent[] = [];
  const today = chicagoDateKey(new Date());
  const stamps = [chicagoStamp(today), chicagoStamp(addChicagoDays(today, 1))];
  const soccerLeagues = [...FETCH_LEAGUES].sort((a, b) => (a.id === "mex.1" ? -1 : b.id === "mex.1" ? 1 : 0));
  const jobs: { sport: string; url: string }[] = [
    ...BOARDS.map((board) => ({
      sport: board.sport,
      url: `https://site.api.espn.com/apis/site/v2/sports/${board.path}/scoreboard`,
    })),
    ...soccerLeagues.flatMap((league) =>
      stamps.map((stamp) => ({
        sport: "soccer",
        url: `https://site.api.espn.com/apis/site/v2/sports/soccer/${league.id}/scoreboard?dates=${stamp}`,
      })),
    ),
  ];
  await pool(jobs, 6, async (job) => {
    if (parent.aborted) return;
    try {
      const payload = await getJson(job.url, parent);
      for (const event of parseBoard(job.sport, payload)) {
        if (!events.some((row) => row.id === event.id)) events.push(event);
      }
    } catch {
      // One blocked board stays empty. The schedule still renders.
    }
  });
  return events;
}

async function loadCrests(parent: AbortSignal): Promise<ScoreCrest[]> {
  try {
    const payload = await getJson("https://site.api.espn.com/apis/site/v2/sports/soccer/fifa.world/teams?limit=100", parent);
    return parseCrests(payload);
  } catch {
    return [];
  }
}

export async function loadScoreboard(): Promise<ScorePayload> {
  "use cache";
  cacheLife({ stale: 15, revalidate: 30, expire: 120 });
  try {
    const [events, crests] = await Promise.all([
      collect(AbortSignal.timeout(FILL_MS)),
      loadCrests(AbortSignal.timeout(CALL_MS)),
    ]);
    return { ok: events.length > 0, events, crests };
  } catch {
    return { ok: false, events: [], crests: [] };
  }
}
