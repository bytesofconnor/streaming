import Link from "next/link";
import { Suspense } from "react";
import { fromVseePoster } from "@/lib/artwork/resolve";
import { filmMatch, getAwards } from "@/lib/data/store";

const REGIONS = [
  { id: "hollywood", label: "Hollywood" },
  { id: "europe", label: "Europe" },
  { id: "asia", label: "Asian Cinema" },
  { id: "latin-america", label: "Latin America" },
  { id: "ireland", label: "Irish Cinema" },
];

export default function AwardsPage({
  searchParams,
}: {
  searchParams: Promise<{ body?: string; year?: string; result?: string; cross?: string }>;
}) {
  return (
    <Suspense fallback={<p className="text-sm text-[#b4a898]">Opening the awards…</p>}>
      <AwardsBody searchParams={searchParams} />
    </Suspense>
  );
}

async function AwardsBody({
  searchParams,
}: {
  searchParams: Promise<{ body?: string; year?: string; result?: string; cross?: string }>;
}) {
  const params = await searchParams;
  const doc = getAwards();
  const films = new Map(doc.films.map((film) => [film.id, film]));
  const bodies = new Map(doc.bodies.map((body) => [body.id, body]));
  let entries = doc.entries.filter((entry) => entry.result !== "competition");
  if (params.cross === "cannes-oscars") {
    const cannesWins = new Set(doc.entries.filter((entry) => entry.bodyId === "cannes" && entry.result === "winner").map((entry) => entry.filmId));
    const oscarNoms = new Set(doc.entries.filter((entry) => entry.bodyId === "oscars" && entry.result === "nominee").map((entry) => entry.filmId));
    entries = doc.entries.filter((entry) => entry.bodyId === "cannes" && entry.result === "winner" && oscarNoms.has(entry.filmId) && cannesWins.has(entry.filmId));
  } else {
    if (params.body) entries = entries.filter((entry) => entry.bodyId === params.body);
    if (params.year) entries = entries.filter((entry) => String(entry.year) === params.year);
    if (params.result === "winner" || params.result === "nominee") {
      entries = entries.filter((entry) => entry.result === params.result);
    }
  }
  if (params.cross === "4k") {
    entries = entries.filter((entry) => {
      const match = filmMatch(entry.filmId);
      return entry.result === "winner" && match?.onVsee && /4k/i.test(match.quality || "");
    });
  }
  const shown = entries.slice(0, 80);
  return (
    <div>
      <h1 className="font-[family-name:var(--font-fraunces)] text-3xl">Awards</h1>
      <p className="mt-1 text-sm text-[#b4a898]">
        {doc.coverage.films || 0} verified films, {doc.coverage.winners || 0} wins. Only winners and nominees on vSeeBox are listed.
      </p>
      <div className="mt-3 flex gap-2 overflow-x-auto pb-2">
        {REGIONS.filter((region) => doc.bodies.some((body) => body.region === region.id && doc.entries.some((entry) => entry.bodyId === body.id))).map((region) => {
          const body = doc.bodies.find((item) => item.region === region.id && doc.entries.some((entry) => entry.bodyId === item.id));
          return (
            <Link key={region.id} href={body ? `/awards?body=${body.id}` : "/awards"} className="shrink-0 rounded-full border border-[#2e2a24] px-3 py-1 text-sm">
              {region.label}
            </Link>
          );
        })}
        <Link href="/awards?result=winner" className="shrink-0 rounded-full border border-[#2e2a24] px-3 py-1 text-sm">Winners</Link>
        <Link href="/awards?cross=4k" className="shrink-0 rounded-full border border-[#2e2a24] px-3 py-1 text-sm">Winners in 4K</Link>
        <Link href="/awards?cross=cannes-oscars" className="shrink-0 rounded-full border border-[#2e2a24] px-3 py-1 text-sm">Cannes and Oscars</Link>
      </div>
      <div className="mt-2 flex gap-2 overflow-x-auto">
        {doc.bodies.filter((body) => doc.entries.some((entry) => entry.bodyId === body.id)).map((body) => (
          <Link key={body.id} href={`/awards?body=${body.id}`} className={`shrink-0 rounded-full px-3 py-1 text-xs ${params.body === body.id ? "bg-[#f0b45a] text-[#1a140c]" : "text-[#b4a898]"}`}>
            {body.name}
          </Link>
        ))}
      </div>
      <ul className="mt-4 space-y-2">
        {shown.map((entry) => {
          const film = films.get(entry.filmId);
          const match = filmMatch(entry.filmId);
          const poster = fromVseePoster(match?.poster);
          if (!match?.onVsee || !match.slug || !match.type || !poster) return null;
          const body = bodies.get(entry.bodyId);
          const where = [match.apps?.[0]?.name, match.quality].filter(Boolean).join(" · ");
          return (
            <li key={entry.id}>
              <Link href={`/title/${match.type}/${match.slug}`} className="flex gap-3 rounded-2xl border border-[#2e2a24] bg-[#191714] p-2">
                <span className="grid aspect-[2/3] w-11 shrink-0 place-items-center overflow-hidden rounded-lg bg-[#241f1a]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={poster.url} alt="" className="h-full w-full object-contain" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate">{film?.title || "Untitled"}</span>
                  <span className="block text-xs text-[#b4a898]">
                    {body?.name} · {entry.year} · {entry.category} · {entry.result}
                  </span>
                  {where ? <span className="block text-xs text-[#f0b45a]">{where}</span> : null}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {doc.omissions.length > 0 ? (
        <section className="mt-8">
          <h2 className="font-[family-name:var(--font-fraunces)] text-xl">Left out on purpose</h2>
          <ul className="mt-2 space-y-2 text-sm text-[#b4a898]">
            {doc.omissions.map((item) => (
              <li key={`${item.page}-${item.year}`}>{item.page} {item.year ? `(${item.year})` : ""}: {item.reason}</li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
