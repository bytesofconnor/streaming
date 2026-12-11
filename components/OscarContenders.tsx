import type { ReactNode } from "react";
import { useId } from "react";
import Link from "next/link";
import { PosterArt } from "@/components/Artwork";
import { fromVseePoster } from "@/lib/artwork/urls";
import { oscarAsOfLine, oscarGuideTitle, type OscarContenderItem } from "@/lib/awards/oscar-contenders";

export type { OscarContenderItem } from "@/lib/awards/oscar-contenders";

export function OscarContenders({
  items,
  asOf,
  status = "contenders",
  seeAllHref = "/awards/oscars-2027",
  heading,
  showDate = true,
  children,
}: {
  items: OscarContenderItem[];
  asOf: string;
  status?: "contenders" | "nominees";
  seeAllHref?: string | null;
  heading?: string;
  showDate?: boolean;
  children?: ReactNode;
}) {
  const headingId = useId();
  if (items.length === 0) return null;
  const title = heading ?? oscarGuideTitle(status);
  return (
    <section aria-labelledby={headingId}>
      <div className="mb-3 flex items-end justify-between gap-4">
        <h2 id={headingId} className="section-title">{title}</h2>
        {seeAllHref ? (
          <Link href={seeAllHref} className="inline-flex min-h-11 shrink-0 items-center text-base text-[#f0b45a] underline decoration-2 underline-offset-4 lg:text-lg">
            See all
          </Link>
        ) : null}
      </div>
      {showDate ? <p className="mb-3 max-w-3xl text-base text-[#d7c4a3] lg:text-lg">{oscarAsOfLine(status, asOf)}</p> : null}
      <ul className="-mx-4 flex list-none gap-4 overflow-x-auto px-4 py-3 sm:-mx-6 sm:px-6 lg:mx-0 lg:gap-5 lg:px-1">
        {items.map((item) => (
          <li key={item.slug} className="w-36 shrink-0 sm:w-44 lg:w-52">
            <Link href={item.href} className="block rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f0b45a]">
              <PosterArt artwork={fromVseePoster(item.poster)} title={item.title} sizes="(min-width: 1024px) 208px, 144px" />
              <p className="mt-2 text-base leading-snug lg:text-lg">{item.title}</p>
              <p className="text-base text-[#d7c4a3] lg:text-lg">{[item.year, item.quality].filter(Boolean).join(" · ")}</p>
              {item.signals.length ? <p className="mt-1 text-base leading-snug text-[#d7c4a3] lg:text-lg">{item.signals.join(" · ")}</p> : null}
            </Link>
          </li>
        ))}
      </ul>
      {children}
    </section>
  );
}
