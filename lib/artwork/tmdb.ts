import { cacheLife } from "next/cache";
import type { Artwork } from "@/lib/data/types";

/**
 * TMDB is optional. Nothing is fetched unless TMDB_API_KEY is set.
 * This project does not sign up for a key.
 */
type TmdbImage = { file_path?: string; width?: number; height?: number; iso_639_1?: string | null };

function largest(images: TmdbImage[] | undefined, role: Artwork["role"], field: string): Artwork | null {
  const usable = (images || []).filter((image) => image.file_path && (image.width || 0) > 0);
  if (usable.length === 0) return null;
  usable.sort((a, b) => (b.width || 0) - (a.width || 0) || (b.height || 0) - (a.height || 0));
  const best = usable[0];
  return {
    role,
    url: `https://image.tmdb.org/t/p/original${best.file_path}`,
    width: best.width,
    height: best.height,
    source: "tmdb",
    sourceField: field,
    license: "TMDB image CDN, subject to the TMDB API terms",
  };
}

async function tmdbGet(path: string, key: string) {
  const url = new URL(`https://api.themoviedb.org/3/${path}`);
  const headers: Record<string, string> = { accept: "application/json" };
  if (key.split(".").length >= 3) headers.authorization = `Bearer ${key}`;
  else url.searchParams.set("api_key", key);
  return fetch(url, { headers });
}

async function loadTmdb(imdbId: string) {
  "use cache";
  cacheLife("hours");
  const key = process.env.TMDB_API_KEY;
  if (!key) return null;
  const found = await tmdbGet(`find/${encodeURIComponent(imdbId)}?external_source=imdb_id`, key);
  if (!found.ok) return null;
  const body = (await found.json()) as {
    movie_results?: { id: number }[];
    tv_results?: { id: number }[];
  };
  const movie = body.movie_results?.[0];
  const show = body.tv_results?.[0];
  const kind = movie ? "movie" : show ? "tv" : null;
  const id = movie?.id || show?.id;
  if (!kind || !id) return null;
  const images = await tmdbGet(`${kind}/${id}/images`, key);
  if (!images.ok) return null;
  const pics = (await images.json()) as { posters?: TmdbImage[]; backdrops?: TmdbImage[]; logos?: TmdbImage[] };
  return {
    poster: largest(pics.posters, "poster", "posters"),
    backdrop: largest(pics.backdrops, "backdrop", "backdrops"),
    logo: largest(pics.logos, "logo", "logos"),
  };
}

export async function tmdbArtwork(imdbId: string | null | undefined) {
  const key = process.env.TMDB_API_KEY;
  if (!key || !imdbId) return null;
  try {
    return await loadTmdb(imdbId);
  } catch {
    return null;
  }
}
