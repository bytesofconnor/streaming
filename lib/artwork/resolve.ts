import { storedArtwork } from "@/lib/data/store";
import type { Artwork, ArtworkSet } from "@/lib/data/types";
import { isImageHost, largestKnownUrl } from "./hosts";
import { tmdbArtwork } from "./tmdb";

const RASTER = /\.(jpe?g|png|webp|avif|gif)$/i;
const STRIP_QUERY = new Set(["image.tmdb.org", "a.espncdn.com", "upload.wikimedia.org", "www.themoviedb.org"]);

/** A URL next/image is allowed to fetch. Query strings stay when the CDN uses them for the file. */
export function rasterUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(largestKnownUrl(url));
    if (parsed.protocol !== "https:" || !isImageHost(parsed.hostname)) return null;
    if (parsed.hostname === "upload.wikimedia.org" && !RASTER.test(parsed.pathname)) return null;
    if (STRIP_QUERY.has(parsed.hostname)) return `${parsed.origin}${parsed.pathname}`;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function svgUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || !parsed.pathname.toLowerCase().endsWith(".svg")) return null;
    if (parsed.hostname !== "upload.wikimedia.org") return null;
    return url.split("?")[0];
  } catch {
    return null;
  }
}

/** Poster field on a watchonvseebox title. There is no backdrop field in that API. */
export function fromVseePoster(url: string | null | undefined): Artwork | null {
  if (!url || !url.startsWith("https://")) return null;
  const clean = rasterUrl(url) || url;
  return {
    role: "poster",
    url: clean,
    source: "watchonvseebox",
    sourceField: "poster",
  };
}

function fillGaps(base: ArtworkSet, extra: ArtworkSet | null): ArtworkSet {
  if (!extra) return base;
  return {
    poster: base.poster || extra.poster || null,
    backdrop: base.backdrop || extra.backdrop || null,
    logo: base.logo || extra.logo || null,
  };
}

/**
 * Priority: watchonvseebox poster field, then Commons (already merged in storedArtwork),
 * then TMDB only when TMDB_API_KEY is set. Within one source the stored file is already
 * the largest licensed size.
 */
export async function artworkFor(options: {
  filmId?: string | null;
  livePoster?: string | null;
  imdbId?: string | null;
}): Promise<ArtworkSet> {
  const stored = options.filmId ? storedArtwork(options.filmId) : {};
  const live = fromVseePoster(options.livePoster);
  let set: ArtworkSet = {
    poster: live || stored.poster || null,
    backdrop: stored.backdrop || null,
    logo: stored.logo || null,
  };
  if (!set.poster || !set.backdrop) {
    set = fillGaps(set, await tmdbArtwork(options.imdbId));
  }
  return set;
}
