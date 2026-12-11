import Link from "next/link";
import { Suspense } from "react";
import { fromVseePoster } from "@/lib/artwork/resolve";
import { filmMatch, filmsAtPlace, getGraph } from "@/lib/data/store";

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
  const children = graph.places.filter((item) => item.parentId === place.id && filmsAtPlace(item.id).length > 0);
  const rows = filmsAtPlace(place.id).filter(({ film }) => {
    const match = filmMatch(film.id);
    return Boolean(match?.onVsee && match.slug && match.type && fromVseePoster(match.poster));
  });
  rows.sort((a, b) => (filmMatch(b.film.id)?.imdb || 0) - (filmMatch(a.film.id)?.imdb || 0));
  return (
    <div>
      <Link href="/world" className="text-xs text-[#f0b45a]">World</Link>
      <h1 className="font-[family-name:var(--font-fraunces)] text-3xl">{place.name}</h1>
      {place.note ? <p className="mt-1 text-sm text-[#b4a898]">{place.note}</p> : null}
      <p className="text-sm text-[#b4a898]">{rows.length} verified, including the places inside this one</p>
      {children.length > 0 ? (
        <div className="mt-3 flex gap-2 overflow-x-auto">
          {children.map((child) => (
            <Link key={child.id} href={`/world/${child.id}`} className="shrink-0 rounded-full border border-[#2e2a24] px-3 py-1 text-xs">{child.name} · {filmsAtPlace(child.id).length}</Link>
          ))}
        </div>
      ) : null}
      <ul className="mt-4 space-y-2">
        {rows.slice(0, 60).map(({ film, roles }) => {
          const match = filmMatch(film.id);
          const poster = fromVseePoster(match?.poster);
          if (!match?.slug || !match.type || !poster) return null;
          const eras = graph.eraTags.filter((tag) => tag.titleId === film.id).slice(0, 2);
          const meta = [
            [...roles].map((role) => (role === "setting" ? "Set here" : "Made here")).join(" · "),
            eras.map((tag) => graph.eras.find((era) => era.id === tag.eraId)?.name).filter(Boolean).join(", "),
            match.quality,
          ].filter(Boolean).join(" · ");
          return (
            <li key={film.id} className="rounded-2xl border border-[#2e2a24] bg-[#191714] px-3 py-2">
              <Link href={`/title/${match.type}/${match.slug}`} className="flex items-center gap-3">
                <span className="grid aspect-[2/3] w-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-[#241f1a]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={poster.url} alt="" className="h-full w-full object-contain" />
                </span>
                <span className="min-w-0">
                <span className="block">{film.title}{film.year ? ` (${film.year})` : ""}</span>
                {meta ? <span className="text-xs text-[#b4a898]">{meta}</span> : null}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
