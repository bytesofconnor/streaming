import type { ScoreRecord, TitleRatings } from "../data/types";

export function imdbLabel(value: number | undefined | null): string | null {
  if (value == null || !Number.isFinite(value) || value < 0 || value > 10) return null;
  return `IMDb ${value.toFixed(1)}`;
}

export function voteLabel(votes: number | undefined | null): string | null {
  if (votes == null || !Number.isInteger(votes) || votes <= 0) return null;
  return `${votes.toLocaleString("en-US")} votes`;
}

/** Rotten Tomatoes is a percent. A 7.9/10 average is not turned into a percent. */
export function rtLabel(value: number | undefined | null): string | null {
  if (value == null || !Number.isInteger(value) || value < 0 || value > 100) return null;
  return `RT ${value}%`;
}

export function metacriticLabel(value: number | undefined | null): string | null {
  if (value == null || !Number.isInteger(value) || value < 0 || value > 100) return null;
  return `MC ${value}`;
}

export type RatingBit = { key: string; text: string };

export function ratingBits(rating: TitleRatings | null | undefined): RatingBit[] {
  if (!rating) return [];
  const bits: RatingBit[] = [];
  const imdb = imdbLabel(rating.imdb?.value);
  if (imdb) bits.push({ key: "imdb", text: imdb });
  const votes = voteLabel(rating.imdb?.votes);
  if (votes) bits.push({ key: "votes", text: votes });
  const rt = rtLabel(rating.rottenTomatoes?.value);
  if (rt) bits.push({ key: "rt", text: rt });
  const mc = metacriticLabel(rating.metacritic?.value);
  if (mc) bits.push({ key: "mc", text: mc });
  return bits;
}

export function ratingSortValue(rating: TitleRatings | undefined, which: "imdb" | "rt"): number | null {
  if (!rating) return null;
  if (which === "imdb") {
    const value = rating.imdb?.value;
    return value != null && value >= 0 && value <= 10 ? value : null;
  }
  const value = rating.rottenTomatoes?.value;
  return value != null && Number.isInteger(value) ? value : null;
}

/** Higher scores first. Titles with no score stay in their original order at the end. */
export function compareByRating(which: "imdb" | "rt") {
  return (a: TitleRatings | undefined, b: TitleRatings | undefined) => {
    const av = ratingSortValue(a, which);
    const bv = ratingSortValue(b, which);
    if (av == null && bv == null) return 0;
    if (av == null) return 1;
    if (bv == null) return -1;
    return bv - av;
  };
}

export function sourceLine(score: ScoreRecord, name: string): string {
  const origin = score.source === "imdb-dataset" ? "IMDb datasets" : score.source === "wikidata" ? "Wikidata" : "OMDb";
  const reviewed = score.reviewedAt ? `, as of ${score.reviewedAt}` : "";
  return `${name} from ${origin}, captured ${score.capturedAt}${reviewed}`;
}
