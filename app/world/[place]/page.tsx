import Link from "next/link";
import { Suspense } from "react";
import { PosterArt } from "@/components/Artwork";
import { filmMatch, filmsAtPlace, getGraph, storedArtwork } from "@/lib/data/store";

export default function PlacePage({ params }: { params: Promise<{ place: string }> }) {
  return (
    <Suspense fallback={<p className="text-lg text-[#d7c4a3]">Opening the map…</p>}>
      <PlaceBody params={params} />
    </Suspense>
  );
}

async function PlaceBody({ params }: { params: Promise<{ place: string }> }) {
  const { place: placeId } = await params;
  const decoded = decodeURIComponent(placeId);
  const graph = getGraph();
  const place = graph.places.find((item) => item.id === decoded);
  if (!place) return <p>That place isn’t in the map data.</p>;
  const children = graph.places.filter((item) => item.parentId === place.id);
  const rows = filmsAtPlace(place.id);
  rows.sort((a, b) => (filmMatch(b.film.id)?.imdb || 0) - (filmMatch(a.film.id)?.imdb || 0));
  return (
    <div>
      <Link href="/world" className="text-xs text-[#f0b45a]">World</Link>
      <h1 className="font-[family-name:var(--font-fraunces)] text-3xl">{place.name}</h1>
      {place.note ? <p className="mt-1 text-sm text-[#b4a898]">{place.note}</p> : null}
      <p className="text-sm text-[#b4a898]">{rows.length} titles, including the places inside this one</p>
      {children.length > 0 ? (
        <div className="mt-3 flex gap-2 overflow-x-auto">
          {children.map((child) => (
            <Link key={child.id} href={`/world/${child.id}`} className="shrink-0 rounded-full border border-[#2e2a24] px-3 py-1 text-xs">{child.name}</Link>
          ))}
        </div>
      ) : null}
      <ul className="mt-4 space-y-2">
        {rows.slice(0, 60).map(({ film, roles }) => {
          const match = filmMatch(film.id);
          const art = storedArtwork(film.id);
          const href = match?.onVsee && match.slug && match.type ? `/title/${match.type}/${match.slug}` : "/world";
          const eras = graph.eraTags.filter((tag) => tag.titleId === film.id).slice(0, 2);
          return (
            <li key={film.id} className="rounded-2xl border border-[#2e2a24] bg-[#191714] px-3 py-2">
              <Link href={href} className="flex items-center gap-3">
                <span className="w-10 shrink-0">
                  <PosterArt artwork={art.poster} backdrop={art.backdrop} title={film.title} sizes="40px" />
                </span>
                <span className="min-w-0">
                <span className="block">{film.title}{film.year ? ` (${film.year})` : ""}</span>
                <span className="text-xs text-[#b4a898]">
                  {[...roles].map((role) => (role === "setting" ? "Set here" : "Made here")).join(" · ")}
                  {eras.length ? ` · ${eras.map((tag) => graph.eras.find((era) => era.id === tag.eraId)?.name).filter(Boolean).join(", ")}` : ""}
                </span>
                <span className="block text-xs text-[#f0b45a]">
                  {!match?.checked ? "Not checked against vSeeBox" : match.onVsee ? match.quality || "On vSeeBox" : "Not on vSeeBox"}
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
