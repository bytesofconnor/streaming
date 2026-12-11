export type PersonCountry = {
  wikidataId: string;
  name: string;
  iso2?: string;
};

export type WikiLead = {
  title: string;
  url: string;
  extract: string;
  license?: string;
};

export type Portrait = {
  url: string;
  width?: number | null;
  height?: number | null;
  source: "wikimedia";
  sourceField: string;
  license?: string | null;
  credit?: string | null;
};

export type DirectorRecord = {
  id: string;
  wikidataId: string;
  slug: string;
  name: string;
  role?: string;
  filmIds: string[];
  countries?: PersonCountry[];
  portrait?: Portrait | null;
  wikipedia?: WikiLead | null;
};

export type Credit = {
  filmId: string;
  personId: string;
  name: string;
  slug: string;
  role: "director" | "writer" | "cast" | string;
  order?: number;
};

export type FilmExtra = {
  narrativePlaces?: { wikidataId?: string; name?: string }[];
  originCountries?: PersonCountry[];
  languages?: string[];
  basedOn?: { wikidataId?: string; name?: string };
  series?: { wikidataId?: string; name?: string };
  wikipedia?: WikiLead;
  runtimeMinutes?: number;
};

/** Shape indexed by the smart-search work: directors[].slug, name, wikidataId, filmIds. */
export type PeopleDoc = {
  version: number;
  generatedAt?: string;
  source?: string;
  index?: {
    kind?: string;
    slugField?: string;
    nameField?: string;
    idField?: string;
    filmsField?: string;
  };
  directors?: DirectorRecord[];
  credits?: Credit[];
  films?: Record<string, FilmExtra>;
};

export type RatingFigure = {
  value?: number | null;
  votes?: number | null;
  source?: string | null;
  url?: string | null;
  date?: string | null;
};

export type TitleDetailRecord = {
  wikidataId?: string | null;
  runtimeMinutes?: number | null;
  genres?: string[] | null;
  language?: string | null;
  releaseDate?: string | null;
  overview?: string | null;
  catalogUrl?: string | null;
  cast?: string[] | null;
  countryCodes?: string[] | null;
  quality?: string | null;
  poster?: string | null;
  apps?: { key?: string; name?: string; quality?: string | null }[] | null;
  scores?: {
    imdb?: RatingFigure | null;
    rottenTomatoes?: RatingFigure | null;
    metacritic?: RatingFigure | null;
  } | null;
};

export type TitleDetailsDoc = {
  version: number;
  generatedAt?: string;
  source?: string;
  titles?: Record<string, TitleDetailRecord>;
};
