import type { TitleRatings } from "@/lib/data/types";
import { ratingBits, sourceLine } from "@/lib/ratings/format";

export function RatingBadges({ rating }: { rating?: TitleRatings | null }) {
  const bits = ratingBits(rating);
  if (bits.length === 0) return null;
  return (
    <p className="text-base leading-snug text-[#f6f1e7]">
      {bits.map((bit, index) => (
        <span key={bit.key}>
          {index > 0 ? " · " : ""}
          {bit.text}
        </span>
      ))}
    </p>
  );
}

export function RatingSources({ rating }: { rating?: TitleRatings | null }) {
  if (!rating) return null;
  const lines = [
    rating.imdb ? sourceLine(rating.imdb, "IMDb rating") : "",
    rating.rottenTomatoes ? sourceLine(rating.rottenTomatoes, "Rotten Tomatoes") : "",
    rating.metacritic ? sourceLine(rating.metacritic, "Metacritic") : "",
  ].filter(Boolean);
  if (lines.length === 0) return null;
  return (
    <ul className="mt-2 space-y-1 text-base text-[#d7c4a3]">
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );
}
