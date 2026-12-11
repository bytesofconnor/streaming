import Link from "next/link";
import { fromVseePoster } from "@/lib/artwork/urls";
import type { Artwork, TitleRatings } from "@/lib/data/types";
import { PosterArt } from "./Artwork";
import { QualityBadge } from "./QualityBadge";
import { RatingBadges } from "./RatingBadges";

export function WatchCard({
  href,
  title,
  poster,
  artwork,
  backdrop,
  lines,
  rating,
  quality,
  layout = "row",
}: {
  href: string;
  title: string;
  poster?: string | null;
  artwork?: Artwork | null;
  backdrop?: Artwork | null;
  lines?: string[];
  rating?: TitleRatings | null;
  quality?: string | null;
  layout?: "row" | "rail";
}) {
  const art = artwork || fromVseePoster(poster);
  const copy = (
    <>
      <p className="text-base font-semibold leading-snug">{title}</p>
      {(lines || []).filter(Boolean).map((line) => (
        <p key={line} className="text-base leading-snug text-[#f6f1e7]">
          {line}
        </p>
      ))}
      <RatingBadges rating={rating} />
      <QualityBadge quality={quality} />
    </>
  );
  if (layout === "rail") {
    return (
      <Link href={href} className="flex w-64 shrink-0 flex-col gap-2">
        <PosterArt artwork={art} backdrop={backdrop} title={title} sizes="256px" />
        {copy}
      </Link>
    );
  }
  return (
    <Link href={href} className="flex gap-3 rounded-2xl border border-[#2e2a24] bg-[#191714] p-3">
      <span className="w-24 shrink-0">
        <PosterArt artwork={art} backdrop={backdrop} title={title} sizes="96px" />
      </span>
      <span className="flex min-w-0 flex-col gap-1">{copy}</span>
    </Link>
  );
}
