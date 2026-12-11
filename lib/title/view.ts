import { getAwards, getGraph, getTitleDetails, ratingForImdb, storedArtwork } from "@/lib/data/store";
import type { Artwork, AwardEntry, VseeMatch } from "@/lib/data/types";
import { fromVseePoster } from "@/lib/artwork/urls";
import { filmExtra, linkedCredits } from "@/lib/people/credits";
import type { RatingFigure, TitleDetailRecord } from "@/lib/people/types";
import type { VerifiedTitle } from "./catalog";
import { listVerified, lookupTitle, verifiedById } from "./catalog";
import { formatRelease, formatVotes, languageName, qualityLabel, qualityRank, ratingNumber, watchPhrase } from "./format";

export type Linked = { name: string; href?: string };

export type RatingView = {
  value: string;
  votes?: string;
  source?: string;
  url?: string;
  date?: string;
};

export type AwardGroup = {
  bodyId: string;
  bodyName: string;
  href: string;
  items: { year: number; category: string; result: string; href: string }[];
};

export type WatchView = {
  appName: string;
  quality?: string;
  phrase: string;
  steps: string[];
  also: { name: string; quality?: string }[];
};

export type SynopsisView = {
  text: string;
  sourceName: string;
  url?: string;
  license?: string;
};

export type TitleCardModel = {
  id: string;
  path: string;
  title: string;
  year: number | null;
  poster: Artwork | null;
  backdrop: Artwork | null;
  quality?: string;
  imdb?: number;
  imdbVotes?: number;
  rottenTomatoes?: number;
  metacritic?: number;
  directors: Linked[];
  cast: Linked[];
  genres: string[];
  setIn: string[];
  awards?: string;
  watch?: string;
};

export type TitleView = {
  id: string;
  kind: "film" | "show";
  slug: string;
  path: string;
  title: string;
  year: number | null;
  heading: string;
  runtimeMinutes?: number;
  genres: string[];
  quality?: string;
  releaseLabel?: string;
  ratings: { imdb?: RatingView; rottenTomatoes?: RatingView; metacritic?: RatingView };
  directors: Linked[];
  writers: Linked[];
  cast: Linked[];
  setIn: Linked[];
  madeIn: Linked[];
  eras: Linked[];
  language?: string;
  awards: AwardGroup[];
  basedOn?: Linked;
  series?: Linked;
  synopsis?: SynopsisView;
  watch?: WatchView;
  poster: Artwork | null;
  backdrop: Artwork | null;
  sources: { label: string; href: string }[];
  card: TitleCardModel;
  more: {
    director: TitleCardModel[];
    era: TitleCardModel[];
    country: TitleCardModel[];
    award: TitleCardModel[];
  };
};

type LooseMatch = VseeMatch & {
  releaseDate?: string | null;
  overview?: string | null;
  metacritic?: number | null;
  imdbVotes?: number | null;
  genres?: string[] | null;
  runtimeMinutes?: number | null;
  language?: string | null;
  directors?: unknown;
  writers?: unknown;
  cast?: unknown;
  ratings?: TitleDetailRecord["scores"];
};

let cache: Map<string, TitleView> | null = null;

function detailRecord(title: VerifiedTitle): TitleDetailRecord | undefined {
  const titles = getTitleDetails().titles || {};
  return titles[title.filmId] || title.aliasIds.map((id) => titles[id]).find(Boolean);
}

function looseLinks(value: unknown): Linked[] {
  if (!Array.isArray(value)) return [];
  const links: Linked[] = [];
  for (const item of value) {
    if (typeof item === "string" && item.trim()) links.push({ name: item.trim() });
    else if (item && typeof item === "object" && "name" in item && typeof (item as { name: unknown }).name === "string") {
      const name = (item as { name: string }).name.trim();
      const slug = "slug" in item && typeof (item as { slug?: unknown }).slug === "string" ? (item as { slug: string }).slug : "";
      if (name) links.push({ name, href: slug ? `/person/${slug}` : undefined });
    }
  }
  return links;
}

function uniqueLinks(links: Linked[]): Linked[] {
  const seen = new Set<string>();
  const out: Linked[] = [];
  for (const link of links) {
    if (!link.name.trim()) continue;
    const key = (link.href || link.name).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ name: link.name.trim(), href: link.href });
  }
  return out;
}

function ratingView(figure?: RatingFigure | null, fallback?: number | null, fallbackVotes?: number | null): RatingView | undefined {
  const value = typeof figure?.value === "number" ? figure.value : typeof fallback === "number" ? fallback : undefined;
  const printed = ratingNumber(value);
  if (!printed) return undefined;
  const votes = formatVotes(typeof figure?.votes === "number" ? figure.votes : fallbackVotes ?? undefined);
  const source = figure?.source?.trim() || undefined;
  const url = figure?.url && figure.url.startsWith("https://") ? figure.url : undefined;
  const date = figure?.date ? formatRelease(figure.date) || figure.date.trim() : undefined;
  return { value: printed, votes, source, url, date: date || undefined };
}

function resultLabel(result: string): string | undefined {
  if (result === "winner") return "Winner";
  if (result === "nominee") return "Nominee";
  if (result === "competition") return "Competition";
  return undefined;
}

function artworkFor(title: VerifiedTitle, detail?: TitleDetailRecord): { poster: Artwork | null; backdrop: Artwork | null } {
  const stored = storedArtwork(title.filmId);
  let poster = stored.poster || null;
  let backdrop = stored.backdrop || null;
  for (const alias of title.aliasIds) {
    const extra = storedArtwork(alias);
    poster = poster || extra.poster || null;
    backdrop = backdrop || extra.backdrop || null;
  }
  poster = poster || fromVseePoster(detail?.poster) || fromVseePoster(title.match.poster);
  return { poster, backdrop };
}

function placeMaps() {
  const graph = getGraph();
  const byIso = new Map<string, { id: string; name: string }>();
  const byName = new Map<string, { id: string; name: string }>();
  for (const place of graph.places) {
    if (place.iso2) byIso.set(place.iso2.toUpperCase(), place);
    byName.set(place.name.toLowerCase(), place);
  }
  const eras = new Map(graph.eras.map((era) => [era.id, era]));
  return { byIso, byName, eras, graph };
}

function linkPlace(place: { id: string; name: string } | undefined, fallbackName?: string): Linked | undefined {
  if (place) return { name: place.name, href: `/world/${place.id}` };
  if (fallbackName && fallbackName.trim()) return { name: fallbackName.trim() };
  return undefined;
}

function buildOne(title: VerifiedTitle): TitleView {
  const detail = detailRecord(title);
  const extra = filmExtra(title.filmId, title.aliasIds);
  const loose = title.match as LooseMatch;
  const ids = new Set([title.filmId, ...title.aliasIds]);
  const maps = placeMaps();
  const { poster, backdrop } = artworkFor(title, detail);
  const heading = title.year ? `${title.title} (${title.year})` : title.title;

  const directors = uniqueLinks(linkedCredits(title.filmId, "director").concat(looseLinks(loose.directors)));
  const writers = uniqueLinks(linkedCredits(title.filmId, "writer").concat(looseLinks(loose.writers)));
  const cast = uniqueLinks(
    linkedCredits(title.filmId, "cast")
      .concat((detail?.cast || []).map((name) => ({ name })))
      .concat(looseLinks(loose.cast)),
  ).slice(0, 8);

  const genres = (detail?.genres || loose.genres || []).map((genre) => genre.trim()).filter(Boolean);
  const quality = qualityLabel(detail?.quality || title.match.quality);

  const setIn: Linked[] = [];
  const madeIn: Linked[] = [];
  for (const tag of maps.graph.geoTags) {
    if (!ids.has(tag.titleId)) continue;
    const place = maps.graph.places.find((item) => item.id === tag.placeId);
    const link = linkPlace(place);
    if (!link) continue;
    if (tag.role === "setting") setIn.push(link);
    if (tag.role === "origin") madeIn.push(link);
  }
  for (const place of extra?.narrativePlaces || []) {
    const known = place.name ? maps.byName.get(place.name.toLowerCase()) : undefined;
    const link = linkPlace(known, place.name);
    if (link) setIn.push(link);
  }
  for (const origin of extra?.originCountries || []) {
    const known = (origin.iso2 && maps.byIso.get(origin.iso2.toUpperCase())) || (origin.name ? maps.byName.get(origin.name.toLowerCase()) : undefined);
    const link = linkPlace(known, origin.name);
    if (link) madeIn.push(link);
  }
  for (const code of detail?.countryCodes || []) {
    const known = maps.byIso.get(code.toUpperCase());
    const link = linkPlace(known, code);
    if (link && known) madeIn.push(link);
  }

  const eras: Linked[] = [];
  for (const tag of maps.graph.eraTags) {
    if (!ids.has(tag.titleId)) continue;
    const era = maps.eras.get(tag.eraId);
    if (!era) continue;
    eras.push({ name: era.name, href: `/history/${era.id}` });
  }

  const bodies = new Map(getAwards().bodies.map((body) => [body.id, body.name]));
  const grouped = new Map<string, AwardEntry[]>();
  for (const entry of getAwards().entries) {
    if (!ids.has(entry.filmId)) continue;
    const list = grouped.get(entry.bodyId) || [];
    list.push(entry);
    grouped.set(entry.bodyId, list);
  }
  const awards: AwardGroup[] = [...grouped.entries()]
    .map(([bodyId, items]) => {
      const bodyName = bodies.get(bodyId) || bodyId;
      return {
        bodyId,
        bodyName,
        href: `/awards?body=${encodeURIComponent(bodyId)}`,
        items: items
          .map((item) => {
            const result = resultLabel(item.result);
            if (!result) return null;
            return {
              year: item.year,
              category: item.category,
              result,
              href: `/awards?body=${encodeURIComponent(bodyId)}&year=${item.year}`,
            };
          })
          .filter((item): item is AwardGroup["items"][number] => Boolean(item))
          .sort((a, b) => b.year - a.year || a.category.localeCompare(b.category)),
      };
    })
    .filter((group) => group.items.length > 0)
    .sort((a, b) => a.bodyName.localeCompare(b.bodyName));

  const language =
    languageName(detail?.language || loose.language) ||
    (extra?.languages || []).map((name) => name.trim()).filter(Boolean).join(", ") ||
    undefined;
  const runtime = positive(detail?.runtimeMinutes) || positive(extra?.runtimeMinutes) || positive(loose.runtimeMinutes);
  const releaseLabel = formatRelease(detail?.releaseDate) || formatRelease(loose.releaseDate);

  const scores = detail?.scores || loose.ratings || {};
  const sourced = ratingForImdb(title.film?.imdbId);
  const sourcedFigure = (slot: "imdb" | "rottenTomatoes" | "metacritic"): RatingFigure | null => {
    const score = sourced?.[slot];
    if (!score) return null;
    const origin = score.source === "imdb-dataset" ? "IMDb datasets" : score.source === "wikidata" ? "Wikidata" : "OMDb";
    return {
      value: score.value,
      votes: score.votes,
      source: `${origin}, captured ${score.capturedAt}`,
      url: score.sourceUrl,
      date: score.reviewedAt,
    };
  };
  const imdbScore = sourcedFigure("imdb");
  const rtScore = sourcedFigure("rottenTomatoes");
  const mcScore = sourcedFigure("metacritic");
  const ratings = {
    imdb: ratingView(imdbScore || scores.imdb, imdbScore ? undefined : title.match.imdb, imdbScore ? undefined : loose.imdbVotes ?? undefined),
    rottenTomatoes: ratingView(rtScore || scores.rottenTomatoes, rtScore ? undefined : title.match.rottenTomatoes),
    metacritic: ratingView(mcScore || scores.metacritic, mcScore ? undefined : loose.metacritic),
  };

  const named = (item?: { name?: string; wikidataId?: string }) => {
    const name = item?.name?.trim();
    if (!name) return undefined;
    const known = listVerified().find((row) => row.title.toLowerCase() === name.toLowerCase());
    return { name, href: known?.path };
  };

  const overview = (detail?.overview || loose.overview || "").trim();
  const synopsis: SynopsisView | undefined = overview
    ? {
        text: overview,
        sourceName: "vSeeBox catalog",
        url: detail?.catalogUrl && detail.catalogUrl.startsWith("https://") ? detail.catalogUrl : undefined,
      }
    : extra?.wikipedia?.extract
      ? {
          text: extra.wikipedia.extract,
          sourceName: "English Wikipedia",
          url: extra.wikipedia.url,
          license: extra.wikipedia.license || "CC BY-SA 4.0",
        }
      : undefined;

  const apps = (detail?.apps?.length ? detail.apps : title.match.apps || [])
    .filter((app): app is { key?: string; name: string; quality?: string | null } => Boolean(app?.name))
    .sort((a, b) => qualityRank(a.quality) - qualityRank(b.quality));
  const best = apps[0];
  const phrase = watchPhrase(title.title, title.year);
  const watch: WatchView | undefined = best
    ? {
        appName: best.name,
        quality: qualityLabel(best.quality) || quality,
        phrase,
        steps: [`Open ${best.name}`, "Hold the voice button on the remote", `Say “${phrase}”`],
        also: apps.slice(1).map((app) => ({ name: app.name, quality: qualityLabel(app.quality) })),
      }
    : undefined;

  const sources: { label: string; href: string }[] = [];
  const qid = title.film?.wikidataId || (title.filmId.startsWith("Q") ? title.filmId : detail?.wikidataId || undefined);
  if (qid && /^Q\d+$/.test(qid)) sources.push({ label: `Wikidata ${qid}`, href: `https://www.wikidata.org/wiki/${qid}` });
  const imdb = title.film?.imdbId;
  if (imdb && /^tt\d+$/.test(imdb)) {
    const href = scores.imdb?.url && scores.imdb.url.startsWith("https://") ? scores.imdb.url : `https://www.imdb.com/title/${imdb}/`;
    sources.push({ label: `IMDb ${imdb}`, href });
  }
  if (extra?.wikipedia?.url) sources.push({ label: `Wikipedia: ${extra.wikipedia.title}`, href: extra.wikipedia.url });

  const awardLine = (() => {
    const winner = awards.flatMap((group) => group.items.filter((item) => item.result === "Winner").map((item) => ({ ...item, bodyName: group.bodyName })))[0];
    const nominee = awards.flatMap((group) => group.items.filter((item) => item.result === "Nominee").map((item) => ({ ...item, bodyName: group.bodyName })))[0];
    const pick = winner || nominee;
    if (!pick) return undefined;
    return `${pick.bodyName} ${pick.result.toLowerCase()}, ${pick.year}`;
  })();

  const card: TitleCardModel = {
    id: title.filmId,
    path: title.path,
    title: title.title,
    year: title.year,
    poster,
    backdrop,
    quality,
    imdb: ratings.imdb ? Number(ratings.imdb.value) : undefined,
    imdbVotes: positive(scores.imdb?.votes) || positive(loose.imdbVotes),
    rottenTomatoes: ratings.rottenTomatoes ? Number(ratings.rottenTomatoes.value) : undefined,
    metacritic: ratings.metacritic ? Number(ratings.metacritic.value) : undefined,
    directors: directors.slice(0, 3),
    cast: cast.slice(0, 4),
    genres: genres.slice(0, 3),
    setIn: uniqueLinks(setIn).slice(0, 3).map((item) => item.name),
    awards: awardLine,
    watch: watch ? `${watch.appName} · Say “${watch.phrase}”` : undefined,
  };

  return {
    id: title.filmId,
    kind: title.kind,
    slug: title.slug,
    path: title.path,
    title: title.title,
    year: title.year,
    heading,
    runtimeMinutes: runtime,
    genres,
    quality,
    releaseLabel,
    ratings,
    directors,
    writers,
    cast,
    setIn: uniqueLinks(setIn).slice(0, 8),
    madeIn: uniqueLinks(madeIn).slice(0, 4),
    eras: uniqueLinks(eras).slice(0, 6),
    language,
    awards,
    basedOn: named(extra?.basedOn),
    series: named(extra?.series),
    synopsis,
    watch,
    poster,
    backdrop,
    sources,
    card,
    more: { director: [], era: [], country: [], award: [] },
  };
}

function positive(value?: number | null): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return undefined;
  return Math.round(value);
}

function ensure(): Map<string, TitleView> {
  if (cache) return cache;
  const views = new Map<string, TitleView>();
  for (const title of listVerified()) views.set(title.filmId, buildOne(title));
  const byDirector = new Map<string, Set<string>>();
  const byEra = new Map<string, Set<string>>();
  const byCountry = new Map<string, Set<string>>();
  const byAward = new Map<string, Set<string>>();
  const add = (map: Map<string, Set<string>>, key: string | undefined, id: string) => {
    if (!key) return;
    const set = map.get(key) || new Set<string>();
    set.add(id);
    map.set(key, set);
  };
  for (const view of views.values()) {
    for (const director of view.directors) add(byDirector, director.href, view.id);
    for (const era of view.eras) add(byEra, era.href, view.id);
    for (const place of [...view.madeIn, ...view.setIn]) {
      if (place.href?.includes("/world/country:")) add(byCountry, place.href, view.id);
    }
    for (const group of view.awards) add(byAward, group.bodyId, view.id);
  }
  const pick = (keys: (string | undefined)[], map: Map<string, Set<string>>, self: string) => {
    const ids = new Set<string>();
    for (const key of keys) {
      if (!key) continue;
      for (const id of map.get(key) || []) if (id !== self) ids.add(id);
    }
    return [...ids]
      .map((id) => views.get(id)?.card)
      .filter((card): card is TitleCardModel => Boolean(card))
      .sort((a, b) => (b.imdb ?? -1) - (a.imdb ?? -1) || a.title.localeCompare(b.title))
      .slice(0, 12);
  };
  for (const view of views.values()) {
    view.more = {
      director: pick(view.directors.map((item) => item.href), byDirector, view.id),
      era: pick(view.eras.map((item) => item.href), byEra, view.id),
      country: pick(
        [...view.madeIn, ...view.setIn].filter((item) => item.href?.includes("/world/country:")).map((item) => item.href),
        byCountry,
        view.id,
      ),
      award: pick(view.awards.map((group) => group.bodyId), byAward, view.id),
    };
  }
  cache = views;
  return views;
}

export function titleView(title: VerifiedTitle): TitleView {
  return ensure().get(title.filmId) || buildOne(title);
}

export function titleCard(title: VerifiedTitle): TitleCardModel {
  return titleView(title).card;
}

export function titleCardById(filmId: string): TitleCardModel | undefined {
  const title = verifiedById(filmId);
  return title ? titleCard(title) : undefined;
}

export function cardForCatalog(item: {
  type?: string | null;
  slug?: string | null;
  title?: string | null;
  year?: number | null;
  poster?: string | null;
  quality?: string | null;
  genres?: string[] | null;
  scores?: { imdb?: number | null; rotten_tomatoes?: number | null; imdb_votes?: number | null } | null;
}): TitleCardModel | null {
  if (!item.slug || !item.title) return null;
  const known = lookupTitle(item.slug);
  if (known) return titleCard(known.title);
  const kind = item.type === "show" ? "show" : "film";
  const imdb = typeof item.scores?.imdb === "number" ? item.scores.imdb : undefined;
  return {
    id: item.slug,
    path: `/${kind}/${item.slug}`,
    title: item.title,
    year: item.year ?? null,
    poster: fromVseePoster(item.poster),
    backdrop: null,
    quality: qualityLabel(item.quality),
    imdb,
    imdbVotes: item.scores?.imdb_votes || undefined,
    rottenTomatoes: typeof item.scores?.rotten_tomatoes === "number" ? item.scores.rotten_tomatoes : undefined,
    directors: [],
    cast: [],
    genres: (item.genres || []).slice(0, 3),
    setIn: [],
    watch: undefined,
  };
}

/** A catalog title that is not in the verified snapshot. Fields that were not returned are left off. */
export function viewFromCatalog(payload: {
  type?: string | null;
  slug?: string | null;
  title?: string | null;
  year?: number | null;
  runtime_minutes?: number | null;
  genres?: string[] | null;
  language?: string | null;
  poster?: string | null;
  quality?: string | null;
  overview?: string | null;
  cast?: string[] | null;
  release_date?: string | null;
  countries?: string[] | null;
  scores?: { imdb?: number | null; imdb_votes?: number | null; rotten_tomatoes?: number | null; metacritic?: number | null } | null;
  links?: { imdb?: string | null; rotten_tomatoes?: string | null; page?: string | null } | null;
  available_on?: { key?: string; name?: string; quality?: string | null }[] | null;
}): TitleView | null {
  if (!payload.slug || !payload.title) return null;
  const known = listVerified().find((title) => title.vseeSlug === payload.slug || title.slug === payload.slug);
  if (known) return titleView(known);
  const kind = payload.type === "show" ? "show" : "film";
  const path = `/${kind}/${payload.slug}`;
  const year = payload.year ?? null;
  const phrase = watchPhrase(payload.title, year);
  const apps = (payload.available_on || [])
    .filter((app): app is { name: string; quality?: string | null } => Boolean(app?.name))
    .sort((a, b) => qualityRank(a.quality) - qualityRank(b.quality));
  const best = apps[0];
  const quality = qualityLabel(payload.quality);
  const ratings = {
    imdb: ratingView(
      payload.scores?.imdb != null
        ? { value: payload.scores.imdb, votes: payload.scores.imdb_votes, source: "IMDb", url: payload.links?.imdb }
        : null,
    ),
    rottenTomatoes: ratingView(
      payload.scores?.rotten_tomatoes != null
        ? { value: payload.scores.rotten_tomatoes, source: "Rotten Tomatoes", url: payload.links?.rotten_tomatoes }
        : null,
    ),
    metacritic: ratingView(payload.scores?.metacritic != null ? { value: payload.scores.metacritic, source: "Metacritic" } : null),
  };
  const maps = placeMaps();
  const madeIn = uniqueLinks(
    (payload.countries || []).map((code) => linkPlace(maps.byIso.get(code.toUpperCase()))).filter((item): item is Linked => Boolean(item)),
  );
  const imdbMatch = payload.links?.imdb?.match(/tt\d+/);
  const sources = imdbMatch ? [{ label: `IMDb ${imdbMatch[0]}`, href: payload.links?.imdb || `https://www.imdb.com/title/${imdbMatch[0]}/` }] : [];
  const watch = best
    ? {
        appName: best.name,
        quality: qualityLabel(best.quality) || quality,
        phrase,
        steps: [`Open ${best.name}`, "Hold the voice button on the remote", `Say “${phrase}”`],
        also: apps.slice(1).map((app) => ({ name: app.name, quality: qualityLabel(app.quality) })),
      }
    : undefined;
  const overview = payload.overview?.trim();
  const card: TitleCardModel = {
    id: payload.slug,
    path,
    title: payload.title,
    year,
    poster: fromVseePoster(payload.poster),
    backdrop: null,
    quality,
    imdb: ratings.imdb ? Number(ratings.imdb.value) : undefined,
    imdbVotes: payload.scores?.imdb_votes || undefined,
    rottenTomatoes: ratings.rottenTomatoes ? Number(ratings.rottenTomatoes.value) : undefined,
    metacritic: ratings.metacritic ? Number(ratings.metacritic.value) : undefined,
    directors: [],
    cast: (payload.cast || []).slice(0, 4).map((name) => ({ name })),
    genres: (payload.genres || []).slice(0, 3),
    setIn: [],
    watch: watch ? `${watch.appName} · Say “${watch.phrase}”` : undefined,
  };
  return {
    id: payload.slug,
    kind,
    slug: payload.slug,
    path,
    title: payload.title,
    year,
    heading: year ? `${payload.title} (${year})` : payload.title,
    runtimeMinutes: positive(payload.runtime_minutes),
    genres: (payload.genres || []).filter(Boolean),
    quality,
    releaseLabel: formatRelease(payload.release_date),
    ratings,
    directors: [],
    writers: [],
    cast: (payload.cast || []).slice(0, 8).map((name) => ({ name })),
    setIn: [],
    madeIn,
    eras: [],
    language: languageName(payload.language),
    awards: [],
    synopsis: overview
      ? { text: overview, sourceName: "vSeeBox catalog", url: payload.links?.page || undefined }
      : undefined,
    watch,
    poster: card.poster,
    backdrop: null,
    sources,
    card,
    more: { director: [], era: [], country: [], award: [] },
  };
}
