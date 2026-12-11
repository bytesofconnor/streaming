import type { ReleasePrecision, ReleaseRecord } from "../data/types";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function chicagoToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Chicago",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function addMonths(iso: string, months: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  const monthIndex = month - 1 + months;
  const y = year + Math.floor(monthIndex / 12);
  const m = ((monthIndex % 12) + 12) % 12;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const d = Math.min(day, last);
  return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function monthBounds(yearMonth: string): { start: string; end: string } | null {
  const match = /^(\d{4})-(\d{2})$/.exec(yearMonth);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) return null;
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    start: `${match[1]}-${match[2]}-01`,
    end: `${match[1]}-${match[2]}-${String(last).padStart(2, "0")}`,
  };
}

/**
 * A day is inside the window when it is on or after today minus 12 months and not in the future.
 * A month is inside only when every day of that month is inside, so a partial month is left out.
 */
export function inReleaseWindow(date: string, precision: ReleasePrecision, today = chicagoToday()): boolean {
  const start = addMonths(today, -12);
  if (precision === "day") {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
    return date >= start && date <= today;
  }
  const bounds = monthBounds(date.slice(0, 7));
  if (!bounds) return false;
  return bounds.start >= start && bounds.end <= today;
}

export function releasedLabel(date: string, precision: ReleasePrecision): string | null {
  const month = Number(date.slice(5, 7));
  const name = MONTHS[month - 1];
  if (!name) return null;
  const year = date.slice(0, 4);
  if (precision === "month") {
    if (!/^\d{4}-\d{2}/.test(date)) return null;
    return `Released ${name} ${year}`;
  }
  const day = Number(date.slice(8, 10));
  if (!Number.isInteger(day) || day < 1 || day > 31) return null;
  return `Released ${name} ${day}, ${year}`;
}

export function currentReleases(titles: ReleaseRecord[], today = chicagoToday()): ReleaseRecord[] {
  return titles
    .filter((title) => inReleaseWindow(title.releaseDate, title.precision, today))
    .sort((a, b) => {
      const ak = a.precision === "month" ? `${a.releaseDate.slice(0, 7)}-01` : a.releaseDate;
      const bk = b.precision === "month" ? `${b.releaseDate.slice(0, 7)}-01` : b.releaseDate;
      return bk.localeCompare(ak) || a.title.localeCompare(b.title);
    });
}
