import Link from "next/link";
import { Suspense } from "react";
import { PosterArt } from "@/components/Artwork";
import { filmMatch, filmsByEra, getGraph, storedArtwork } from "@/lib/data/store";

export default function EraPage({
  params,
  searchParams,
}: {
  params: Promise<{ era: string }>;
  searchParams: Promise<{ on?: string; place?: string }>;
}) {
  return (
    <Suspense fallback={<p className="text-sm text-[#b4a898]">Loading the era…</p>}>
      <EraBody params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function EraBody({
  params,
  searchParams,
}: {
  params: Promise<{ era: string }>;
  searchParams: Promise<{ on?: string; place?: string }>;
}) {
  const { era: eraId } = await params;
  const query = await searchParams;
  const graph = getGraph();
  const era = graph.eras.find((item) => item.id === eraId);
  if (!era) return <p>That era isn’t in the timeline.</p>;
  let films = filmsByEra(eraId);
  const placeFilter = query.place;
  if (placeFilter) {
    const ids = new Set(graph.geoTags.filter((tag) => tag.placeId === placeFilter || tag.placeId.endsWith(placeFilter)).map((tag) => tag.titleId));
    films = films.filter((film) => ids.has(film.id));
  }
  if (query.on === "1") {
    films = films.filter((film) => filmMatch(film.id)?.onVsee);
  }
  films.sort((a, b) => (filmMatch(b.id)?.imdb || 0) - (filmMatch(a.id)?.imdb || 0));
  const children = graph.eras.filter((item) => item.parentId === eraId);
  return (
    <div>
      <Link href="/history" className="text-xs text-[#f0b45a]">History</Link>
      <h1 className="font-[family-name:var(--font-fraunces)] text-3xl">{era.name}</h1>
      <p className="text-sm text-[#b4a898]">{films.length} titles</p>
      <div className="mt-3 flex gap-2">
        <Link href={`/history/${eraId}?on=1`} className="rounded-full border border-[#2e2a24] px-3 py-1 text-xs">On vSeeBox</Link>
        <Link href={`/history/${eraId}`} className="rounded-full border border-[#2e2a24] px-3 py-1 text-xs">All sourced</Link>
      </div>
      {children.length > 0 ? (
        <div className="mt-3 flex gap-2 overflow-x-auto">
          {children.map((child) => (
            <Link key={child.id} href={`/history/${child.id}`} className="shrink-0 rounded-full bg-[#191714] px-3 py-1 text-xs">{child.name}</Link>
          ))}
        </div>
      ) : null}
      <ul className="mt-4 space-y-2">
        {films.slice(0, 60).map((film) => {
          const match = filmMatch(film.id);
          const art = storedArtwork(film.id);
          const href = match?.onVsee && match.slug && match.type ? `/title/${match.type}/${match.slug}` : `/history/${eraId}`;
          return (
            <li key={film.id} className="rounded-2xl border border-[#2e2a24] bg-[#191714] px-3 py-2">
              <Link href={href} className="flex items-center gap-3">
                <span className="w-10 shrink-0">
                  <PosterArt artwork={art.poster} backdrop={art.backdrop} title={film.title} sizes="40px" />
                </span>
                <span className="min-w-0">
                <span className="block">{film.title}{film.year ? ` (${film.year})` : ""}</span>
                <span className="text-xs text-[#b4a898]">
                  {match?.imdb ? `IMDb ${match.imdb}` : film.imdbId || "No IMDb id"}
                  {" · "}
                  {!match?.checked ? "Not checked" : match.onVsee ? match.quality || "On vSeeBox" : "Not on vSeeBox"}
                </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
