import { Suspense } from "react";
import { AwardsBrowser } from "@/components/AwardsBrowser";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { DirectorFilter } from "@/components/people/DirectorFilter";
import { onBoxAwards, primaryBodyIds } from "@/lib/awards/catalog";
import { filmPreview } from "@/lib/films/preview";
import { directorBySlug, directorChoices } from "@/lib/people/directory";
import { canonicalFilmId } from "@/lib/title/catalog";

export default function AwardsPage({ searchParams }: { searchParams: Promise<{ director?: string }> }) {
  return (
    <Suspense fallback={<p className="text-base text-[#d7c4a3] lg:text-lg">Opening the awards…</p>}>
      <AwardsBody searchParams={searchParams} />
    </Suspense>
  );
}

async function AwardsBody({ searchParams }: { searchParams: Promise<{ director?: string }> }) {
  const { director: slug } = await searchParams;
  const director = slug ? directorBySlug(slug) : undefined;
  const allowed = director
    ? new Set(director.films.flatMap((id) => [id, canonicalFilmId(id)]))
    : null;
  const cards = onBoxAwards()
    .filter((card) => !allowed || allowed.has(card.filmId) || allowed.has(canonicalFilmId(card.filmId)))
    .map((card) => ({ ...card, preview: filmPreview(card.filmId, { quality: card.quality }) }));
  return (
    <div>
      <Breadcrumbs items={[{ href: "/", label: "Home" }, { label: "Awards" }]} />
      <h1 className="page-title">Awards</h1>
      <DirectorFilter directors={directorChoices()} value={slug} className="mt-5 mb-6" />
      {slug && !director ? <p className="mt-3 text-lg">That director isn’t in the guide.</p> : null}
      <AwardsBrowser cards={cards} primaryIds={primaryBodyIds(cards)} />
    </div>
  );
}
