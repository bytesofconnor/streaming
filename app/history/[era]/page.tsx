import Link from "next/link";
import { Suspense } from "react";
import { PosterArt } from "@/components/Artwork";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { DirectorFilter } from "@/components/people/DirectorFilter";
import { posterSource } from "@/lib/artwork/display";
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
    <Suspense fallback={<p className="text-base text-[#d7c4a3] lg:text-lg">Loading the era…</p>}>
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
  if (!era) return <p className="text-lg">That era isn’t in the timeline.</p>;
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
      <h1 className="page-title">{era.name}</h1>
      <p className="lede">{films.length} titles</p>
      <DirectorFilter directors={directorChoices()} value={query.director} />
      {query.director && !director ? <p className="mt-3 text-lg">That director isn’t in the guide.</p> : null}
      <div className="mt-4 flex flex-wrap gap-2">
        <Link href={keep({ on: "1" })} className="chip" aria-current={query.on === "1" ? "page" : undefined}>On vSeeBox</Link>
        <Link href={keep({ on: undefined })} className="chip" aria-current={query.on === "1" ? undefined : "page"}>All sourced</Link>
      </div>
      {children.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {children.map((child) => (
            <Link key={child.id} href={`/history/${child.id}`} className="chip">{child.name}</Link>
          ))}
        </div>
      ) : null}
      <ul className="mt-6 grid list-none gap-3 lg:grid-cols-2 lg:gap-4">
        {films.slice(0, 60).map((film) => {
          const verified = verifiedById(film.id);
          const match = filmMatch(film.id);
          const art = storedArtwork(verified?.filmId || film.id);
          const places = graph.geoTags.filter((tag) => tag.titleId === film.id).slice(0, 2);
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
                    {match?.imdb ? `IMDb ${match.imdb}` : film.imdbId || "No IMDb id"}
                    {" · "}
                    {!match?.checked ? "Not checked" : match.onVsee ? match.quality || "On vSeeBox" : "Not on vSeeBox"}
                  </p>
                  {places.length ? (
                    <p className="mt-1">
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
