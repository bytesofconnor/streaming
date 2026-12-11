import Link from "next/link";
import { fromVseePoster } from "@/lib/artwork/resolve";
import type { Artwork } from "@/lib/data/types";
import { PosterArt } from "./Artwork";

export function Poster({
  href,
  title,
  image,
  artwork,
  backdrop,
  meta,
  badge,
}: {
  href: string;
  title: string;
  image?: string | null;
  artwork?: Artwork | null;
  backdrop?: Artwork | null;
  meta?: string;
  badge?: string;
}) {
  const poster = artwork || fromVseePoster(image);
  if (!poster) return null;
  return (
    <Link href={href} className="w-28 shrink-0">
      <div className="relative">
        <PosterArt artwork={poster} backdrop={backdrop} title={title} />
        {badge ? (
          <span className="absolute bottom-1 left-1 right-1 rounded bg-black/75 px-1 py-0.5 text-center text-[10px] text-[#f0b45a]">
            {badge}
          </span>
        ) : null}
      </div>
      <p className="mt-1 line-clamp-2 text-xs leading-snug">{title}</p>
      {meta ? <p className="text-[10px] text-[#b4a898]">{meta}</p> : null}
    </Link>
  );
}

export function Row({ title, href, children }: { title: string; href?: string; children: React.ReactNode }) {
  return (
    <section className="mt-7">
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="font-[family-name:var(--font-fraunces)] text-xl">{title}</h2>
        {href ? (
          <Link href={href} className="text-xs text-[#f0b45a]">
            See all
          </Link>
        ) : null}
      </div>
      <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1">{children}</div>
    </section>
  );
}
