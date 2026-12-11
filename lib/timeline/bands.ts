export const BANDS = [
  { id: "ancient", label: "Ancient world" },
  { id: "europe", label: "Europe" },
  { id: "asia", label: "Asia" },
  { id: "americas", label: "Americas" },
  { id: "wars", label: "Wars and conflict" },
  { id: "modern", label: "Modern and tech" },
  { id: "future", label: "Future" },
  { id: "more", label: "More" },
] as const;

export type BandId = (typeof BANDS)[number]["id"];

/** An era's own region wins over its parent's, so a war inside the 20th century stays in Wars. */
const REGION: Record<string, BandId> = {
  prehistoric: "ancient",
  "ancient-world": "ancient",
  biblical: "ancient",
  medieval: "europe",
  renaissance: "europe",
  exploration: "europe",
  victorian: "europe",
  "feudal-japan": "asia",
  "imperial-china": "asia",
  "american-revolution": "americas",
  "civil-war": "americas",
  "wild-west": "americas",
  napoleonic: "wars",
  ww1: "wars",
  ww2: "wars",
  holocaust: "wars",
  "ww2-pacific": "wars",
  "ww2-europe": "wars",
  "korean-war": "wars",
  vietnam: "wars",
  "cold-war": "wars",
  "gulf-wars": "wars",
  "war-on-terror": "wars",
  twentieth: "modern",
  technology: "modern",
  future: "future",
};

/** The era's region, or its nearest ancestor's. Unknown eras land in More. */
export function bandFor(id: string, parentOf: (id: string) => string | null): BandId {
  let current = id;
  let guard = 0;
  while (guard < 8) {
    const region = REGION[current];
    if (region) return region;
    const parent = parentOf(current);
    if (!parent) break;
    current = parent;
    guard += 1;
  }
  return REGION[current] ?? "more";
}

/** Zoom changes the time scale. It does not drop a published era. */
export function erasOnTimeline<T extends { count: number }>(eras: T[]): T[] {
  return eras.filter((era) => era.count > 0);
}

export function bandLabel(id: string) {
  return BANDS.find((band) => band.id === id)?.label ?? "More";
}
