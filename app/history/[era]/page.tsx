import Link from "next/link";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PosterArt } from "@/components/Artwork";
import { DirectorFilter } from "@/components/people/DirectorFilter";
import { filmMatch, filmsByEra, getGraph, storedArtwork } from "@/lib/data/store";
import { directorBySlug, directorChoices } from "@/lib/people/directory";
import { verifiedById } from "@/lib/title/catalog";

export default function EraPage({
  params,
  searchParams,
}: {
  params: Promise<{ era: string }>;
  searchParams: Promise<{ on?: string; place?: string; director?: string }>;
}) {
  return (
    <Suspense fallback={<p className="text-base text-[#d7c4a3]">Loading the era…</p>}>
      <EraBody params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function EraBody({
  params,
  searchParams,
}: {
  params: Promise<{ era: string }>;
  searchParams: Promise<{ on?: string; place?: string; director?: string }>;
}) {
  const { era: eraId } = await params;
  const query = await searchParams;
  const graph = getGraph();
  const era = graph.eras.find((item) => item.id === eraId);
  if (!era) return <p className="text-base">That era isn’t in the timeline.</p>;
  let films = filmsByEra(eraId);
  if (query.place) {
    const ids = new Set(graph.geoTags.filter((tag) => tag.placeId === query.place || tag.placeId.endsWith(query.place || "")).map((tag) => tag.titleId));
    films = films.filter((film) => ids.has(film.id));
  }
  if (query.on === "1") films = films.filter((film) => filmMatch(film.id)?.onVsee);
  const director = query.director ? directorBySlug(query.director) : undefined;
  if (director) {
    const ids = new Set(director.films);
    films = films.filter((film) => ids.has(film.id) || ids.has(verifiedById(film.id)?.filmId || ""));
  }
  films.sort((a, b) => (filmMatch(b.id)?.imdb || 0) - (filmMatch(a.id)?.imdb || 0));
  const children = graph.eras.filter((item) => item.parentId === eraId);
  const keep = (extra: Record<string, string | undefined>) => {
    const next = new URLSearchParams();
    const merged = { on: query.on, place: query.place, director: query.director, ...extra };
    for (const [key, value] of Object.entries(merged)) if (value) next.set(key, value);
    const value = next.toString();
    return value ? `/history/${eraId}?${value}` : `/history/${eraId}`;
  };
  return (
    <div>
      <Breadcrumbs items={[{ href: "/", label: "Home" }, { href: "/history", label: "History" }, { label: era.name }]} />
      <h1 className="font-[family-name:var(--font-fraunces)] text-4xl">{era.name}</h1>
      <p className="mt-2 text-base text-[#d7c4a3]">{films.length} titles</p>
      <DirectorFilter directors={directorChoices()} value={query.director} />
      {query.director && !director ? <p className="mt-3 text-base">That director isn’t in the guide.</p> : null}
      <div className="mt-4 flex flex-wrap gap-2">
        <Link href={keep({ on: "1" })} className="inline-flex min-h-11 items-center rounded-full border border-[#d7c4a3] px-4 text-base">On vSeeBox</Link>
        <Link href={`/history/${eraId}${query.director ? `?director=${encodeURIComponent(query.director)}` : ""}`} className="inline-flex min-h-11 items-center rounded-full border border-[#d7c4a3] px-4 text-base">All sourced</Link>
      </div>
      {children.length > 0 ? (
        <div className="mt-3 flex gap-2 overflow-x-auto">
          {children.map((child) => (
            <Link key={child.id} href={`/history/${child.id}`} className="inline-flex min-h-11 shrink-0 items-center rounded-full bg-[#191714] px-4 text-base">{child.name}</Link>
          ))}
        </div>
      ) : null}
      <ul className="mt-4 space-y-3">
        {films.slice(0, 60).map((film) => {
          const verified = verifiedById(film.id);
          const match = filmMatch(film.id);
          const art = storedArtwork(verified?.filmId || film.id);
          const places = graph.geoTags.filter((tag) => tag.titleId === film.id).slice(0, 2);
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
                    {match?.imdb ? `IMDb ${match.imdb}` : film.imdbId || "No IMDb id"}
                    {" · "}
                    {!match?.checked ? "Not checked" : match.onVsee ? match.quality || "On vSeeBox" : "Not on vSeeBox"}
                  </p>
                  {places.length ? (
                    <p>
                      {places.map((tag, index) => {
                        const place = graph.places.find((item) => item.id === tag.placeId);
                        if (!place) return null;
                        return (
                          <span key={tag.placeId}>
                            {index > 0 ? " · " : ""}
                            <Link href={`/world/${place.id}`} className="underline decoration-[#f0b45a] underline-offset-4">{place.name}</Link>
                          </span>
                        );
                      })}
                    </p>
                  ) : null}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
