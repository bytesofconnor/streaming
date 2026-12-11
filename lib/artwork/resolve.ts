import { storedArtwork } from "@/lib/data/store";
import type { ArtworkSet } from "@/lib/data/types";
import { tmdbArtwork } from "./tmdb";
import { fromVseePoster } from "./urls";

export { fromVseePoster, rasterUrl, svgUrl } from "./urls";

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
