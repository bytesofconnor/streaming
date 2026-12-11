import Link from "next/link";
import { Suspense } from "react";
import { fromVseePoster } from "@/lib/artwork/resolve";
import { filmMatch, filmsByEra, getGraph } from "@/lib/data/store";
import type { EraRecord, FilmRecord } from "@/lib/data/types";

export default function EraPage({
  params,
  searchParams,
}: {
  params: Promise<{ era: string }>;
  searchParams: Promise<{ place?: string }>;
}) {
  return (
    <Suspense fallback={<p className="text-base text-[#d7c4a3]">Loading the era…</p>}>
      <EraBody params={params} searchParams={searchParams} />
    </Suspense>
  );
}

function formatYear(year: number) {
  if (year < 0) return `${Math.abs(year)} BCE`;
  return String(year);
}

function eraDates(era: EraRecord) {
  return `${formatYear(era.start)}–${formatYear(era.end)}`;
}

function eraDescription(era: EraRecord) {
  return `A title is listed under ${era.name} only when a Wikidata statement or a Wikipedia category says the story is set in or about that period (${eraDates(era)}). Genre guesses are not used.`;
}

async function EraBody({
  params,
  searchParams,
}: {
  params: Promise<{ era: string }>;
  searchParams: Promise<{ place?: string }>;
}) {
  const { era: eraId } = await params;
  const query = await searchParams;
  const graph = getGraph();
  const era = graph.eras.find((item) => item.id === eraId);
  if (!era) return <p className="text-base">That era isn’t in the timeline.</p>;

  let films = filmsByEra(eraId).filter((film) => {
    const match = filmMatch(film.id);
    return Boolean(match?.onVsee && match.slug && match.type && fromVseePoster(match.poster));
  });
  if (query.place) {
    const placeFilter = query.place;
    const ids = new Set(
      graph.geoTags
        .filter((tag) => tag.placeId === placeFilter || tag.placeId.endsWith(placeFilter))
        .map((tag) => tag.titleId),
    );
    films = films.filter((film) => ids.has(film.id));
  }
  films.sort((a, b) => (b.year ?? -99999) - (a.year ?? -99999) || a.title.localeCompare(b.title));
  const children = graph.eras.filter((item) => item.parentId === eraId && filmsByEra(item.id).length > 0);

  return (
    <div>
      <header>
        <p>
          <Link href="/history" className="text-base text-[#f0b45a] underline-offset-4 hover:underline">
            History
          </Link>
        </p>
        <h1 className="mt-2 font-[family-name:var(--font-fraunces)] text-4xl leading-tight sm:text-5xl">{era.name}</h1>
        <p className="mt-2 text-base text-[#d7c4a3]">{eraDates(era)}</p>
        <p className="mt-4 max-w-2xl text-base leading-relaxed">{eraDescription(era)}</p>
        <p className="mt-3 text-base text-[#d7c4a3]">
          {films.length} verified on vSeeBox
        </p>
      </header>
      {children.length > 0 ? (
        <nav aria-label="Narrower periods" className="mt-4 flex flex-wrap gap-2">
          {children.map((child) => (
            <Link
              key={child.id}
              href={`/history/${child.id}`}
              className="rounded-full border border-[#2e2a24] bg-[#191714] px-3 py-2 text-base"
            >
              {child.name} · {filmsByEra(child.id).length}
            </Link>
          ))}
        </nav>
      ) : null}
      {films.length === 0 ? (
        <p className="mt-6 text-base">No verified titles in this era.</p>
      ) : (
        <ul className="mt-6 grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-8">
          {films.map((film) => (
            <EraCard key={film.id} film={film} />
          ))}
        </ul>
      )}
    </div>
  );
}

function EraCard({ film }: { film: FilmRecord }) {
  const match = filmMatch(film.id);
  const poster = fromVseePoster(match?.poster);
  if (!match?.slug || !match.type || !poster) return null;
  return (
    <li>
      <Link href={`/title/${match.type}/${match.slug}`} className="block">
        <span className="relative block">
          <span className="grid aspect-[2/3] place-items-center overflow-hidden rounded-xl bg-[#241f1a]">
            {/* Catalog posters are served by the image host. The page does not proxy them. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={poster.url} alt="" className="h-full w-full object-contain" />
          </span>
          {match.quality ? (
            <span className="absolute bottom-2 left-2 rounded-full bg-[#f0b45a] px-2.5 py-1 text-base leading-none text-[#1a140c]">
              {match.quality}
            </span>
          ) : null}
        </span>
        <span className="mt-2 block text-base leading-snug">{film.title}</span>
        {film.year ? <span className="mt-1 block text-base text-[#d7c4a3]">{film.year}</span> : null}
      </Link>
    </li>
  );
}
