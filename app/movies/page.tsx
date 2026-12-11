import { Suspense } from "react";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { CatalogGrid } from "@/components/CatalogGrid";
import { DirectorFilter } from "@/components/people/DirectorFilter";
import { TitleCard } from "@/components/title/TitleCard";
import { directorChoices, filmsForDirector } from "@/lib/people/directory";

export default function MoviesPage({ searchParams }: { searchParams: Promise<{ director?: string; sort?: string }> }) {
  return (
    <Suspense fallback={<p className="text-base text-[#d7c4a3]">Opening movies…</p>}>
      <Movies searchParams={searchParams} />
    </Suspense>
  );
}

async function Movies({ searchParams }: { searchParams: Promise<{ director?: string; sort?: string }> }) {
  const { director, sort } = await searchParams;
  const films = director ? filmsForDirector(director, "film") : null;
  return (
    <div>
      <Breadcrumbs items={[{ href: "/", label: "Home" }, { label: "Movies" }]} />
      <h1 className="font-[family-name:var(--font-fraunces)] text-4xl">Movies</h1>
      <DirectorFilter directors={directorChoices()} value={director} />
      {director && films === null ? <p className="mt-4 text-base">That director isn’t in the guide.</p> : null}
      {films && films.length === 0 ? <p className="mt-4 text-base">No vSeeBox films for this director.</p> : null}
      {films && films.length > 0 ? (
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {films.map((card) => (
            <TitleCard key={card.id} card={card} layout="grid" />
          ))}
        </div>
      ) : null}
      {!director ? <CatalogGrid path="titles?type=movie&sort=popular&per_page=48" basePath="/movies" sort={sort} /> : null}
    </div>
  );
}
