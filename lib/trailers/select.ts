/** Ranking for official trailers. Ids are never invented here. */

export const ENGLISH_LANGUAGE_QID = "Q1860";

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

export type TrailerCandidate = {
  youtubeId: string;
  /** A qualifier names this video as a trailer. */
  trailer: boolean;
  languageQids: string[];
  rank: "preferred" | "normal";
  order: number;
};

/**
 * Prefer a statement marked as a trailer, then one in the title's original
 * language or English. Preferred rank only breaks a tie. Deprecated rows
 * never reach this list.
 */
export function rankTrailerCandidates(candidates: TrailerCandidate[], originalLanguageQids: string[]): TrailerCandidate[] {
  const original = new Set(originalLanguageQids);
  const best = new Map<string, TrailerCandidate>();
  for (const candidate of candidates) {
    if (!YOUTUBE_ID.test(candidate.youtubeId)) continue;
    const prev = best.get(candidate.youtubeId);
    if (!prev || better(candidate, prev, original)) best.set(candidate.youtubeId, candidate);
  }
  return [...best.values()].sort((a, b) => {
    const delta = score(b, original) - score(a, original);
    if (delta !== 0) return delta;
    return a.order - b.order;
  });
}

function better(candidate: TrailerCandidate, prev: TrailerCandidate, original: Set<string>): boolean {
  const delta = score(candidate, original) - score(prev, original);
  if (delta !== 0) return delta > 0;
  return candidate.order < prev.order;
}

function score(candidate: TrailerCandidate, original: Set<string>): number {
  const language = candidate.languageQids.some((qid) => qid === ENGLISH_LANGUAGE_QID || original.has(qid));
  return (candidate.trailer ? 100 : 0) + (language ? 40 : 0) + (candidate.rank === "preferred" ? 10 : 0);
}

export type TmdbVideo = {
  key?: string;
  site?: string;
  type?: string;
  official?: boolean;
  iso_639_1?: string | null;
};

/**
 * A public oEmbed title can still be the wrong kind of video.
 * Film-name titles stay. A title that says it is a full movie or a song,
 * and does not call itself a trailer, does not.
 */
export function usableOembedTitle(title: string): boolean {
  if (/trailer|teaser|preview|трейлер|bande[- ]annonce|tráiler|vorschau/i.test(title)) return true;
  if (/full movie|fullhd|\bost\b|soundtrack/i.test(title)) return false;
  return true;
}

/** Official YouTube trailers only, original language or English first. */
export function rankTmdbTrailers(videos: TmdbVideo[], originalLanguageCodes: string[]): string[] {
  const original = new Set(originalLanguageCodes.map((code) => code.toLowerCase()).filter(Boolean));
  const best = new Map<string, { id: string; score: number; order: number }>();
  videos.forEach((video, order) => {
    if (video.official !== true || video.site !== "YouTube" || video.type !== "Trailer") return;
    if (!video.key || !YOUTUBE_ID.test(video.key)) return;
    const lang = (video.iso_639_1 || "").toLowerCase();
    const row = { id: video.key, score: lang === "en" || original.has(lang) ? 40 : 0, order };
    const prev = best.get(row.id);
    if (!prev || row.score > prev.score || (row.score === prev.score && row.order < prev.order)) best.set(row.id, row);
  });
  return [...best.values()].sort((a, b) => b.score - a.score || a.order - b.order).map((row) => row.id);
}
