import type { ZoomName } from "./scale";

export function parseZoom(value: string | undefined): ZoomName {
  if (value === "centuries" || value === "decades" || value === "millennia") return value;
  return "millennia";
}

export function parseYear(value: string | undefined, fallback: number) {
  if (!value) return fallback;
  const year = Number(value);
  return Number.isFinite(year) ? Math.round(year) : fallback;
}

export function timelineHref(input: { zoom?: string; at?: number | null; era?: string | null }) {
  const params = new URLSearchParams();
  if (input.zoom && input.zoom !== "millennia") params.set("zoom", input.zoom);
  if (input.at != null && Number.isFinite(input.at)) params.set("at", String(Math.round(input.at)));
  if (input.era) params.set("era", input.era);
  const query = params.toString();
  return query ? `/history?${query}` : "/history";
}
