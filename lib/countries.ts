import fs from "fs";
import path from "path";

/** A sourced or reviewed country. `source` names the statement it came from. */
export type CountryTag = {
  iso2: string;
  name: string;
  qid: string | null;
  source: string;
  place?: string | null;
  placeQid?: string | null;
  rollup?: string | null;
};

export type SourcedTitle = {
  id: string;
  type: "movie" | "show";
  title: string;
  year: number | null;
  slug: string;
  poster: string | null;
  wikidataId: string | null;
  imdbId: string | null;
  qidMatch: "existing" | "imdb-p345" | "title-year" | "unmatched";
  madeIn: CountryTag[];
  setIn: CountryTag[];
  filmedIn: CountryTag[];
  /** Production country that is not rolled onto one modern state. */
  historicalMadeIn?: { qid: string; name: string; source: string }[];
};

export type AiLabel = {
  titleId: string;
  field: "madeIn" | "setIn";
  iso2: string;
  countryQid: string | null;
  countryName: string;
  placeName: string | null;
  evidenceQuote: string;
  sourceUrl: string;
  revisionId: number;
  method: "ai-assisted";
  confidence: "high";
};

export type MergedTitle = SourcedTitle & {
  madeFromText: boolean;
  setFromText: boolean;
};

type SourcedDoc = {
  version: number;
  generatedAt: string;
  notes: string[];
  coverage: Record<string, unknown>;
  titles: SourcedTitle[];
};

type AiDoc = {
  version: number;
  generatedAt?: string;
  notes?: string[];
  labels: AiLabel[];
  dropped?: { titleId: string; field: string; reason: string; evidenceQuote?: string }[];
  sample?: { seed: number; checked: number; correct: number; precision: number };
};

const EMPTY_SOURCED = (): SourcedDoc => ({
  version: 1,
  generatedAt: "",
  notes: [],
  coverage: {},
  titles: [],
});

const EMPTY_AI = (): AiDoc => ({ version: 1, labels: [] });

function readJson<T>(name: string, fallback: T): T {
  const file = path.join(process.cwd(), "data", "countries", name);
  if (!fs.existsSync(file)) return fallback;
  return JSON.parse(fs.readFileSync(file, "utf8")) as T;
}

export function getSourcedCountries(): SourcedDoc {
  return readJson("sourced.json", EMPTY_SOURCED());
}

export function getAiLabels(): AiDoc {
  return readJson("ai-labels.json", EMPTY_AI());
}

function fromLabel(label: AiLabel): CountryTag {
  return {
    iso2: label.iso2,
    name: label.countryName,
    qid: label.countryQid,
    source: "ai-assisted",
    place: label.placeName,
    placeQid: null,
    rollup: null,
  };
}

function dedupe(tags: CountryTag[]): CountryTag[] {
  const seen = new Set<string>();
  const kept: CountryTag[] = [];
  for (const tag of tags) {
    if (seen.has(tag.iso2)) continue;
    seen.add(tag.iso2);
    kept.push(tag);
  }
  return kept.sort((a, b) => a.name.localeCompare(b.name));
}

/** Wikidata, Wikipedia infobox, and vSeeBox countries win. Text labels fill an empty field only. */
export function mergeCountries(titles: SourcedTitle[], labels: AiLabel[]): MergedTitle[] {
  const byTitle = new Map<string, AiLabel[]>();
  for (const label of labels) {
    const list = byTitle.get(label.titleId) || [];
    list.push(label);
    byTitle.set(label.titleId, list);
  }
  return titles.map((title) => {
    const extra = byTitle.get(title.id) || [];
    const madeFromText = title.madeIn.length === 0 && extra.some((label) => label.field === "madeIn");
    const setFromText = title.setIn.length === 0 && extra.some((label) => label.field === "setIn");
    const madeIn = title.madeIn.length
      ? title.madeIn
      : dedupe(extra.filter((label) => label.field === "madeIn").map(fromLabel));
    const setIn = title.setIn.length
      ? title.setIn
      : dedupe(extra.filter((label) => label.field === "setIn").map(fromLabel));
    return { ...title, madeIn, setIn, madeFromText, setFromText };
  });
}

export type CountryCoverage = {
  titles: number;
  films: number;
  shows: number;
  madeIn: number;
  madeInFilms: number;
  madeInShows: number;
  setIn: number;
  setInFilms: number;
  setInShows: number;
  either: number;
  countriesMadeIn: number;
  countriesSetIn: number;
  countriesEither: number;
  filmedIn: number;
  withQid: number;
};

export function coverageOf(titles: MergedTitle[]): CountryCoverage {
  const made = new Set<string>();
  const set = new Set<string>();
  const either = new Set<string>();
  let madeIn = 0;
  let madeInFilms = 0;
  let madeInShows = 0;
  let setIn = 0;
  let setInFilms = 0;
  let setInShows = 0;
  let filmedIn = 0;
  let withQid = 0;
  let films = 0;
  let shows = 0;
  for (const title of titles) {
    if (title.type === "show") shows += 1;
    else films += 1;
    if (title.wikidataId) withQid += 1;
    if (title.filmedIn.length) filmedIn += 1;
    const isShow = title.type === "show";
    if (title.madeIn.length) {
      madeIn += 1;
      if (isShow) madeInShows += 1;
      else madeInFilms += 1;
      for (const tag of title.madeIn) {
        made.add(tag.iso2);
        either.add(tag.iso2);
      }
    }
    if (title.setIn.length) {
      setIn += 1;
      if (isShow) setInShows += 1;
      else setInFilms += 1;
      for (const tag of title.setIn) {
        set.add(tag.iso2);
        either.add(tag.iso2);
      }
    }
  }
  return {
    titles: titles.length,
    films,
    shows,
    madeIn,
    madeInFilms,
    madeInShows,
    setIn,
    setInFilms,
    setInShows,
    either: titles.filter((title) => title.madeIn.length || title.setIn.length).length,
    countriesMadeIn: made.size,
    countriesSetIn: set.size,
    countriesEither: either.size,
    filmedIn,
    withQid,
  };
}

export function foldPlace(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function normText(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

const SETTING_CUE = /\b(set in|takes place|set primarily|set mainly|set mostly|story is set|film is set|series is set|miniseries is set)\b/i;
const MADE_CUE = /\b(film|series|miniseries|television|movie|produced|production|co-production|coproduction)\b/i;
const NOT_SET = /\b(not|never)\s+(?:\w+\s+){0,4}set\s+in\b/i;
const BAD_AMERICAN = /\b(?:latin|african|asian|native|south|central|north)\s+american\b/i;
const BAD_AMERICA = /\b(?:latin|central|south|north|native|african|asian)\s+america\b/i;

export function quoteNamesCountry(
  quote: string,
  iso: string,
  aliases: string[],
  placeName: string | null,
  places: Record<string, { iso2: string; name: string }>,
): boolean {
  const text = normText(quote);
  const unique = [...new Set(aliases.map((alias) => alias.toLowerCase()))].filter(Boolean).sort((a, b) => b.length - a.length);
  for (const alias of unique) {
    if (alias === "american" && BAD_AMERICAN.test(text)) continue;
    if (alias === "america" && BAD_AMERICA.test(text)) continue;
    if (alias === "korea" && /\bnorth korea\b/i.test(text)) continue;
    if (alias === "england" && /\bnew england\b/i.test(text)) continue;
    if (alias === "china" && /\brepublic of china\b/i.test(text)) continue;
    if (alias === "china" && /\bchina sea\b/i.test(text) && !/\bchina\b/i.test(text.replace(/\bchina sea\b/gi, " "))) continue;
    const pattern = new RegExp(`(^|[^a-z0-9])${alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z0-9]|$)`, "i");
    if (pattern.test(text)) return true;
  }
  if (!placeName) return false;
  const key = foldPlace(placeName);
  const place = places[key];
  if (!place || place.iso2 !== iso) return false;
  const placePattern = new RegExp(`(^|[^a-z0-9])${place.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z0-9]|$)`, "i");
  return placePattern.test(text) || placePattern.test(placeName) && text.toLowerCase().includes(placeName.toLowerCase());
}

export function labelProblem(
  label: AiLabel,
  snapshot: { text?: string; url?: string; revisionId?: number } | undefined,
  country: { name: string; aliases: string[] } | undefined,
  places: Record<string, { iso2: string; name: string }>,
): string | null {
  if (label.method !== "ai-assisted") return "method";
  if (label.confidence !== "high") return "confidence";
  if (label.field !== "madeIn" && label.field !== "setIn") return "field";
  if (!snapshot?.text) return "no snapshot";
  if (snapshot.url && label.sourceUrl !== snapshot.url) return "source url";
  if (snapshot.revisionId && label.revisionId !== snapshot.revisionId) return "revision";
  if (!normText(snapshot.text).includes(normText(label.evidenceQuote))) return "quote not in source";
  if (label.evidenceQuote.trim().length < 20) return "quote too short";
  if (!country) return "unknown country";
  const aliases = [...country.aliases, country.name, label.iso2];
  if (!quoteNamesCountry(label.evidenceQuote, label.iso2, aliases, label.placeName, places)) return "quote does not name the country";
  if (label.field === "setIn" && !SETTING_CUE.test(label.evidenceQuote)) return "no setting cue";
  if (label.field === "setIn" && NOT_SET.test(label.evidenceQuote)) return "negated setting";
  if (label.field === "madeIn" && !MADE_CUE.test(label.evidenceQuote)) return "no production cue";
  return null;
}
