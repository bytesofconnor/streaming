import { TitleCard } from "@/components/title/TitleCard";
import { cardForCatalog } from "@/lib/title/view";
import { listOf, vsee, type TitleCard as LiveCard } from "@/lib/vsee";

export async function CatalogGrid({
  title,
  path,
  empty,
}: {
  title?: string;
  path: string;
  empty?: string;
}) {
  let items: LiveCard[] = [];
  let error = "";
  try {
    items = listOf<LiveCard>(await vsee(path));
  } catch {
    error = "The catalog didn't respond. Try again in a minute.";
  }
  const cards = items.map((item) => cardForCatalog(item)).filter((card) => card !== null);
  return (
    <div>
      {title ? <h1 className="font-[family-name:var(--font-fraunces)] text-3xl">{title}</h1> : null}
      {error ? <p className="mt-4 text-base text-[#d7c4a3]">{error}</p> : null}
      {!error && cards.length === 0 ? <p className="mt-4 text-base text-[#d7c4a3]">{empty || "Nothing in this list."}</p> : null}
      <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {cards.map((card) => (
          <TitleCard key={`${card.path}-${card.id}`} card={card} layout="grid" />
        ))}
      </div>
    </div>
  );
}
