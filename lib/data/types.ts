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
