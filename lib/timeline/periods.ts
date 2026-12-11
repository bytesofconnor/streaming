import type { ZoomName } from "./scale";
import type { TimelineEra, TimelinePoster } from "./types";

export type HistoryPeriod = {
  id: string;
  name: string;
  stepLabel: string;
  start: number;
  end: number;
  count: number;
  posters: TimelinePoster[];
  href: string;
};

const UNIT: Record<ZoomName, string> = {
  millennia: "millennium",
  centuries: "century",
  decades: "decade",
};

function decadeStart(year: number) {
  return Math.floor(year / 10) * 10;
}

/** "1590s", or "1590s BC" before year 0. */
export function decadeLabel(year: number) {
  const start = decadeStart(year);
  if (start < 0) return `${Math.abs(start)}s BC`;
  return `${start}s`;
}

export function stepControlName(direction: "Previous" | "Next", zoom: ZoomName, target: { stepLabel: string } | null) {
  const unit = UNIT[zoom];
  return target ? `${direction} ${unit}: ${target.stepLabel}` : `${direction} ${unit}`;
}

function titled(eras: TimelineEra[]) {
  return eras.filter((era) => era.count > 0);
}

/**
 * Stops for one zoom. Every stop has on-vSeeBox titles.
 * Millennia is the root eras. Centuries adds their children and keeps a root
 * that has no titled child. Decades keeps only the short eras, so a zoomed
 * axis does not stop in the empty centuries between them.
 */
export function periodsFor(eras: TimelineEra[], zoom: ZoomName): HistoryPeriod[] {
  const rows = titled(eras);
  let chosen: TimelineEra[];
  if (zoom === "millennia") {
    chosen = rows.filter((era) => era.depth === 0);
  } else if (zoom === "centuries") {
    const parents = new Set(rows.map((era) => era.parentId).filter((id): id is string => Boolean(id)));
    chosen = rows.filter((era) => era.depth === 1 || (era.depth === 0 && !parents.has(era.id)));
  } else {
    chosen = rows.filter((era) => era.end - era.start <= 40);
  }
  const sorted = [...chosen].sort((a, b) => a.start - b.start || a.end - b.end || a.name.localeCompare(b.name));
  const labels = sorted.map((era) => (zoom === "decades" ? decadeLabel(era.start) : era.name));
  const seen = new Map<string, number>();
  for (const label of labels) seen.set(label, (seen.get(label) ?? 0) + 1);
  return sorted.map((era, index) => {
    const base = labels[index];
    const stepLabel = (seen.get(base) ?? 0) > 1 ? `${base}, ${era.name}` : base;
    const zoomQuery = zoom === "millennia" ? "" : `&zoom=${zoom}`;
    return {
      id: era.id,
      name: era.name,
      stepLabel,
      start: era.start,
      end: era.end,
      count: era.count,
      posters: era.posters,
      href: `/history?era=${era.id}${zoomQuery}`,
    };
  });
}

/**
 * Decades is mostly empty when the short, titled eras cover less than half
 * of the decades from the earliest era to this year. The home preview drops
 * that zoom; the history page still offers it and skips the gaps.
 */
export function decadesMostlyEmpty(eras: TimelineEra[], todayYear: number) {
  const rows = titled(eras).filter((era) => era.start < todayYear + 30);
  if (rows.length === 0) return true;
  const min = Math.min(...rows.map((era) => era.start));
  const total = Math.max(1, Math.floor((todayYear - min) / 10));
  const hit = new Set<number>();
  for (const era of rows) {
    if (era.end - era.start > 40) continue;
    const from = Math.max(era.start, min);
    const to = Math.min(era.end, todayYear);
    for (let year = decadeStart(from); year <= to; year += 10) hit.add(year);
  }
  return hit.size / total < 0.5;
}

export function defaultPeriodIndex(periods: HistoryPeriod[]) {
  let best = 0;
  let bestScore = -1;
  for (let index = 0; index < periods.length; index += 1) {
    const period = periods[index];
    const score = period.count + (period.posters.length > 0 ? 1_000_000 : 0);
    if (score > bestScore) {
      best = index;
      bestScore = score;
    }
  }
  return best;
}

export function periodIndexNear(periods: HistoryPeriod[], year: number) {
  let best = 0;
  let bestDist = Infinity;
  for (let index = 0; index < periods.length; index += 1) {
    const mid = (periods[index].start + periods[index].end) / 2;
    const dist = Math.abs(mid - year);
    if (dist < bestDist) {
      best = index;
      bestDist = dist;
    }
  }
  return best;
}

/** Keep a year that already sits in a titled period. Otherwise use the nearest period's middle. */
export function yearOnPeriod(periods: HistoryPeriod[], year: number) {
  if (periods.length === 0) return year;
  if (periods.some((period) => year >= period.start && year <= period.end)) return year;
  const period = periods[periodIndexNear(periods, year)];
  return (period.start + period.end) / 2;
}

/**
 * The next stop in one direction. A period whose middle is already inside the
 * window is the current stop. From a gap, the neighbor is the first middle on that side.
 */
export function neighborPeriod(
  periods: HistoryPeriod[],
  year: number,
  startYear: number,
  endYear: number,
  direction: -1 | 1,
) {
  if (periods.length === 0) return null;
  const index = periodIndexNear(periods, year);
  const current = periods[index];
  const mid = (current.start + current.end) / 2;
  const focused = mid >= startYear && mid <= endYear;
  if (!focused) {
    if (direction < 0) {
      for (let cursor = periods.length - 1; cursor >= 0; cursor -= 1) {
        const point = (periods[cursor].start + periods[cursor].end) / 2;
        if (point < year) return periods[cursor];
      }
      return null;
    }
    for (const period of periods) {
      const point = (period.start + period.end) / 2;
      if (point > year) return period;
    }
    return null;
  }
  return periods[index + direction] ?? null;
}
