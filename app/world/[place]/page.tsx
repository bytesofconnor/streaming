import Link from "next/link";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PosterArt } from "@/components/Artwork";
import { DirectorFilter } from "@/components/people/DirectorFilter";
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
    <Suspense fallback={<p className="text-base text-[#d7c4a3]">Opening the map…</p>}>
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
  if (!place) return <p className="text-base">That place isn’t in the map data.</p>;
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
      <h1 className="font-[family-name:var(--font-fraunces)] text-4xl">{place.name}</h1>
      {place.note ? <p className="mt-2 text-base text-[#d7c4a3]">{place.note}</p> : null}
      <p className="text-base text-[#d7c4a3]">{rows.length} titles, including the places inside this one</p>
      <DirectorFilter directors={directorChoices()} value={directorSlug} />
      {directorSlug && !director ? <p className="mt-3 text-base">That director isn’t in the guide.</p> : null}
      {children.length > 0 ? (
        <div className="mt-3 flex gap-2 overflow-x-auto">
          {children.map((child) => (
            <Link key={child.id} href={`/world/${child.id}`} className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-[#d7c4a3] px-4 text-base">{child.name}</Link>
          ))}
        </div>
      ) : null}
      <ul className="mt-4 space-y-3">
        {rows.slice(0, 60).map(({ film, roles }) => {
          const verified = verifiedById(film.id);
          const match = filmMatch(film.id);
          const art = storedArtwork(verified?.filmId || film.id);
          const eras = graph.eraTags.filter((tag) => tag.titleId === film.id).slice(0, 2);
          return (
            <li key={film.id} className="rounded-2xl border border-[#2e2a24] bg-[#191714] px-3 py-3">
              <div className="flex items-center gap-3">
                <span className="w-14 shrink-0">
                  <PosterArt artwork={art.poster} backdrop={art.backdrop} title={film.title} sizes="56px" />
                </span>
                <div className="min-w-0 text-base">
                  {verified ? (
                    <Link href={verified.path} className="underline decoration-[#f0b45a] underline-offset-4">
                      {film.title}{film.year ? ` (${film.year})` : ""}
                    </Link>
                  ) : (
                    <span>{film.title}{film.year ? ` (${film.year})` : ""}</span>
                  )}
                  <p className="text-[#d7c4a3]">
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
                  <p className="text-[#f0b45a]">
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
