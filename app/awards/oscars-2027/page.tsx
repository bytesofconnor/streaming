import type { Metadata } from "next";
import Link from "next/link";
import { PosterArt } from "@/components/Artwork";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { OscarContenders } from "@/components/OscarContenders";
import { fromVseePoster } from "@/lib/artwork/urls";
import {
  getOscarContenders,
  oscarAsOfLine,
  oscarCategoryGroups,
  oscarContenderRailModel,
  oscarGuideTitle,
  oscarStatus,
  type OscarCategoryFilm,
} from "@/lib/awards/oscar-contenders";

export function generateMetadata(): Metadata {
  const doc = getOscarContenders();
  const status = oscarStatus(doc.status);
  return {
    title: oscarGuideTitle(status),
    description: oscarAsOfLine(status, doc.asOf),
  };
}

function CategoryFilms({ films }: { films: OscarCategoryFilm[] }) {
  return (
    <ul className="mt-4 grid list-none gap-3 lg:grid-cols-2 lg:gap-4">
      {films.map((film) => (
        <li key={film.slug} className="rounded-2xl border border-[#8a7d6c] bg-[#191714] p-4">
          <div className="flex items-start gap-4">
            <Link href={film.href} className="w-16 shrink-0 sm:w-20">
              <PosterArt artwork={fromVseePoster(film.poster)} title={film.title} sizes="80px" />
            </Link>
            <div className="min-w-0 text-base lg:text-lg">
              <Link href={film.href} className="inline-flex min-h-11 items-center underline decoration-[#f0b45a] decoration-2 underline-offset-4">
                {film.title}
              </Link>
              <p className="text-[#d7c4a3]">{[film.year, film.quality].filter(Boolean).join(" · ")}</p>
              {film.sources.length ? (
                <ul className="mt-2 space-y-1">
                  {film.sources.map((signal) => (
                    <li key={`${signal.label}-${signal.href}`}>
                      <a href={signal.href} className="inline-flex min-h-11 items-center underline decoration-[#f0b45a] underline-offset-4">
                        {signal.label}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function OscarPredictionsPage() {
  const doc = getOscarContenders();
  const status = oscarStatus(doc.status);
  const title = oscarGuideTitle(status);
  const rail = oscarContenderRailModel();
  const groups = oscarCategoryGroups();
  const picture = groups.find((group) => group.id === "picture");
  const rest = groups.filter((group) => group.id !== "picture");
  return (
    <div>
      <Breadcrumbs items={[{ href: "/", label: "Home" }, { href: "/awards", label: "Awards" }, { label: title }]} />
      <h1 className="page-title">{title}</h1>
      <p className="lede">{oscarAsOfLine(status, doc.asOf)}</p>
      {rail.items.length ? (
        <div className="mt-8">
          <OscarContenders items={rail.items} asOf={rail.asOf} status={rail.status} seeAllHref={null} showDate={false} heading={picture?.name ?? "Best Picture"}>
            {picture ? <CategoryFilms films={picture.films} /> : null}
          </OscarContenders>
        </div>
      ) : null}
      {rest.map((group) => (
        <section key={group.id} className="mt-10 lg:mt-14" aria-labelledby={`oscar-cat-${group.id}`}>
          <h2 id={`oscar-cat-${group.id}`} className="section-title">{group.name}</h2>
          <CategoryFilms films={group.films} />
        </section>
      ))}
    </div>
  );
}
