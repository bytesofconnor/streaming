export type Stop = { year: number; t: number };

export type ZoomName = "millennia" | "centuries" | "decades";

const NAMED_TICKS = [
  { year: -3000, label: "3000 BC" },
  { year: 1, label: "1 AD" },
  { year: 1066, label: "1066" },
  { year: 1492, label: "1492" },
  { year: 1776, label: "1776" },
  { year: 1914, label: "1914" },
  { year: 1969, label: "1969" },
];

/**
 * The named axis stations are spaced evenly along the line.
 * Years between two stations are linear, so a tick's position matches its year.
 * The far future is one shorter station so it stays on screen.
 */
export function buildStops(todayYear: number, minYear: number, maxYear: number): Stop[] {
  const points = [
    { year: Math.min(minYear, -10000), weight: 0 },
    { year: -3000, weight: 12 },
    { year: 1, weight: 12 },
    { year: 1066, weight: 12 },
    { year: 1492, weight: 12 },
    { year: 1776, weight: 12 },
    { year: 1914, weight: 12 },
    { year: 1969, weight: 12 },
    { year: todayYear, weight: 12 },
    { year: Math.max(maxYear, todayYear + 1), weight: 8 },
  ].sort((a, b) => a.year - b.year);
  const unique: { year: number; weight: number }[] = [];
  for (const point of points) {
    if (unique.length > 0 && point.year <= unique[unique.length - 1].year) continue;
    unique.push(point);
  }
  const total = unique.slice(1).reduce((sum, point) => sum + point.weight, 0) || 1;
  let acc = 0;
  return unique.map((point, index) => {
    if (index === 0) return { year: point.year, t: 0 };
    acc += point.weight;
    return { year: point.year, t: acc / total };
  });
}

export function yearToT(stops: Stop[], year: number) {
  if (stops.length === 0) return 0;
  if (year <= stops[0].year) return stops[0].t;
  const last = stops[stops.length - 1];
  if (year >= last.year) return last.t;
  for (let index = 1; index < stops.length; index += 1) {
    const start = stops[index - 1];
    const end = stops[index];
    if (year <= end.year) {
      const span = end.year - start.year;
      const portion = span === 0 ? 0 : (year - start.year) / span;
      return start.t + portion * (end.t - start.t);
    }
  }
  return last.t;
}

export function tToYear(stops: Stop[], t: number) {
  if (stops.length === 0) return 0;
  if (t <= stops[0].t) return stops[0].year;
  const last = stops[stops.length - 1];
  if (t >= last.t) return last.year;
  for (let index = 1; index < stops.length; index += 1) {
    const start = stops[index - 1];
    const end = stops[index];
    if (t <= end.t) {
      const span = end.t - start.t;
      const portion = span === 0 ? 0 : (t - start.t) / span;
      return start.year + portion * (end.year - start.year);
    }
  }
  return last.year;
}

export function zoomWidth(stops: Stop[], todayYear: number, name: ZoomName) {
  if (name === "millennia") return 1;
  const century = Math.min(0.62, Math.max(0.14, yearToT(stops, todayYear) - yearToT(stops, todayYear - 100)));
  if (name === "centuries") return century;
  return Math.min(century * 0.45, Math.max(0.045, yearToT(stops, todayYear) - yearToT(stops, todayYear - 10)));
}

export function yearLabel(year: number, todayYear: number) {
  if (year === todayYear) return "Today";
  if (year < 0) return `${Math.abs(year)} BC`;
  if (year >= 10000) return "onward";
  if (year < 400) return `${year} AD`;
  return String(year);
}

export function axisTicks(zoom: ZoomName, todayYear: number) {
  const labels = new Map<number, string>();
  for (const tick of NAMED_TICKS) labels.set(tick.year, tick.label);
  labels.set(todayYear, "Today");
  if (zoom !== "millennia") {
    for (let year = -1000; year <= todayYear + 100; year += 100) {
      if (!labels.has(year)) labels.set(year, year < 0 ? `${Math.abs(year)} BC` : String(year));
    }
  }
  if (zoom === "decades") {
    for (let year = 1800; year <= todayYear + 40; year += 10) {
      if (!labels.has(year)) labels.set(year, String(year));
    }
  }
  return [...labels.entries()]
    .map(([year, label]) => ({ year, label }))
    .sort((a, b) => a.year - b.year);
}

export function depthLimit(zoom: ZoomName) {
  if (zoom === "millennia") return 0;
  if (zoom === "centuries") return 1;
  return 99;
}

export function nearestZoom(stops: Stop[], todayYear: number, width: number): ZoomName {
  const names: ZoomName[] = ["millennia", "centuries", "decades"];
  return names.reduce((best, name) =>
    Math.abs(zoomWidth(stops, todayYear, name) - width) < Math.abs(zoomWidth(stops, todayYear, best) - width) ? name : best,
  );
}
