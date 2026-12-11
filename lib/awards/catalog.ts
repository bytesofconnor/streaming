import { filmMatch, getAwards, ratingForImdb, storedArtwork } from "../data/store";
import type { TitleRatings } from "../data/types";
import { bodyById, ceremonyStamp, collapseCards, onVseeMatch, prizeLine, type PresentEntry } from "./present";
import type { BrowseCard } from "./browse";

export type ListedAward = BrowseCard & { rating: TitleRatings | null };

/** Award rows that are confirmed on vSeeBox. Off-box and unchecked films are omitted. */
export function onBoxAwards(): ListedAward[] {
  const doc = getAwards();
  const films = new Map(doc.films.map((film) => [film.id, film]));
  const regions = new Map(doc.bodies.map((body) => [body.id, body.region]));
  const verified = doc.entries.filter(
    (entry) => entry.availability === "on-vseebox" && onVseeMatch(filmMatch(entry.filmId)),
  ) as PresentEntry[];
  const cannesWins = new Set(verified.filter((entry) => entry.bodyId === "cannes" && entry.result === "winner").map((entry) => entry.filmId));
  const oscarNoms = new Set(verified.filter((entry) => entry.bodyId === "oscars" && entry.result === "nominee").map((entry) => entry.filmId));
  const both = new Set([...cannesWins].filter((id) => oscarNoms.has(id)));
  const sources = new Map<string, string[]>();
  for (const entry of verified) {
    const key = `${entry.filmId}|${entry.bodyId}|${entry.year}`;
    const list = sources.get(key) || [];
    list.push(entry.source);
    sources.set(key, list);
  }
  return collapseCards(verified, films).map((card) => {
    const film = films.get(card.filmId);
    const match = filmMatch(card.filmId);
    const art = storedArtwork(card.filmId);
    const poster = art.poster?.url || (typeof match?.poster === "string" ? match.poster : null);
    const href = match?.onVsee && match.slug && (match.type === "movie" || match.type === "show")
      ? `/title/${match.type}/${match.slug}`
      : "/awards";
    return {
      key: card.key,
      filmId: card.filmId,
      title: card.title,
      filmYear: card.filmYear,
      ceremonyYear: card.ceremonyYear,
      bodyId: card.bodyId,
      bodyName: bodyById(card.bodyId)?.name || card.bodyName,
      bodyRegion: regions.get(card.bodyId) || "",
      heading: card.heading,
      prizeLabel: prizeLine(bodyById(card.bodyId)?.name || card.bodyName, card.categories),
      ceremonyLabel: ceremonyStamp(card.filmYear, bodyById(card.bodyId)?.name || card.bodyName, card.ceremonyYear, sources.get(card.key) || []),
      categories: card.categories,
      posterUrl: poster,
      href,
      quality: match?.quality || null,
      imdbId: film?.imdbId || null,
      cannesOscar: both.has(card.filmId),
      rating: ratingForImdb(film?.imdbId) || null,
    };
  });
}

export function primaryBodyIds(cards: ListedAward[], limit = 8): string[] {
  const counts = new Map<string, number>();
  for (const card of cards) counts.set(card.bodyId, (counts.get(card.bodyId) || 0) + 1);
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([id]) => id);
}
