/** Team names, sport order, and which broadcast should lead a card. No network. */

export const SPORT_ORDER = ["soccer", "nhl", "nba", "nfl", "f1", "ufc"] as const;

export type SportId = (typeof SPORT_ORDER)[number] | "other";

const DROP = new Set([
  "fc", "afc", "cf", "sc", "ac", "sv", "cd", "club", "the", "de", "del", "da", "do", "el", "la", "los", "las",
]);

const SHARED_TAIL = new Set([
  "madrid", "york", "angeles", "bay", "city", "united", "utd", "real", "athletic", "town", "rovers", "wanderers", "hotspur", "albion",
]);

const ALIAS_TO: [string, string][] = [
  ["chivas de guadalajara", "guadalajara"],
  ["cd guadalajara", "guadalajara"],
  ["club deportivo guadalajara", "guadalajara"],
  ["chivas", "guadalajara"],
  ["man city", "manchester city"],
  ["man utd", "manchester united"],
  ["man united", "manchester united"],
  ["trail blazers", "blazers"],
  ["portland trail blazers", "blazers"],
  ["sixers", "76ers"],
  ["philadelphia 76ers", "76ers"],
  ["la clippers", "clippers"],
  ["los angeles clippers", "clippers"],
];

export function foldName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’.]/g, "")
    .replace(/[^a-z0-9+]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function teamKey(name: string): string {
  const folded = foldName(name);
  for (const [alias, canon] of ALIAS_TO) {
    if (folded === alias || folded.endsWith(` ${alias}`)) return canon;
  }
  const parts = folded.split(" ").filter((part) => part && !DROP.has(part));
  if (parts.length === 0) return folded;
  const tail = parts[parts.length - 1];
  if (SHARED_TAIL.has(tail) && parts.length >= 2) return `${parts[parts.length - 2]} ${tail}`;
  return tail;
}

export function namesMatch(a: string, b: string): boolean {
  const left = foldName(a);
  const right = foldName(b);
  if (!left || !right) return false;
  if (left === right) return true;
  if (left.length >= 5 && right.includes(left)) return true;
  if (right.length >= 5 && left.includes(right)) return true;
  const keyA = teamKey(a);
  const keyB = teamKey(b);
  return keyA.length >= 4 && keyA === keyB;
}

export function sportOf(league: string | null, title: string): SportId {
  const blob = `${league || ""} ${title}`.toLowerCase();
  const college = /college|ncaa|pwhl/.test(blob);
  if (/soccer|fútbol|futbol|liga mx|premier league|\bmls\b|nwsl|champions league|europa league|serie a|bundesliga|ligue 1|la liga|world cup/.test(blob)) {
    return "soccer";
  }
  if (!college && (/\bnhl\b/.test(blob) || /\bhockey\b/.test(blob))) return "nhl";
  if (!college && /\bnba\b/.test(blob) && !/wnba/.test(blob)) return "nba";
  if (!college && /\bnfl\b/.test(blob)) return "nfl";
  if (/formula\s*1|\bf1\b|grand prix/.test(blob)) return "f1";
  if (/\bufc\b|\bmma\b/.test(blob)) return "ufc";
  return "other";
}

export function sportRank(league: string | null, title: string): number {
  const sport = sportOf(league, title);
  const index = SPORT_ORDER.indexOf(sport as (typeof SPORT_ORDER)[number]);
  return index === -1 ? SPORT_ORDER.length : index;
}

/** A real channel icon from the guide. Missing fields stay blank. */
export function channelLogo(channel: object | null | undefined): string | undefined {
  if (!channel) return undefined;
  const row = channel as Record<string, unknown>;
  for (const key of ["icon", "logo", "image", "logo_url", "icon_url"]) {
    const value = row[key];
    if (typeof value !== "string") continue;
    const https = value.trim().replace(/^http:\/\//, "https://");
    if (https.startsWith("https://")) return https;
  }
  return undefined;
}

/** Lower is a better primary broadcast. US English leads. */
export function broadcastRank(name: string): number {
  const n = name.toLowerCase();
  if (/backup|alt-cast|unobstructed|overflow/.test(n)) return 90;
  if (/espn\+|live event/.test(n)) return 80;
  if (/deportes|tudn|univision|telemundo|galavision|unimas|español|espanol/.test(n)) return 60;
  if (/sky sports|tnt sports|bt sport/.test(n)) return 50;
  if (/\btsn\b|sportsnet|\bctv\b|\brds\b/.test(n)) return 40;
  if (/\bespn\b|\bfox\b|\babc\b|\bcbs\b|\bnbc\b|nfl network|nba tv|\btnt\b|usa network|fox sports|\bfs1\b|prime/.test(n)) return 10;
  if (/\b[wk][a-z]{2,4}\b/.test(n)) return 10;
  return 30;
}

export function broadcastFamily(name: string): string {
  const n = name.toLowerCase();
  if (/espn\+|live event/.test(n)) return "extra";
  if (/sky sports/.test(n)) return "sky";
  if (/\btsn\b/.test(n)) return "tsn";
  if (/sportsnet/.test(n)) return "sportsnet";
  if (/\bctv\b/.test(n)) return "ctv";
  if (/tudn/.test(n)) return "tudn";
  if (/\bespn2\b/.test(n)) return "espn2";
  if (/\bespn\b/.test(n)) return "espn";
  if (/\babc\b/.test(n)) return "abc";
  if (/\bfox\b/.test(n)) return "fox";
  if (/\bcbs\b/.test(n)) return "cbs";
  if (/\bnbc\b/.test(n)) return "nbc";
  if (/cinemax/.test(n)) return "cinemax";
  if (/\bhbo\b/.test(n)) return "hbo";
  return n;
}

export function chooseBroadcast<T extends { number: number; name: string }>(channels: T[]): { primary: T; alsoOn: T[] } | null {
  const unique: T[] = [];
  const seenNumber = new Set<number>();
  for (const channel of channels) {
    if (!Number.isFinite(channel.number) || seenNumber.has(channel.number)) continue;
    seenNumber.add(channel.number);
    unique.push(channel);
  }
  unique.sort((a, b) => broadcastRank(a.name) - broadcastRank(b.name) || a.number - b.number);
  if (unique.length === 0) return null;
  const primary = unique[0];
  const seenFamily = new Set([broadcastFamily(primary.name)]);
  const alsoOn: T[] = [];
  for (const channel of unique.slice(1)) {
    const family = broadcastFamily(channel.name);
    if (seenFamily.has(family)) continue;
    if (family === "extra" && alsoOn.length > 0) continue;
    seenFamily.add(family);
    alsoOn.push(channel);
    if (alsoOn.length === 4) break;
  }
  return { primary, alsoOn };
}
