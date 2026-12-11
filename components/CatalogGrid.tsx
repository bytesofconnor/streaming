import { SortLinks } from "@/components/SortLinks";
import { TitleCard } from "@/components/title/TitleCard";
import { ratingForImdb } from "@/lib/data/store";
import { compareByRating } from "@/lib/ratings/format";
import { cardForCatalog } from "@/lib/title/view";
import { listOf, vsee, type TitleCard as LiveCard } from "@/lib/vsee";

function imdbOf(item: LiveCard) {
  return item.links?.imdb?.match(/tt\d+/)?.[0] || null;
}

export async function CatalogGrid({
  title,
  path,
  basePath,
  sort = "popular",
  empty,
}: {
  title?: string;
  path: string;
  basePath?: string;
  sort?: string;
  empty?: string;
}) {
  let items: LiveCard[] = [];
  let error = "";
  try {
    items = listOf<LiveCard>(await vsee(path));
  } catch {
    error = "The catalog didn't respond. Try again in a minute.";
  }
  const ranked = items.map((item) => ({ item, rating: ratingForImdb(imdbOf(item)) }));
  if (sort === "imdb" || sort === "rt") {
    const compare = compareByRating(sort === "imdb" ? "imdb" : "rt");
    ranked.sort((a, b) => compare(a.rating, b.rating));
  }
  const cards = ranked.map(({ item }) => cardForCatalog(item)).filter((card) => card !== null);
  const current = sort === "imdb" || sort === "rt" ? sort : "popular";
  return (
    <div>
      {title ? <h1 className="page-title">{title}</h1> : null}
      {basePath ? (
        <>
          <SortLinks
            current={current}
            options={[
              { id: "popular", href: basePath, label: "Popular" },
              { id: "imdb", href: `${basePath}?sort=imdb`, label: "IMDb" },
              { id: "rt", href: `${basePath}?sort=rt`, label: "Rotten Tomatoes" },
            ]}
          />
          <p className="text-base text-[#d7c4a3] lg:text-lg">IMDb and Rotten Tomatoes sort this page by scores stored from IMDb and Wikidata.</p>
        </>
      ) : null}
      {error ? <p className="mt-4 text-base text-[#d7c4a3] lg:text-lg">{error}</p> : null}
      {!error && cards.length === 0 ? <p className="mt-4 text-base text-[#d7c4a3] lg:text-lg">{empty || "Nothing in this list."}</p> : null}
      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 lg:gap-6">
        {cards.map((card) => (
          <TitleCard key={`${card.path}-${card.id}`} card={card} layout="grid" />
        ))}
      </div>
    </div>
  );
}
