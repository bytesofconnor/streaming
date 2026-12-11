import type { TitleRatings } from "@/lib/data/types";
import { imdbLabel, metacriticLabel, rtLabel, voteLabel } from "@/lib/ratings/format";

export function RatingChips({ rating, votes = false }: { rating?: TitleRatings | null; votes?: boolean }) {
  const bits = [
    imdbLabel(rating?.imdb?.value),
    votes ? voteLabel(rating?.imdb?.votes) : null,
    rtLabel(rating?.rottenTomatoes?.value),
    metacriticLabel(rating?.metacritic?.value),
  ].filter((bit): bit is string => Boolean(bit));
  if (bits.length === 0) return null;
  return (
    <span className="inline-flex w-fit flex-wrap gap-1.5">
      {bits.map((bit) => (
        <span key={bit} className="inline-flex items-center rounded-full border border-[#8a7d6c] px-2 py-0.5 text-base leading-snug text-[#d7c4a3]">
          {bit}
        </span>
      ))}
    </span>
  );
}
