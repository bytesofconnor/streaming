import Link from "next/link";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { Portrait } from "@/components/people/Portrait";
import { TitleCard } from "@/components/title/TitleCard";
import { directorIndex } from "@/lib/people/directory";

export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ sort?: string; country?: string; era?: string; award?: string }>;
}) {
  return (
    <Suspense fallback={<p className="text-base text-[#d7c4a3]">Opening directors…</p>}>
      <Directors searchParams={searchParams} />
    </Suspense>
  );
}

async function Directors({
  searchParams,
}: {
  searchParams: Promise<{ sort?: string; country?: string; era?: string; award?: string }>;
}) {
  const params = await searchParams;
  const index = directorIndex(params);
  const query = (sort: string) => {
    const next = new URLSearchParams();
    if (sort !== "films") next.set("sort", sort);
    if (params.country) next.set("country", params.country);
    if (params.era) next.set("era", params.era);
    if (params.award) next.set("award", params.award);
    const value = next.toString();
    return value ? `/directors?${value}` : "/directors";
  };
  const sorts = [
    { id: "films", label: "Most films" },
    { id: "name", label: "A–Z" },
    { id: "awards", label: "Most awarded" },
  ];
  return (
    <div>
      <Breadcrumbs items={[{ href: "/", label: "Home" }, { label: "Directors" }]} />
      <h1 className="font-[family-name:var(--font-fraunces)] text-4xl leading-tight sm:text-5xl">Directors</h1>
      <p className="mt-2 text-base text-[#d7c4a3]">Directors with at least one film on vSeeBox.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {sorts.map((sort) => (
          <Link
            key={sort.id}
            href={query(sort.id)}
            aria-current={index.sort === sort.id ? "true" : undefined}
            className={`inline-flex min-h-11 items-center rounded-full border px-4 text-base ${index.sort === sort.id ? "border-[#f0b45a] bg-[#f0b45a] text-[#1a140c]" : "border-[#d7c4a3]"}`}
          >
            {sort.label}
          </Link>
        ))}
      </div>
      <form method="get" action="/directors" className="mt-4 grid gap-3 sm:grid-cols-3">
        {index.sort !== "films" ? <input type="hidden" name="sort" value={index.sort} /> : null}
        <label className="text-base">
          Country
          <select name="country" defaultValue={params.country || ""} className="mt-1 w-full min-h-11 rounded-2xl border border-[#d7c4a3] bg-[#0e0d0b] px-3 text-base">
            <option value="">Any country</option>
            {index.countries.map((country) => (
              <option key={country.id} value={country.id}>
                {country.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-base">
          Era
          <select name="era" defaultValue={params.era || ""} className="mt-1 w-full min-h-11 rounded-2xl border border-[#d7c4a3] bg-[#0e0d0b] px-3 text-base">
            <option value="">Any era</option>
            {index.eras.map((era) => (
              <option key={era.id} value={era.id}>
                {era.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-base">
          Award winners
          <select name="award" defaultValue={params.award || ""} className="mt-1 w-full min-h-11 rounded-2xl border border-[#d7c4a3] bg-[#0e0d0b] px-3 text-base">
            <option value="">Any award</option>
            {index.awards.map((award) => (
              <option key={award.id} value={award.id}>
                {award.name} winners
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="min-h-11 rounded-full bg-[#f0b45a] px-4 text-base text-[#1a140c] sm:col-span-3 sm:w-fit">
          Apply filters
        </button>
      </form>
      {index.letters.length ? (
        <nav aria-label="Alphabetical" className="mt-4">
          <ol className="flex gap-2 overflow-x-auto pb-2">
            {index.letters.map((group) => (
              <li key={group.letter}>
                <a href={`#directors-${group.letter}`} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-[#d7c4a3] text-base">
                  {group.letter}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      ) : (
        <p className="mt-6 text-base">
          No directors match these filters. <Link href="/directors" className="underline decoration-[#f0b45a] underline-offset-4">Clear filters</Link>
        </p>
      )}
      {index.letters.map((group) => (
        <section key={group.letter} id={`directors-${group.letter}`} className="mt-8 scroll-mt-6">
          <h2 className="font-[family-name:var(--font-fraunces)] text-3xl">{group.letter}</h2>
          <ul className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {group.directors.map((director) => (
              <li key={director.slug} className="rounded-3xl border border-[#2e2a24] bg-[#191714] p-4">
                <Link href={director.href} className="block">
                  <Portrait portrait={director.portrait} name={director.name} />
                  <p className="mt-3 text-2xl leading-tight">{director.name}</p>
                  <p className="mt-1 text-base text-[#d7c4a3]">
                    {director.filmCount} {director.filmCount === 1 ? "film" : "films"} on vSeeBox
                    {director.wins ? ` · ${director.wins} ${director.wins === 1 ? "win" : "wins"}` : ""}
                  </p>
                </Link>
                {director.posters.length ? (
                  <div className="mt-3 flex gap-2">
                    {director.posters.map((card) => (
                      <TitleCard key={card.id} card={card} layout="mini" />
                    ))}
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
