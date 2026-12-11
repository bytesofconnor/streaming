import { vsee, type LiveRow } from "@/lib/vsee";
import { curateLive, type LiveGuide } from "@/lib/live-guide";

const WORTH = [
  ["sports", 200],
  ["movies", 80],
  ["news", 40],
  ["entertainment", 40],
  ["uk", 40],
] as const;

type GuideResponse = { now?: string; total?: number; results?: LiveRow[] };

export async function loadCuratedGuide(): Promise<{ guide: LiveGuide; error: string }> {
  const settled = await Promise.allSettled(
    WORTH.map(([category, perPage]) => vsee<GuideResponse>(`live/now?category=${category}&hours=6&per_page=${perPage}`)),
  );
  const rows: LiveRow[] = [];
  let now = new Date().toISOString();
  let ok = 0;
  for (const item of settled) {
    if (item.status !== "fulfilled") continue;
    ok += 1;
    if (item.value.now) now = item.value.now;
    rows.push(...(item.value.results || []));
  }
  return {
    guide: curateLive(rows, now),
    error: ok > 0 ? "" : "Live guide didn't respond.",
  };
}

export async function loadChannelPage(category: string, page: number) {
  const payload = await vsee<GuideResponse>(`live/now?category=${category}&hours=6&per_page=40&page=${page}`);
  const rows = payload.results || [];
  return {
    rows,
    now: payload.now || new Date().toISOString(),
    hasMore: rows.length === 40 && page * 40 < (payload.total || 0),
  };
}
