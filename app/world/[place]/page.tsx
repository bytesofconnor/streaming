import Link from "next/link";
import { Suspense } from "react";
import { PosterArt } from "@/components/Artwork";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { QualityBadge } from "@/components/QualityBadge";
import { RatingBadges } from "@/components/RatingBadges";
import { DirectorFilter } from "@/components/people/DirectorFilter";
import { posterSource } from "@/lib/artwork/display";
import { onVseeMatch } from "@/lib/awards/present";
import { CountryTitleList, type WorldTitle } from "@/components/WorldBrowser";
import { getAiLabels, getSourcedCountries, mergeCountries, type MergedTitle } from "@/lib/countries";
import { filmMatch, filmsAtPlace, getGraph, ratingForImdb, storedArtwork } from "@/lib/data/store";
import { ratingSortValue } from "@/lib/ratings/format";
import { directorBySlug, directorChoices } from "@/lib/people/directory";
import { pathForVsee, verifiedById } from "@/lib/title/catalog";

function countryTitles(iso: string): { name: string; titles: WorldTitle[] } | null {
  const merged = mergeCountries(getSourcedCountries().titles, getAiLabels().labels || []);
  const name = merged.flatMap((title) => [...title.madeIn, ...title.setIn, ...title.filmedIn]).find((tag) => tag.iso2 === iso)?.name;
  if (!name) return null;
  const titles = merged
    .filter((title) => title.madeIn.some((tag) => tag.iso2 === iso) || title.setIn.some((tag) => tag.iso2 === iso))
    .map((title) => toWorld(title, iso))
    .sort((a, b) => a.title.localeCompare(b.title) || (b.year || 0) - (a.year || 0));
  return { name, titles };
}

function toWorld(title: MergedTitle, iso: string): WorldTitle {
  const verified = verifiedById(title.id);
  return {
    id: title.id,
    type: title.type,
    title: title.title,
    year: title.year,
    path: verified?.path || pathForVsee(title.type === "show" ? "show" : "movie", title.slug),
    poster: title.poster,
    madeIn: title.madeIn.some((tag) => tag.iso2 === iso) ? [iso] : [],
    setIn: title.setIn.some((tag) => tag.iso2 === iso) ? [iso] : [],
    filmedIn: title.filmedIn.some((tag) => tag.iso2 === iso) ? [iso] : [],
    historicalMade: [],
    madeFromText: title.madeFromText,
    setFromText: title.setFromText,
  };
}

export default function PlacePage({
  params,
  searchParams,
}: {
  params: Promise<{ place: string }>;
  searchParams: Promise<{ director?: string }>;
}) {
  return (
    <Suspense fallback={<p className="text-base text-[#d7c4a3] lg:text-lg">Opening the map…</p>}>
      <PlaceBody params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function PlaceBody({
  params,
  searchParams,
}: {
  params: Promise<{ place: string }>;
  searchParams: Promise<{ director?: string }>;
}) {
  const { place: placeId } = await params;
  const { director: directorSlug } = await searchParams;
  const decoded = decodeURIComponent(placeId);
  if (decoded.startsWith("country:")) {
    const country = countryTitles(decoded.slice("country:".length));
    if (!country) return <p className="text-lg">That place isn’t in the map data.</p>;
    return (
      <div>
        <Breadcrumbs items={[{ href: "/", label: "Home" }, { href: "/world", label: "World" }, { label: country.name }]} />
        <h1 className="page-title">{country.name}</h1>
        <p className="lede">{country.titles.length} {country.titles.length === 1 ? "title" : "titles"} on vSeeBox</p>
        <CountryTitleList titles={country.titles} />
      </div>
    );
  }
  const graph = getGraph();
  const place = graph.places.find((item) => item.id === decoded);
  if (!place) return <p className="text-lg">That place isn’t in the map data.</p>;
  const children = graph.places.filter((item) => item.parentId === place.id);
  let rows = filmsAtPlace(place.id).filter(({ film }) => onVseeMatch(filmMatch(film.id)));
  const director = directorSlug ? directorBySlug(directorSlug) : undefined;
  if (director) {
    const ids = new Set(director.films);
    rows = rows.filter(({ film }) => ids.has(film.id) || ids.has(verifiedById(film.id)?.filmId || ""));
  }
  rows.sort((a, b) => {
    const left = ratingSortValue(ratingForImdb(a.film.imdbId), "imdb");
    const right = ratingSortValue(ratingForImdb(b.film.imdbId), "imdb");
    if (left == null && right == null) return a.film.title.localeCompare(b.film.title);
    if (left == null) return 1;
    if (right == null) return -1;
    return right - left;
  });
  return (
    <div>
      <Breadcrumbs items={[{ href: "/", label: "Home" }, { href: "/world", label: "World" }, { label: place.name }]} />
      <h1 className="page-title">{place.name}</h1>
      {place.note ? <p className="lede">{place.note}</p> : null}
      <p className="lede">{rows.length} {rows.length === 1 ? "title" : "titles"} on vSeeBox, including the places inside this one</p>
      <DirectorFilter directors={directorChoices()} value={directorSlug} />
      {directorSlug && !director ? <p className="mt-3 text-lg">That director isn’t in the guide.</p> : null}
      {children.length > 0 ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {children.map((child) => (
            <Link key={child.id} href={`/world/${child.id}`} className="chip">{child.name}</Link>
          ))}
        </div>
      ) : null}
      <ul className="mt-6 grid list-none gap-3 lg:grid-cols-2 lg:gap-4">
        {rows.slice(0, 60).map(({ film, roles }) => {
          const verified = verifiedById(film.id);
          const match = filmMatch(film.id);
          const art = storedArtwork(verified?.filmId || film.id);
          const eras = graph.eraTags.filter((tag) => tag.titleId === film.id).slice(0, 2);
          const title = `${film.title}${film.year ? ` (${film.year})` : ""}`;
          const poster = posterSource(art.poster);
          return (
            <li key={film.id} className="rounded-2xl border border-[#8a7d6c] bg-[#191714] p-4">
              <div className="flex items-start gap-4">
                {poster ? (
                  <span className="w-16 shrink-0 sm:w-20">
                    {verified ? (
                      <Link href={verified.path}>
                        <PosterArt artwork={art.poster} title={film.title} sizes="80px" />
                      </Link>
                    ) : (
                      <PosterArt artwork={art.poster} title={film.title} sizes="80px" />
                    )}
                  </span>
                ) : null}
                <div className="min-w-0 text-base lg:text-lg">
                  {verified ? (
                    <Link href={verified.path} className="underline decoration-[#f0b45a] decoration-2 underline-offset-4">
                      {title}
                    </Link>
                  ) : (
                    <span>{title}</span>
                  )}
                  <p className="mt-1 text-[#d7c4a3]">
                    {[...roles].map((role) => (role === "setting" ? "Set here" : "Made here")).join(" · ")}
                    {eras.length ? " · " : ""}
                    {eras.map((tag, index) => {
                      const era = graph.eras.find((item) => item.id === tag.eraId);
                      if (!era) return null;
                      return (
                        <span key={tag.eraId}>
                          {index > 0 ? ", " : ""}
                          <Link href={`/history/${era.id}`} className="underline decoration-[#f0b45a] underline-offset-4">{era.name}</Link>
                        </span>
                      );
                    })}
                  </p>
                  <RatingBadges rating={ratingForImdb(film.imdbId)} />
                  <QualityBadge quality={match?.quality} />
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
