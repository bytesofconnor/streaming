import { Poster } from "@/components/Poster";
import { listOf, vsee, type TitleCard } from "@/lib/vsee";

export async function CatalogGrid({
  title,
  path,
  empty,
}: {
  title: string;
  path: string;
  empty?: string;
}) {
  let items: TitleCard[] = [];
  let error = "";
  try {
    items = listOf<TitleCard>(await vsee(path));
  } catch {
    error = "The catalog didn't respond. Try again in a minute.";
  }
  return (
    <div>
      <h1 className="font-[family-name:var(--font-fraunces)] text-3xl">{title}</h1>
      {error ? <p className="mt-4 text-sm text-[#b4a898]">{error}</p> : null}
      {!error && items.length === 0 ? <p className="mt-4 text-sm text-[#b4a898]">{empty || "Nothing in this list."}</p> : null}
      <div className="mt-4 grid grid-cols-3 gap-3">
        {items.filter((item) => item.poster).map((item) => (
          <Poster
            key={`${item.type}-${item.slug}`}
            href={`/title/${item.type}/${item.slug}`}
            title={item.title}
            image={item.poster}
            meta={[item.year, item.quality].filter(Boolean).join(" · ")}
          />
        ))}
      </div>
    </div>
  );
}
