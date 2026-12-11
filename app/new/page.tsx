import { Suspense } from "react";
import { connection } from "next/server";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { SortLinks } from "@/components/SortLinks";
import { WatchCard } from "@/components/WatchCard";
import { getReleases, ratingForImdb } from "@/lib/data/store";
import { compareByRating } from "@/lib/ratings/format";
import { releasePreview } from "@/lib/films/preview";
import { currentReleases, releasedLabel } from "@/lib/releases/select";

export default function NewReleasesPage({
  searchParams,
}: {
  searchParams: Promise<{ sort?: string }>;
}) {
  return (
    <Suspense fallback={<p className="text-base text-[#f6f1e7]">Opening new releases…</p>}>
      <NewBody searchParams={searchParams} />
    </Suspense>
  );
}

async function NewBody({
  searchParams,
}: {
  searchParams: Promise<{ sort?: string }>;
}) {
  await connection();
  const { sort } = await searchParams;
  const current = sort === "imdb" || sort === "rt" ? sort : "newest";
  const titles = currentReleases(getReleases().titles);
  const ranked = titles.map((title) => ({ title, rating: ratingForImdb(title.imdbId) }));
  if (current === "imdb" || current === "rt") {
    const compare = compareByRating(current === "imdb" ? "imdb" : "rt");
    ranked.sort((a, b) => compare(a.rating, b.rating));
  }
  return (
    <div>
      <Breadcrumbs items={[{ href: "/", label: "Home" }, { label: "New releases" }]} />
      <h1 className="page-title">New releases</h1>
      <p className="lede">
        On vSeeBox, with a publication date in the last 12 months. Newest first. A missing date stays off this list.
      </p>
      <SortLinks
        current={current}
        options={[
          { id: "newest", href: "/new", label: "Release date" },
          { id: "imdb", href: "/new?sort=imdb", label: "IMDb" },
          { id: "rt", href: "/new?sort=rt", label: "Rotten Tomatoes" },
        ]}
      />
      {ranked.length === 0 ? <p className="mt-4 text-base text-[#d7c4a3]">No dated releases in the last 12 months.</p> : null}
      <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {ranked.map(({ title, rating }) => (
          <li key={`${title.type}-${title.slug}`}>
            <WatchCard
              href={title.type === "show" ? `/show/${title.slug}` : `/film/${title.slug}`}
              title={title.title}
              poster={title.poster}
              lines={[releasedLabel(title.releaseDate, title.precision) || ""].filter(Boolean)}
              rating={rating}
              quality={title.quality}
              preview={releasePreview(title)}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
