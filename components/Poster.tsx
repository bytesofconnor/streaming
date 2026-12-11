import Link from "next/link";
import { fromVseePoster } from "@/lib/artwork/urls";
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
  return (
    <Link href={href} className="w-28 shrink-0">
      <div className="relative">
        <PosterArt artwork={poster} backdrop={backdrop} title={title} />
        {badge ? (
          <span className="absolute bottom-1 left-1 right-1 rounded bg-[#0e0d0b] px-1 py-1 text-center text-base text-[#f0b45a]">
            {badge}
          </span>
        ) : null}
      </div>
      <p className="mt-1 line-clamp-2 text-base leading-snug">{title}</p>
      {meta ? <p className="text-base text-[#d7c4a3]">{meta}</p> : null}
    </Link>
  );
}

export function Row({ title, href, children }: { title: string; href?: string; children: React.ReactNode }) {
  return (
    <section className="mt-7">
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="font-[family-name:var(--font-fraunces)] text-xl">{title}</h2>
        {href ? (
          <Link href={href} className="text-base text-[#f0b45a]">
            See all
          </Link>
        ) : null}
      </div>
      <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1">{children}</div>
    </section>
  );
}
