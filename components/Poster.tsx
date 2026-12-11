import Link from "next/link";
import { posterSource } from "@/lib/artwork/display";
import { fromVseePoster } from "@/lib/artwork/urls";
import type { Artwork } from "@/lib/data/types";
import { PosterArt } from "./Artwork";

export function Poster({
  href,
  title,
  image,
  artwork,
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
  if (!posterSource(poster)) {
    return (
      <Link href={href} className="flex w-56 shrink-0 flex-col justify-between rounded-2xl border border-[#8a7d6c] bg-[#191714] p-4 lg:w-72">
        <p className="wrap text-base leading-snug lg:text-lg">{title}</p>
        {meta ? <p className="wrap mt-3 text-base leading-snug text-[#d7c4a3] lg:text-lg">{meta}</p> : null}
        {badge ? <p className="wrap mt-3 text-base leading-snug text-[#f0b45a]">{badge}</p> : null}
      </Link>
    );
  }
  return (
    <Link href={href} className="w-36 shrink-0 sm:w-44 lg:w-52 xl:w-60">
      <PosterArt artwork={poster} title={title} sizes="(min-width: 1280px) 240px, (min-width: 1024px) 208px, 144px" />
      {badge ? <p className="wrap mt-2 rounded-md bg-[#1a140c] px-2 py-1 text-center text-base leading-snug text-[#f0b45a]">{badge}</p> : null}
      <p className="wrap mt-2 text-base leading-snug lg:text-lg">{title}</p>
      {meta ? <p className="wrap mt-1 text-base leading-snug text-[#d7c4a3] lg:text-lg">{meta}</p> : null}
    </Link>
  );
}

export function Row({ title, href, children }: { title: string; href?: string; children: React.ReactNode }) {
  return (
    <section className="mt-10 lg:mt-14">
      <div className="mb-3 flex items-end justify-between gap-4">
        <h2 className="section-title">{title}</h2>
        {href ? (
          <Link href={href} className="inline-flex min-h-11 items-center text-base text-[#f0b45a] underline decoration-2 underline-offset-4 lg:text-lg">
            See all
          </Link>
        ) : null}
      </div>
      <div className="-mx-4 flex gap-4 overflow-x-auto px-4 py-3 sm:-mx-6 sm:px-6 lg:mx-0 lg:gap-5 lg:px-1">{children}</div>
    </section>
  );
}
