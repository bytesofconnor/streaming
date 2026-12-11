import { posterSource } from "@/lib/artwork/display";
import { getMatches, storedArtwork } from "@/lib/data/store";
import type { Artwork } from "@/lib/data/types";
import { foldTitle, type LivePick } from "@/lib/live-guide";

let slugIndex: Map<string, string> | null = null;
let titleIndex: Map<string, string> | null = null;

function indexes() {
  if (slugIndex && titleIndex) return { slugIndex, titleIndex };
  slugIndex = new Map();
  const grouped = new Map<string, string[]>();
  for (const match of getMatches().values()) {
    if (match.type && match.type !== "movie") continue;
    if (!match.artwork?.poster && !match.poster) continue;
    if (match.slug) slugIndex.set(match.slug, match.filmId);
    const key = foldTitle(match.title || "");
    if (key.length < 6) continue;
    const list = grouped.get(key) ?? [];
    list.push(match.filmId);
    grouped.set(key, list);
  }
  titleIndex = new Map();
  for (const [key, ids] of grouped) {
    if (ids.length === 1) titleIndex.set(key, ids[0]);
  }
  return { slugIndex, titleIndex };
}

/** Official catalog art for a movie that is actually in the catalog. No match means no picture. */
export function movieArtwork(pick: Pick<LivePick, "kind" | "title" | "catalog">): Artwork | null {
  if (pick.kind !== "movie") return null;
  const { slugIndex: slugs, titleIndex: titles } = indexes();
  const filmId =
    (pick.catalog?.type === "movie" ? slugs.get(pick.catalog.slug) : undefined) || titles.get(foldTitle(pick.title));
  if (!filmId) return null;
  const artwork = storedArtwork(filmId).poster;
  if (!artwork || !posterSource(artwork)) return null;
  return artwork;
}
