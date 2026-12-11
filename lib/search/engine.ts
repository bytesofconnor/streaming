import MiniSearch from "minisearch";
import { getAwards, getGazetteer, getMetadata, getVectors } from "../data/store.ts";
import type { TitleMetadata } from "../data/types";
import { EMBEDDING_MODEL, type AwardLine } from "./document.ts";
import { matchTeam, type Team } from "./teams.ts";
import { compact, fold, hasPhrase, processTerm, windowDistance } from "./text.ts";

export type SearchGroupId = "live" | "soccer" | "movie" | "show" | "channel";

export type SearchHit = {
  id: string;
  group: SearchGroupId;
  title: string;
  year: number | null;
  image: string | null;
  imageAlt: string;
  reason: string;
  watch: string;
  href: string;
  live: boolean;
  channel?: { number: number; name: string };
};

export type SearchGroup = { id: SearchGroupId; label: string; hits: SearchHit[] };

export type SearchResponse = {
  query: string;
  groups: SearchGroup[];
  hits: SearchHit[];
};

export type GameChannel = { number: number; name: string; slug: string };

export type LeagueGame = {
  away: string;
  home: string;
  start?: string;
  status?: string;
  channels?: GameChannel[];
};

export type SoccerFixture = {
  home: string;
  away: string;
  league: string;
  start?: string;
  state?: "pre" | "in" | "post";
  crest?: string | null;
  channel?: GameChannel | null;
  note?: string | null;
};

export type ChannelInfo = {
  number: number;
  name: string;
  slug: string;
  onNow?: string | null;
};

export type SearchSources = {
  games?: (league: "nba" | "nfl" | "nhl" | "mlb") => Promise<LeagueGame[]>;
  soccer?: (team: Team) => Promise<SoccerFixture[]>;
  channelBySlug?: (slug: string) => Promise<ChannelInfo | null>;
  channelByNumber?: (channelNumber: number) => Promise<ChannelInfo | null>;
};

type Gazetteer = {
  countries: { id: string; name: string; iso2: string; aliases: string[]; parentId: string | null }[];
  regions: { id: string; name: string; level: string; parentId: string | null; m49?: string | null; aliases: string[] }[];
  eras: { id: string; name: string; parentId: string | null; aliases: string[] }[];
  genres: { id: string; label: string; aliases: string[] }[];
  topics: { id: string; aliases: string[]; match: string[] }[];
};

type PersonRef = {
  key: string;
  name: string;
  qid: string | null;
  director: number;
  cast: number;
};

type ParsedPerson = PersonRef & { role: "director" | "cast" | "any" };

type Prize = {
  bodyId: string;
  label: string;
  categoryIncludes: string;
  winnersOnly: boolean;
};

type Parsed = {
  raw: string;
  text: string;
  type: "movie" | "show" | null;
  countries: { iso2: string; name: string }[];
  regions: { id: string; name: string }[];
  eras: { id: string; name: string }[];
  genres: { id: string; label: string }[];
  topics: { id: string; match: string[] }[];
  people: ParsedPerson[];
  prizes: Prize[];
  awardYear: number | null;
  team: Team | null;
  channel: { slug: string; name: string; streamingOnly?: boolean } | null;
  channelNumber: number | null;
  tonight: boolean;
  lexical: string;
};

const GROUP_LABEL: Record<SearchGroupId, string> = {
  live: "Live now",
  soccer: "Soccer",
  movie: "Movies",
  show: "Shows",
  channel: "Channels",
};

const CHANNELS: { slug: string; name: string; keys: string[]; streamingOnly?: boolean }[] = [
  { slug: "", name: "ESPN+", keys: ["espn+", "espn plus"], streamingOnly: true },
  { slug: "espn2", name: "ESPN2", keys: ["espn2", "espn 2"] },
  { slug: "espn", name: "ESPN", keys: ["espn"] },
  { slug: "fox-sports-1", name: "FS1", keys: ["fs1", "fox sports 1"] },
  { slug: "fox-soccer-plus", name: "Fox Soccer Plus", keys: ["fox soccer plus"] },
  { slug: "hbo-east", name: "HBO East", keys: ["hbo"] },
  { slug: "sky-sports-football", name: "Sky Sports Football", keys: ["sky sports football"] },
  { slug: "sky-sports-premier-league-fhd", name: "Sky Sports Premier League", keys: ["sky sports premier"] },
  { slug: "sky-sports-main-events", name: "Sky Sports Main Event", keys: ["sky sports"] },
  { slug: "tnt-bt-sports-1", name: "TNT Sports 1", keys: ["tnt sports", "bt sport"] },
  { slug: "cbs-sports-network", name: "CBS Sports Network", keys: ["cbs sports", "cbssn"] },
  { slug: "bein-sports", name: "beIN SPORTS", keys: ["bein"] },
  { slug: "tudn", name: "TUDN", keys: ["tudn"] },
  { slug: "usa-network-east", name: "USA Network", keys: ["usa network"] },
];

const QUALITY = ["4k", "2160p", "1080p", "hd", "hdrip", "720p", "sd", "ts", "cam"];

let miniCache: MiniSearch | null = null;
let peopleCache: PersonRef[] | null = null;
let awardCache: AwardLine[] | null = null;
let vectorMap: Map<string, number[]> | null = null;
let embedder: Promise<(text: string) => Promise<number[] | null>> | null = null;

function gazetteer(): Gazetteer {
  return getGazetteer<Gazetteer>();
}

function titles(): TitleMetadata[] {
  return getMetadata().titles.filter((title) => title.verification?.onVsee && title.vsee?.slug);
}

function awards(): AwardLine[] {
  if (awardCache) return awardCache;
  const doc = getAwards();
  const names = new Map(doc.bodies.map((body) => [body.id, body.name]));
  awardCache = doc.entries.map((entry) => ({
    filmId: entry.filmId,
    bodyId: entry.bodyId,
    bodyName: names.get(entry.bodyId) || entry.bodyId,
    year: entry.year,
    category: entry.category,
    result: entry.result,
  }));
  return awardCache;
}

function people(): PersonRef[] {
  if (peopleCache) return peopleCache;
  const map = new Map<string, PersonRef>();
  const add = (qid: string | null, name: string, role: "director" | "cast") => {
    const key = qid || fold(name);
    const row = map.get(key) || { key, name, qid, director: 0, cast: 0 };
    row[role] += 1;
    if (name.length > row.name.length) row.name = name;
    map.set(key, row);
  };
  for (const title of titles()) {
    for (const person of title.directors) add(person.qid, person.name, "director");
    for (const person of title.cast) add(person.qid, person.name, "cast");
  }
  peopleCache = [...map.values()];
  return peopleCache;
}

function lexicalIndex(): MiniSearch {
  if (miniCache) return miniCache;
  const awardText = new Map<string, string[]>();
  for (const award of awards()) {
    const list = awardText.get(award.filmId) || [];
    list.push(`${award.bodyName} ${award.category} ${award.year}`);
    awardText.set(award.filmId, list);
  }
  const docs = titles().map((title) => ({
    id: title.id,
    title: `${title.title} ${title.year ?? ""}`,
    aliases: title.aliases.map((alias) => alias.text).join(" "),
    people: [...title.directors, ...title.cast, ...title.screenwriters].map((person) => person.name).join(" "),
    tags: [
      ...title.genres.map((genre) => genre.name),
      ...title.subjects.map((subject) => subject.name),
      ...title.narrativeLocations.flatMap((place) => [place.name, place.countryName, place.regionName]),
      ...title.eras.map((era) => era.eraId.replaceAll("-", " ")),
      ...(awardText.get(title.id) || []),
    ].filter(Boolean).join(" "),
  }));
  const mini = new MiniSearch({
    idField: "id",
    fields: ["title", "aliases", "people", "tags"],
    storeFields: ["id"],
    processTerm,
    searchOptions: {
      prefix: true,
      fuzzy: 0.2,
      combineWith: "OR",
      boost: { title: 3, aliases: 2, people: 2, tags: 1 },
    },
  });
  mini.addAll(docs);
  miniCache = mini;
  return mini;
}

function vectors(): Map<string, number[]> {
  if (vectorMap) return vectorMap;
  const doc = getVectors();
  vectorMap = new Map(doc.items.map((item) => [item.filmId, item.vector]));
  return vectorMap;
}

async function embed(text: string): Promise<number[] | null> {
  try {
    embedder ??= (async () => {
      const { pipeline } = await import("@huggingface/transformers");
      const extractor = await pipeline("feature-extraction", EMBEDDING_MODEL, { dtype: "q8" });
      return async (value: string) => {
        const output = await extractor(value, { pooling: "mean", normalize: true });
        return Array.from(output.data as ArrayLike<number>);
      };
    })();
    return await (await embedder)(text);
  } catch {
    return null;
  }
}

function dot(a: number[], b: number[]): number {
  const length = Math.min(a.length, b.length);
  let sum = 0;
  for (let i = 0; i < length; i += 1) sum += a[i] * b[i];
  return sum;
}

function eraClosure(ids: string[]): Set<string> {
  const { eras } = gazetteer();
  const set = new Set(ids);
  let grew = true;
  while (grew) {
    grew = false;
    for (const era of eras) {
      if (era.parentId && set.has(era.parentId) && !set.has(era.id)) {
        set.add(era.id);
        grew = true;
      }
    }
  }
  return set;
}

function regionAncestor(id: string | null | undefined, target: string): boolean {
  const { regions, countries } = gazetteer();
  let cursor = id || null;
  const seen = new Set<string>();
  while (cursor && !seen.has(cursor)) {
    if (cursor === target) return true;
    seen.add(cursor);
    const region = regions.find((item) => item.id === cursor);
    const country = countries.find((item) => item.id === cursor);
    cursor = region?.parentId || country?.parentId || null;
  }
  return false;
}

function consume(text: string, phrase: string): string {
  return text.replace(phrase, " ").replace(/\s+/g, " ").trim();
}

function parse(raw: string): Parsed {
  const text = fold(raw);
  const gaz = gazetteer();
  let working = text;
  const countries: Parsed["countries"] = [];
  const regions: Parsed["regions"] = [];
  const eras: Parsed["eras"] = [];
  const genres: Parsed["genres"] = [];
  const topics: Parsed["topics"] = [];
  const prizes: Prize[] = [];

  const placeCue = /\b(set in|takes place in|take place in|that take place in|films|film|movies|movie|shows|show|series)\b/.test(text);
  const aliasHits = [
    ...gaz.eras.flatMap((era) => era.aliases.map((alias) => ({ kind: "era" as const, alias, era }))),
    ...gaz.regions.flatMap((region) => region.aliases.map((alias) => ({ kind: "region" as const, alias, region }))),
    ...gaz.countries.flatMap((country) => country.aliases.map((alias) => ({ kind: "country" as const, alias, country }))),
    ...gaz.genres.flatMap((genre) => genre.aliases.map((alias) => ({ kind: "genre" as const, alias, genre }))),
    ...gaz.topics.flatMap((topic) => topic.aliases.map((alias) => ({ kind: "topic" as const, alias, topic }))),
  ].sort((a, b) => b.alias.length - a.alias.length);

  for (const hit of aliasHits) {
    if (!hasPhrase(working, hit.alias)) continue;
    if (hit.kind === "era") {
      if (!eras.some((era) => era.id === hit.era.id)) eras.push({ id: hit.era.id, name: hit.era.name });
      working = consume(working, hit.alias);
    } else if (hit.kind === "region") {
      if (!regions.some((region) => region.id === hit.region.id)) regions.push({ id: hit.region.id, name: hit.region.name });
      working = consume(working, hit.alias);
    } else if (hit.kind === "country" && (placeCue || text === hit.alias)) {
      if (!countries.some((country) => country.iso2 === hit.country.iso2)) {
        countries.push({ iso2: hit.country.iso2, name: hit.country.name });
      }
      working = consume(working, hit.alias);
    } else if (hit.kind === "genre") {
      if (!genres.some((genre) => genre.id === hit.genre.id)) genres.push({ id: hit.genre.id, label: hit.genre.label });
      working = consume(working, hit.alias);
    } else if (hit.kind === "topic") {
      const covered = eras.some((era) => era.id === "space-race" || era.id === "space-colonization");
      if (hit.topic.id === "space" && covered) {
        working = consume(working, hit.alias);
      } else if (!topics.some((topic) => topic.id === hit.topic.id)) {
        topics.push({ id: hit.topic.id, match: hit.topic.match });
        working = consume(working, hit.alias);
      }
    }
  }

  const packed = compact(text);
  if ((text.includes("oscar") || text.includes("academy award")) && text.includes("best picture")) {
    prizes.push({ bodyId: "oscars", label: "Oscar Best Picture", categoryIncludes: "best picture", winnersOnly: true });
    working = consume(consume(working, "best picture"), "oscar");
    working = consume(working, "oscars");
    working = consume(working, "academy award");
  }
  if (packed.includes("palmedor") || text.includes("palme")) {
    prizes.push({ bodyId: "cannes", label: "Palme d'Or", categoryIncludes: "palme", winnersOnly: true });
    working = consume(working, "palme dor");
    working = consume(working, "palme d or");
    working = consume(working, "palme");
  }

  const years = [...text.matchAll(/\b(?:19|20)\d{2}\b/g)].map((match) => Number(match[0]));
  const awardYear = prizes.length && years.length ? years[0] : null;
  if (awardYear) working = consume(working, String(awardYear));

  let channelNumber: number | null = null;
  const channelMatch = text.match(/\b(?:channel|ch)\s*#?\s*(\d{2,4})\b/) || (text.match(/^\d{3,4}$/) ? [text, text] : null);
  if (channelMatch) {
    const value = Number(channelMatch[1]);
    if (!(value >= 1900 && value <= 2099)) {
      channelNumber = value;
      working = consume(working, `channel ${value}`);
      working = consume(working, String(value));
    }
  }

  const channelKeys = [...CHANNELS].sort((a, b) => Math.max(...b.keys.map((key) => key.length)) - Math.max(...a.keys.map((key) => key.length)));
  let channel: Parsed["channel"] = null;
  if (!channelNumber) {
    for (const item of channelKeys) {
      if (item.keys.some((key) => hasPhrase(text, key))) {
        channel = { slug: item.slug, name: item.name, streamingOnly: item.streamingOnly };
        for (const key of item.keys) working = consume(working, key);
        break;
      }
    }
  }

  const team = matchTeam(text);
  if (team) {
    for (const key of [...team.keys, ...(team.fuzzy || []), ...(team.short || []), ...(team.bare || [])]) {
      working = consume(working, key);
    }
  }

  const peopleHits: ParsedPerson[] = [];
  const pool = people();
  const ranked = pool
    .map((person) => {
      const name = fold(person.name);
      const dist = windowDistance(working, name);
      const limit = name.length >= 14 ? 2 : name.length >= 8 ? 1 : 0;
      if (dist !== null && dist <= limit) return { person, dist, span: name.length };
      return null;
    })
    .filter((hit): hit is { person: PersonRef; dist: number; span: number } => Boolean(hit))
    .sort((a, b) => b.span - a.span || a.dist - b.dist);

  const used = new Set<string>();
  for (const hit of ranked) {
    if (used.has(hit.person.key)) continue;
    used.add(hit.person.key);
    peopleHits.push({ ...hit.person, role: roleFor(text, hit.person) });
    working = consume(working, fold(hit.person.name));
    if (peopleHits.length >= 2) break;
  }
  if (peopleHits.length === 0) {
    for (const token of working.split(" ")) {
      if (token.length < 5) continue;
      const same = pool.filter((person) => fold(person.name).split(" ").at(-1) === token);
      if (same.length === 0) continue;
      const best = [...same].sort((a, b) => b.director - a.director || b.cast - a.cast)[0];
      const movies = /\b(movies|movie|films|film)\b/.test(text);
      if (movies && best.director === 0) continue;
      peopleHits.push({ ...best, role: roleFor(text, best) });
      working = consume(working, token);
      break;
    }
  }

  let type: Parsed["type"] = null;
  if (/\b(shows|show|series)\b/.test(text) && !/\b(movies|movie|films|film)\b/.test(text)) type = "show";
  else if (/\b(movies|movie|films|film)\b/.test(text)) type = "movie";

  const lexical = working.split(" ").filter((token) => processTerm(token)).join(" ");
  return {
    raw,
    text,
    type,
    countries,
    regions,
    eras,
    genres,
    topics,
    people: peopleHits,
    prizes,
    awardYear,
    team,
    channel,
    channelNumber,
    tonight: /\btonight\b/.test(text),
    lexical,
  };
}

function roleFor(text: string, person: PersonRef): ParsedPerson["role"] {
  if (/\b(with|starring|featuring|stars)\b/.test(text)) return "cast";
  if (/\b(directed by|director)\b/.test(text)) return "director";
  if (/\b(movies|movie|films|film)\b/.test(text) && person.director > 0) return "director";
  if (person.director > 0 && person.cast === 0) return "director";
  if (person.cast > 0 && person.director === 0) return "cast";
  if (person.director >= person.cast) return "director";
  return "cast";
}

function samePerson(person: ParsedPerson, credit: { qid: string | null; name: string }): boolean {
  if (person.qid && credit.qid) return person.qid === credit.qid;
  return fold(person.name) === fold(credit.name);
}

function genreHit(name: string, genreId: string): boolean {
  const folded = fold(name);
  if (genreId === "horror") return /\bhorror\b/.test(folded);
  if (genreId === "science-fiction") return /science fiction|sci fi|sci-fi|scifi/.test(folded);
  if (genreId === "comedy") return /\bcomed/.test(folded);
  if (genreId === "documentary") return /\bdocumentar/.test(folded);
  if (genreId === "animation") return /\banimat|anime\b/.test(folded);
  return folded.includes(genreId.replace("-", " "));
}

function topicHit(title: TitleMetadata, topic: { match: string[] }): boolean {
  const blob = [
    title.title,
    ...title.genres.map((genre) => genre.name),
    ...title.subjects.map((subject) => subject.name),
    ...title.narrativeLocations.map((place) => place.name),
    ...title.eras.map((era) => era.eraId),
  ].join(" ");
  const folded = fold(blob);
  const tokens = new Set(folded.split(" "));
  return topic.match.some((needle) => {
    const phrase = fold(needle);
    if (phrase.includes(" ")) return folded.includes(phrase);
    if (tokens.has(phrase)) return true;
    return [...tokens].some((token) => phrase === "space" && token.startsWith("space"));
  });
}

function placeHit(title: TitleMetadata, parsed: Parsed): boolean {
  if (parsed.countries.length === 0 && parsed.regions.length === 0) return true;
  return title.narrativeLocations.some((place) => {
    if (parsed.countries.some((country) => place.countryIso2 === country.iso2)) return true;
    return parsed.regions.some((region) =>
      place.regionId === region.id
      || place.continentId === region.id
      || regionAncestor(place.regionId, region.id)
      || regionAncestor(place.countryIso2 ? `country:${place.countryIso2}` : null, region.id),
    );
  });
}

function matchingAwards(title: TitleMetadata, parsed: Parsed): AwardLine[] {
  if (parsed.prizes.length === 0) return [];
  return awards().filter((award) => {
    if (award.filmId !== title.id) return false;
    return parsed.prizes.some((prize) => {
      if (award.bodyId !== prize.bodyId) return false;
      if (prize.winnersOnly && award.result !== "winner") return false;
      if (!fold(award.category).includes(prize.categoryIncludes)) return false;
      if (parsed.awardYear && award.year !== parsed.awardYear) return false;
      return true;
    });
  });
}

function passes(title: TitleMetadata, parsed: Parsed): boolean {
  if (parsed.type && title.type !== parsed.type) return false;
  if (!placeHit(title, parsed)) return false;
  if (parsed.eras.length) {
    const ids = eraClosure(parsed.eras.map((era) => era.id));
    if (!title.eras.some((era) => ids.has(era.eraId))) return false;
  }
  if (parsed.genres.length && !parsed.genres.some((genre) => title.genres.some((item) => genreHit(item.name, genre.id)))) return false;
  if (parsed.topics.length && !parsed.topics.some((topic) => topicHit(title, topic))) return false;
  if (parsed.people.length) {
    const ok = parsed.people.every((person) => {
      if (person.role === "director") return title.directors.some((credit) => samePerson(person, credit));
      if (person.role === "cast") return title.cast.some((credit) => samePerson(person, credit));
      return [...title.directors, ...title.cast].some((credit) => samePerson(person, credit));
    });
    if (!ok) return false;
  }
  if (parsed.prizes.length && matchingAwards(title, parsed).length === 0) return false;
  return true;
}

function hardFilters(parsed: Parsed): boolean {
  return Boolean(
    parsed.countries.length
    || parsed.regions.length
    || parsed.eras.length
    || parsed.genres.length
    || parsed.topics.length
    || parsed.people.length
    || parsed.prizes.length,
  );
}

function qualityRank(value?: string | null): number {
  const key = (value || "").toLowerCase().replace(/\s/g, "");
  const index = QUALITY.findIndex((item) => key.includes(item));
  return index === -1 ? QUALITY.length : index;
}

function watchLine(title: TitleMetadata): string {
  const apps = [...(title.vsee.apps || [])].sort((a, b) => qualityRank(a.quality) - qualityRank(b.quality));
  const best = apps[0];
  const phrase = title.vsee.title || title.title;
  if (!best) return "On vSeeBox, no app was listed";
  return `${best.name} · say “${phrase}”`;
}

function reasonFor(title: TitleMetadata, parsed: Parsed): string {
  const parts: string[] = [];
  const prize = matchingAwards(title, parsed).sort((a, b) => b.year - a.year)[0];
  if (prize) {
    const prizeMeta = parsed.prizes.find((item) => item.bodyId === prize.bodyId);
    parts.push(`${prizeMeta?.label || prize.category}, ${prize.year}`);
  }
  for (const person of parsed.people) {
    if (person.role === "director" && title.directors.some((credit) => samePerson(person, credit))) {
      parts.push(`Directed by ${person.name}`);
    } else if (title.cast.some((credit) => samePerson(person, credit))) {
      parts.push(`Starring ${person.name}`);
    }
  }
  for (const country of parsed.countries) {
    if (title.narrativeLocations.some((place) => place.countryIso2 === country.iso2)) parts.push(`Set in ${country.name}`);
  }
  for (const region of parsed.regions) {
    if (title.narrativeLocations.some((place) => place.regionId === region.id || place.continentId === region.id || regionAncestor(place.regionId, region.id))) {
      parts.push(`Set in ${region.name}`);
    }
  }
  if (parsed.eras.length && title.eras.length) {
    const ids = eraClosure(parsed.eras.map((era) => era.id));
    const era = parsed.eras.find((item) => title.eras.some((tag) => ids.has(tag.eraId) && (tag.eraId === item.id || ids.has(item.id))));
    if (era) parts.push(era.name);
  }
  for (const genre of parsed.genres) {
    if (title.genres.some((item) => genreHit(item.name, genre.id))) parts.push(genre.label);
  }
  for (const topic of parsed.topics) {
    if (topicHit(title, topic)) parts.push(topic.id === "space" ? "Space" : topic.id);
  }
  const unique = [...new Set(parts)];
  return unique.slice(0, 3).join(" · ") || "Title match";
}

function rrf(lists: string[][], k = 60): Map<string, number> {
  const scores = new Map<string, number>();
  for (const list of lists) {
    list.forEach((id, index) => {
      scores.set(id, (scores.get(id) || 0) + 1 / (k + index + 1));
    });
  }
  return scores;
}

function isLiveGame(game: { status?: string; start?: string }): boolean {
  if (/in|live/i.test(game.status || "")) return true;
  if (!game.start) return false;
  const start = Date.parse(game.start);
  if (Number.isNaN(start)) return false;
  const now = Date.now();
  return now >= start && now - start < 4 * 60 * 60 * 1000;
}

function pickGame<T extends { away: string; home: string; start?: string; status?: string; channels?: GameChannel[] }>(
  games: T[],
  name: string,
): T | undefined {
  const hits = games.filter((item) => {
    const blob = fold(`${item.away} ${item.home}`);
    return blob.includes(name) || blob.includes(name.split(" ").at(-1) || name);
  });
  const live = hits.find((game) => isLiveGame(game));
  if (live) return live;
  const upcoming = hits
    .filter((game) => game.start && Date.parse(game.start) > Date.now())
    .sort((a, b) => Date.parse(a.start || "") - Date.parse(b.start || ""));
  return upcoming.find((game) => game.channels?.length) || upcoming[0] || hits.find((game) => game.channels?.length) || hits[0];
}

function pickChannel(channels: GameChannel[]): GameChannel | undefined {
  const national = /espn|tnt|abc|nba tv|fox|cbs|nbc$|fs1|tbs|mlb|nhl/i;
  return channels.find((channel) => national.test(channel.name) && !/live event/i.test(channel.name))
    || channels.find((channel) => !/live event/i.test(channel.name))
    || channels[0];
}

function whenLabel(iso?: string): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago",
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

async function liveHits(parsed: Parsed, sources: SearchSources): Promise<SearchHit[]> {
  const hits: SearchHit[] = [];
  if (parsed.channel?.streamingOnly) {
    hits.push({
      id: "channel:espn-plus",
      group: "channel",
      title: parsed.channel.name,
      year: null,
      image: null,
      imageAlt: "",
      reason: "Not a Heat Live channel",
      watch: "ESPN+ is a streaming service. It is not a number you can punch in on Heat Live.",
      href: "/live",
      live: false,
    });
  } else if (parsed.channel?.slug && sources.channelBySlug) {
    const channel = await sources.channelBySlug(parsed.channel.slug);
    if (channel) {
      hits.push({
        id: `channel:${channel.slug}`,
        group: "channel",
        title: channel.name,
        year: null,
        image: null,
        imageAlt: "",
        reason: channel.onNow ? `On now: ${channel.onNow}` : "Heat Live channel",
        watch: `Heat Live ${channel.number}`,
        href: "/live",
        live: Boolean(channel.onNow),
        channel: { number: channel.number, name: channel.name },
      });
    }
  }
  if (parsed.channelNumber && sources.channelByNumber) {
    const channel = await sources.channelByNumber(parsed.channelNumber);
    if (channel) {
      hits.push({
        id: `channel:${channel.number}`,
        group: "channel",
        title: channel.name,
        year: null,
        image: null,
        imageAlt: "",
        reason: channel.onNow ? `On now: ${channel.onNow}` : `Channel ${channel.number}`,
        watch: `Heat Live ${channel.number}`,
        href: "/live",
        live: Boolean(channel.onNow),
        channel: { number: channel.number, name: channel.name },
      });
    }
  }
  if (parsed.team && parsed.team.league !== "soccer" && sources.games) {
    const games = await sources.games(parsed.team.league);
    const game = pickGame(games, fold(parsed.team.name));
    if (game) {
      const channel = pickChannel(game.channels || []);
      const live = isLiveGame(game);
      hits.push({
        id: `game:${parsed.team.id}`,
        group: "live",
        title: `${game.away} at ${game.home}`,
        year: null,
        image: null,
        imageAlt: "",
        reason: live ? `Live · ${parsed.team.name}` : [whenLabel(game.start), parsed.team.name].filter(Boolean).join(" · "),
        watch: channel ? `Heat Live ${channel.number}` : "No Heat Live channel was listed",
        href: "/sports",
        live,
        channel: channel ? { number: channel.number, name: channel.name } : undefined,
      });
    } else {
      hits.push({
        id: `game:${parsed.team.id}`,
        group: "live",
        title: parsed.team.name,
        year: null,
        image: null,
        imageAlt: "",
        reason: parsed.team.league.toUpperCase(),
        watch: "No game is listed in the current vSeeBox sports slate",
        href: "/sports",
        live: false,
      });
    }
  }
  if (parsed.team?.league === "soccer" && sources.soccer) {
    const games = await sources.soccer(parsed.team);
    const name = fold(parsed.team.name);
    const named = games.filter((item) => fold(`${item.home} ${item.away}`).includes(name));
    const open = named.filter((item) => item.state !== "post");
    const game = [...(open.length ? open : named)].sort((a, b) => Date.parse(a.start || "") - Date.parse(b.start || ""))[0];
    if (game) {
      const live = game.state === "in" || isLiveGame(game);
      hits.push({
        id: `soccer:${parsed.team.id}`,
        group: "soccer",
        title: `${game.away} at ${game.home}`,
        year: null,
        image: game.crest || null,
        imageAlt: game.crest ? `Crest of ${parsed.team.name}` : "",
        reason: [live ? "Live" : whenLabel(game.start), game.league, parsed.team.name].filter(Boolean).join(" · "),
        watch: game.channel ? `Heat Live ${game.channel.number}` : (game.note || "No Heat Live channel was listed for this match"),
        href: "/soccer",
        live,
        channel: game.channel ? { number: game.channel.number, name: game.channel.name } : undefined,
      });
    } else {
      hits.push({
        id: `soccer:${parsed.team.id}`,
        group: "soccer",
        title: parsed.team.name,
        year: null,
        image: null,
        imageAlt: "",
        reason: "Soccer",
        watch: "No match is listed on the current scoreboard",
        href: "/soccer",
        live: false,
      });
    }
  }
  return hits;
}

function groupHits(hits: SearchHit[]): SearchGroup[] {
  const order: SearchGroupId[] = ["live", "soccer", "movie", "show", "channel"];
  return order
    .map((id) => ({ id, label: GROUP_LABEL[id], hits: hits.filter((hit) => hit.group === id) }))
    .filter((group) => group.hits.length > 0);
}

export async function search(raw: string, sources: SearchSources = {}, options?: { semantic?: boolean }): Promise<SearchResponse> {
  const query = raw.trim();
  if (!query) return { query, groups: [], hits: [] };
  const parsed = parse(query);
  const catalog = titles();
  const byId = new Map(catalog.map((title) => [title.id, title]));
  const structured = hardFilters(parsed);
  const onlyLive = !structured && !parsed.lexical && Boolean(parsed.team || parsed.channel || parsed.channelNumber);
  const pool = structured ? catalog.filter((title) => passes(title, parsed)) : catalog;
  const scored = new Map<string, number>();

  if (!onlyLive && pool.length) {
    const lists: string[][] = [];
    if (parsed.lexical) {
      const found = lexicalIndex().search(parsed.lexical).map((row) => String(row.id));
      lists.push(found.filter((id) => pool.some((title) => title.id === id)));
    }
    if (options?.semantic !== false && vectors().size) {
      const queryVector = await embed(query);
      if (queryVector) {
        const ranked = pool
          .map((title) => ({ id: title.id, score: dot(queryVector, vectors().get(title.id) || []) }))
          .filter((row) => structured || row.score > 0.25)
          .sort((a, b) => b.score - a.score)
          .slice(0, 40)
          .map((row) => row.id);
        lists.push(ranked);
      }
    }
    const fused = rrf(lists);
    for (const title of pool) {
      let score = fused.get(title.id) || 0;
      if (structured && score === 0) score = 0.001;
      if (fold(title.title) === parsed.text) score += 1;
      const prize = matchingAwards(title, parsed);
      if (prize.some((award) => award.result === "winner")) score += 2;
      if (prize.length) score += prize[0].year / 100000;
      scored.set(title.id, score);
    }
  }

  const catalogHits: SearchHit[] = [...scored.entries()]
    .sort((a, b) => b[1] - a[1] || (byId.get(b[0])?.year || 0) - (byId.get(a[0])?.year || 0))
    .slice(0, 24)
    .map(([id]) => {
      const title = byId.get(id)!;
      return {
        id: title.id,
        group: title.type === "show" ? "show" as const : "movie" as const,
        title: title.title,
        year: title.year,
        image: title.vsee.poster,
        imageAlt: title.vsee.poster ? `${title.title} poster` : "",
        reason: reasonFor(title, parsed),
        watch: watchLine(title),
        href: `/${title.type === "show" ? "show" : "film"}/${title.vsee.slug}`,
        live: false,
      };
    });

  let live: SearchHit[] = [];
  try {
    live = await liveHits(parsed, sources);
  } catch {
    live = [];
  }
  const boosted = live.map((hit) => ({ ...hit, _score: 5 + (hit.live ? 0.5 : 0) + (parsed.tonight ? 0.3 : 0) }));
  const merged = [
    ...boosted.map((hit) => hit),
    ...catalogHits,
  ];
  const hits = merged.slice(0, 24).map(({ ...hit }) => {
    const copy = { ...hit } as SearchHit & { _score?: number };
    delete copy._score;
    return copy;
  });
  return { query, groups: groupHits(hits), hits };
}

/** Test hook so a rebuilt index is picked up in the same process. */
export function resetSearchCache() {
  miniCache = null;
  peopleCache = null;
  awardCache = null;
  vectorMap = null;
}
