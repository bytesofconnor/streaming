import fs from "fs";
import path from "path";

export type TrailerRecord = {
  youtubeId: string;
  source: "wikidata:P1651" | "tmdb:videos";
  checkedAt: string;
  oembedTitle: string;
};

export type TrailersDoc = {
  version: number;
  generatedAt: string;
  notes: string[];
  coverage: {
    titles: number;
    withQid: number;
    withCandidate: number;
    verified: number;
    fromWikidata: number;
    fromTmdb: number;
    tmdbEnabled: boolean;
  };
  trailers: Record<string, TrailerRecord>;
};

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

const empty = (): TrailersDoc => ({
  version: 1,
  generatedAt: "",
  notes: [],
  coverage: { titles: 0, withQid: 0, withCandidate: 0, verified: 0, fromWikidata: 0, fromTmdb: 0, tmdbEnabled: false },
  trailers: {},
});

let cache: TrailersDoc | null = null;

export function isYoutubeId(value: string): boolean {
  return YOUTUBE_ID.test(value);
}

export function getTrailers(): TrailersDoc {
  if (cache) return cache;
  const file = path.join(process.cwd(), "data", "trailers.json");
  if (!fs.existsSync(file)) {
    cache = empty();
    return cache;
  }
  cache = JSON.parse(fs.readFileSync(file, "utf8")) as TrailersDoc;
  return cache;
}

export function trailerForSlug(slug: string): TrailerRecord | null {
  const record = getTrailers().trailers?.[slug];
  if (!record || !isYoutubeId(record.youtubeId)) return null;
  if (record.source !== "wikidata:P1651" && record.source !== "tmdb:videos") return null;
  if (!record.oembedTitle?.trim()) return null;
  return record;
}

/** A plain search URL. This is not a claim that a trailer exists. */
export function trailerSearchUrl(title: string, year: number | null): string {
  const query = [title.trim(), year ? String(year) : "", "trailer"].filter(Boolean).join(" ");
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
}
