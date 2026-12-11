import Link from "next/link";
import type { Artwork } from "@/lib/data/types";
import { posterSource } from "@/lib/artwork/display";
import { PosterArt } from "./Artwork";

export function MediaRow({
  href,
  title,
  meta,
  detail,
  artwork,
}: {
  href: string;
  title: string;
  meta?: React.ReactNode;
  detail?: React.ReactNode;
  artwork?: Artwork | null;
}) {
  const poster = posterSource(artwork);
  return (
    <li className="min-w-0">
      <Link href={href} className="card-link flex min-h-16 items-start gap-4 rounded-2xl border border-[#8a7d6c] bg-[#191714] p-3 lg:gap-5 lg:p-4">
        {poster ? (
          <span className="w-16 shrink-0 overflow-hidden rounded-xl sm:w-20 lg:w-24">
            <PosterArt artwork={artwork} title={title} sizes="(min-width: 1024px) 96px, 80px" zoom />
          </span>
        ) : null}
        <span className="wrap flex-1 py-0.5">
          <span className="block text-base font-medium leading-snug lg:text-xl">{title}</span>
          {meta ? <span className="mt-1 block text-base leading-snug text-[#d7c4a3] lg:text-lg">{meta}</span> : null}
          {detail ? <span className="mt-1 block text-base leading-snug text-[#f0b45a] lg:text-lg">{detail}</span> : null}
        </span>
      </Link>
    </li>
  );
}
