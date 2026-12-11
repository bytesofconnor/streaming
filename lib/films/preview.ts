import { getAwards, filmMatch, getTitleDetails } from "@/lib/data/store";
import type { FilmRecord, ReleaseRecord } from "@/lib/data/types";
import { awardSummary, type PresentEntry } from "@/lib/awards/present";
import { filmExtra, linkedCredits } from "@/lib/people/credits";
import { trailerForSlug } from "@/lib/trailers";
import { qualityLabel } from "@/lib/title/format";
import { verifiedById } from "@/lib/title/catalog";
import { getSynopses, synopsisSentences, type SynopsisRecord } from "./synopses";

export type FilmPreview = {
  synopsis?: { text: string; url: string; source: string };
  acclaim?: string;
  runtime?: string;
  genres?: string[];
  directors?: { name: string; href?: string }[];
  trailer?: { href: string; title: string } | null;
  watch?: string;
  quality?: string | null;
};

function synopsisFor(qid: string | null | undefined): FilmPreview["synopsis"] {
  if (!qid) return undefined;
  const record: SynopsisRecord | undefined = getSynopses().byQid[qid];
  if (!record?.extract) return undefined;
  const text = synopsisSentences(record.extract);
  if (!text) return undefined;
  return { text, url: record.url, source: "English Wikipedia" };
}

let filmsById: Map<string, FilmRecord> | null = null;
let filmsByImdb: Map<string, FilmRecord> | null = null;
let entriesByFilm: Map<string, PresentEntry[]> | null = null;
const previewCache = new Map<string, FilmPreview>();

function filmIndexes() {
  if (filmsById && filmsByImdb && entriesByFilm) return;
  filmsById = new Map();
  filmsByImdb = new Map();
  entriesByFilm = new Map();
  for (const film of getAwards().films) {
    filmsById.set(film.id, film);
    if (film.imdbId) filmsByImdb.set(film.imdbId, film);
  }
  for (const entry of getAwards().entries) {
    if (entry.result !== "winner" && entry.result !== "nominee") continue;
    const list = entriesByFilm.get(entry.filmId) || [];
    list.push(entry);
    entriesByFilm.set(entry.filmId, list);
  }
}

function trailerFor(filmId: string, slug?: string | null): FilmPreview["trailer"] {
  const verified = verifiedById(filmId);
  const candidates = [verified?.slug, slug, verified?.vseeSlug].filter((item): item is string => Boolean(item));
  for (const candidate of candidates) {
    const trailer = trailerForSlug(candidate);
    if (!trailer) continue;
    return {
      href: `https://www.youtube.com/watch?v=${trailer.youtubeId}`,
      title: trailer.oembedTitle,
    };
  }
  return null;
}

export function filmPreview(filmId: string, extras?: { slug?: string | null; wikidataId?: string | null; quality?: string | null }): FilmPreview {
  const cacheKey = `${filmId}|${extras?.slug || ""}|${extras?.wikidataId || ""}|${extras?.quality || ""}`;
  const cached = previewCache.get(cacheKey);
  if (cached) return cached;
  filmIndexes();
  const film = filmsById?.get(filmId) || verifiedById(filmId)?.film || null;
  const qid = extras?.wikidataId || film?.wikidataId || null;
  const detail = qid ? getTitleDetails().titles?.[qid] : undefined;
  const extra = filmExtra(filmId);
  const runtimeMinutes = detail?.runtimeMinutes || extra?.runtimeMinutes;
  const genres = (detail?.genres || []).map((genre) => genre.trim()).filter(Boolean);
  const directors = linkedCredits(filmId, "director").slice(0, 3);
  const match = filmMatch(filmId);
  const appName = detail?.apps?.find((item) => item?.name)?.name || match?.apps?.find((item) => item.name)?.name;
  const acclaim = awardSummary(entriesByFilm?.get(filmId) || []);
  const quality = qualityLabel(extras?.quality || detail?.quality || match?.quality);
  const synopsis = synopsisFor(qid);
  const result: FilmPreview = {
    ...(synopsis ? { synopsis } : {}),
    ...(acclaim ? { acclaim } : {}),
    ...(runtimeMinutes ? { runtime: `${runtimeMinutes} min` } : {}),
    ...(genres.length ? { genres } : {}),
    ...(directors.length ? { directors } : {}),
    trailer: trailerFor(filmId, extras?.slug || match?.slug),
    ...(appName ? { watch: appName } : {}),
    ...(quality ? { quality } : {}),
  };
  previewCache.set(cacheKey, result);
  return result;
}

export function releasePreview(title: ReleaseRecord): FilmPreview {
  filmIndexes();
  const film = title.imdbId ? filmsByImdb?.get(title.imdbId) : undefined;
  return filmPreview(film?.id || title.slug, {
    slug: title.slug,
    wikidataId: title.wikidataId || film?.wikidataId,
    quality: title.quality,
  });
}
