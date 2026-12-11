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

const ROOTS: Record<string, BandId> = {
  prehistoric: "ancient",
  "ancient-world": "ancient",
  biblical: "ancient",
  medieval: "europe",
  renaissance: "europe",
  "feudal-japan": "asia",
  "imperial-china": "asia",
  "american-revolution": "americas",
  "civil-war": "americas",
  napoleonic: "wars",
  "gulf-wars": "wars",
  "war-on-terror": "wars",
  twentieth: "modern",
  technology: "modern",
  future: "future",
};

/** The band of an era's oldest visible ancestor. Unknown eras land in More. */
export function bandFor(id: string, parentOf: (id: string) => string | null): BandId {
  let current = id;
  let guard = 0;
  while (guard < 8) {
    const parent = parentOf(current);
    if (!parent) break;
    current = parent;
    guard += 1;
  }
  return ROOTS[current] ?? "more";
}

export function bandLabel(id: string) {
  return BANDS.find((band) => band.id === id)?.label ?? "More";
}
