import Link from "next/link";
import { Suspense } from "react";
import { PosterArt } from "@/components/Artwork";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { DirectorFilter } from "@/components/people/DirectorFilter";
import { posterSource } from "@/lib/artwork/display";
import { filmMatch, filmsAtPlace, getGraph, storedArtwork } from "@/lib/data/store";
import { directorBySlug, directorChoices } from "@/lib/people/directory";
import { verifiedById } from "@/lib/title/catalog";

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
  const graph = getGraph();
  const place = graph.places.find((item) => item.id === decoded);
  if (!place) return <p className="text-lg">That place isn’t in the map data.</p>;
  const children = graph.places.filter((item) => item.parentId === place.id);
  let rows = filmsAtPlace(place.id);
  const director = directorSlug ? directorBySlug(directorSlug) : undefined;
  if (director) {
    const ids = new Set(director.films);
    rows = rows.filter(({ film }) => ids.has(film.id) || ids.has(verifiedById(film.id)?.filmId || ""));
  }
  rows.sort((a, b) => (filmMatch(b.film.id)?.imdb || 0) - (filmMatch(a.film.id)?.imdb || 0));
  return (
    <div>
      <Breadcrumbs items={[{ href: "/", label: "Home" }, { href: "/world", label: "World" }, { label: place.name }]} />
      <h1 className="page-title">{place.name}</h1>
      {place.note ? <p className="lede">{place.note}</p> : null}
      <p className="lede">{rows.length} titles, including the places inside this one</p>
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
                  <p className="mt-1 text-[#f0b45a]">
                    {!match?.checked ? "Not checked against vSeeBox" : match.onVsee ? match.quality || "On vSeeBox" : "Not on vSeeBox"}
                  </p>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
