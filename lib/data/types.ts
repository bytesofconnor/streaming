/** Records shaped like future Convex tables. v1 reads them from generated JSON. */

export type FilmRecord = {
  id: string;
  wikidataId: string | null;
  imdbId: string | null;
  title: string;
  year: number | null;
  altTitles: string[];
  type?: "movie" | "show";
};

export type AwardEntry = {
  id: string;
  filmId: string;
  bodyId: string;
  year: number;
  edition?: string | null;
  category: string;
  result: "winner" | "nominee" | "competition";
  source: string;
  verification: string;
  /** on-vseebox after a catalog hit. not-on-vseebox after a search missed. unchecked until a search runs. */
  availability: "on-vseebox" | "not-on-vseebox" | "unchecked";
};

export type AwardBody = {
  id: string;
  name: string;
  region: "hollywood" | "europe" | "asia" | "latin-america" | "ireland";
};

export type AwardsDoc = {
  version: number;
  generatedAt: string;
  notes: string[];
  bodies: AwardBody[];
  films: FilmRecord[];
  entries: AwardEntry[];
  omissions: { page: string; year: number | string | null; reason: string }[];
  coverage: Record<string, number>;
};

export type EraRecord = {
  id: string;
  name: string;
  start: number;
  end: number;
  parentId: string | null;
};

export type PlaceRecord = {
  id: string;
  name: string;
  level: "continent" | "region" | "country" | "thematic" | "historical";
  parentId: string | null;
  iso2?: string;
  note?: string;
};

export type EraTag = { titleId: string; eraId: string; source: string };

export type GeoTag = {
  titleId: string;
  placeId: string;
  role: "setting" | "origin";
  source: string;
  note: string | null;
};

export type GraphDoc = {
  version: number;
  generatedAt: string;
  todayYear: number;
  notes: string[];
  eras: EraRecord[];
  places: PlaceRecord[];
  titles: FilmRecord[];
  eraTags: EraTag[];
  geoTags: GeoTag[];
  coverage: {
    titles: number;
    eraTags: number;
    geoTags: number;
    countriesWith1: number;
    countriesWith10: number;
    countriesWith50: number;
    perEra: Record<string, number>;
    missingCategories: string[];
    countryCounts: Record<string, number>;
  };
};

export type ArtworkSource = "watchonvseebox" | "espn" | "wikimedia" | "tmdb";

/** One real image. The source is the service we took it from, not a guess. */
export type Artwork = {
  role: "poster" | "backdrop" | "crest" | "logo";
  url: string;
  width?: number | null;
  height?: number | null;
  source: ArtworkSource;
  sourceField: string;
  license?: string | null;
  credit?: string | null;
  restriction?: string | null;
};

export type ArtworkSet = {
  poster?: Artwork | null;
  backdrop?: Artwork | null;
  logo?: Artwork | null;
};

export type VseeApp = { key: string; name: string; quality: string | null };

/** One row in the future `vseeMatches` table, keyed by the stable film id. */
export type VseeMatch = {
  filmId: string;
  checked: boolean;
  onVsee: boolean;
  /** imdb:tt…, tmdb:…, or title:normalized|year. Required for a published row. */
  matchKey: string;
  type?: "movie" | "show";
  slug?: string;
  title?: string;
  year?: number | null;
  poster?: string | null;
  artwork?: ArtworkSet | null;
  quality?: string | null;
  imdb?: number | null;
  rottenTomatoes?: number | null;
  apps?: VseeApp[];
};

export type MatchesDoc = {
  version: number;
  generatedAt: string;
  matches: VseeMatch[];
};

export type ScoreSource = "imdb-dataset" | "wikidata" | "omdb";

/** A score copied from one source. Nothing here is estimated. */
export type ScoreRecord = {
  value: number;
  votes?: number;
  source: ScoreSource;
  sourceUrl: string;
  capturedAt: string;
  reviewedAt?: string | null;
};

export type TitleRatings = {
  imdbId: string;
  wikidataId?: string | null;
  imdb?: ScoreRecord;
  rottenTomatoes?: ScoreRecord;
  metacritic?: ScoreRecord;
};

export type RatingsDoc = {
  version: number;
  generatedAt: string;
  notes: string[];
  coverage: {
    datasetTitles: number;
    datasetWithImdbRating: number;
    datasetWithRottenTomatoes: number;
    datasetWithMetacritic: number;
  };
  byImdb: Record<string, TitleRatings>;
};

export type ReleasePrecision = "day" | "month";

export type ReleaseSource = "wikidata-p577" | "vseebox-catalog";

/** A title confirmed on vSeeBox with a real publication date. */
export type ReleaseRecord = {
  type: "movie" | "show";
  slug: string;
  title: string;
  imdbId: string | null;
  wikidataId?: string | null;
  poster: string | null;
  quality: string | null;
  releaseDate: string;
  precision: ReleasePrecision;
  source: ReleaseSource;
  capturedAt: string;
  usRelease: boolean;
};

export type ReleasesDoc = {
  version: number;
  generatedAt: string;
  notes: string[];
  titles: ReleaseRecord[];
};

export type RemoteAction =
  | {
      kind: "tune";
      app: "heatlive";
      appName: "Heat Live";
      channelNumber: number;
      channelName: string;
      channelSlug: string;
      steps: string[];
    }
  | {
      kind: "search";
      app: string;
      appName: string;
      phrase: string;
      quality?: string;
      steps: string[];
    };

export type Alternative = { label: string; href: string };

export type Resolution = {
  query: string;
  headline: string;
  kicker: string;
  detail: string;
  action: RemoteAction | null;
  alternatives: Alternative[];
};

/** A credited person. `source` is the Wikidata property or catalog field. */
export type MetaPerson = {
  qid: string | null;
  name: string;
  source: string;
  billing?: number | null;
};

export type MetaName = {
  qid: string | null;
  name: string;
  source: string;
};

/** A narrative location or origin, with a country rollup when a statement supports one. */
export type MetaPlace = {
  qid: string;
  name: string;
  source: string;
  countryQid: string | null;
  countryName: string | null;
  countryIso2: string | null;
  countrySource: string | null;
  regionId: string | null;
  regionName: string | null;
  regionM49: string | null;
  regionSource: string | null;
  continentId: string | null;
  continentName: string | null;
  continentM49: string | null;
  continentSource: string | null;
};

export type TitleVerification = {
  onVsee: boolean;
  method: string;
  source: string;
  imdbId: string | null;
};

/** One future Convex `titleMetadata` document. Only verified titles are stored. */
export type TitleMetadata = {
  id: string;
  wikidataId: string | null;
  imdbId: string | null;
  type: "movie" | "show";
  title: string;
  year: number | null;
  verification: TitleVerification;
  vsee: {
    slug: string;
    type: "movie" | "show";
    title: string;
    year: number | null;
    poster: string | null;
    quality: string | null;
    apps: { key: string; name: string; quality: string | null }[];
    source: "watchonvseebox";
  };
  directors: MetaPerson[];
  cast: MetaPerson[];
  screenwriters: MetaPerson[];
  genres: MetaName[];
  narrativeLocations: MetaPlace[];
  origins: MetaPlace[];
  languages: { qid: string | null; name: string; code: string | null; source: string }[];
  subjects: MetaName[];
  eras: { eraId: string; source: string }[];
  runtimeMinutes: { value: number; source: string } | null;
  published: { value: string; source: string } | null;
  aliases: { text: string; lang: string; source: string }[];
  basedOn: MetaName[];
  series: MetaName | null;
};

export type MetadataDoc = {
  version: number;
  generatedAt: string;
  notes: string[];
  titles: TitleMetadata[];
  coverage: Record<string, { count: number; percent: number }>;
};

export type VectorDoc = {
  version: number;
  model: string;
  dimensions: number;
  notes: string[];
  items: { filmId: string; vector: number[] }[];
};
