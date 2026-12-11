import Link from "next/link";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PosterArt } from "@/components/Artwork";
import { DirectorFilter } from "@/components/people/DirectorFilter";
import { filmMatch, getAwards, storedArtwork } from "@/lib/data/store";
import { directorBySlug, directorChoices } from "@/lib/people/directory";
import { canonicalFilmId, verifiedById } from "@/lib/title/catalog";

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
  searchParams: Promise<{ body?: string; year?: string; result?: string; cross?: string; director?: string }>;
}) {
  return (
    <Suspense fallback={<p className="text-base text-[#d7c4a3]">Opening the awards…</p>}>
      <AwardsBody searchParams={searchParams} />
    </Suspense>
  );
}

async function AwardsBody({
  searchParams,
}: {
  searchParams: Promise<{ body?: string; year?: string; result?: string; cross?: string; director?: string }>;
}) {
  const params = await searchParams;
  const doc = getAwards();
  const films = new Map(doc.films.map((film) => [film.id, film]));
  const bodies = new Map(doc.bodies.map((body) => [body.id, body]));
  const director = params.director ? directorBySlug(params.director) : undefined;
  const directorIds = director ? new Set(director.films) : null;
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
  if (directorIds) entries = entries.filter((entry) => directorIds.has(canonicalFilmId(entry.filmId)));
  const shown = entries.slice(0, 80);
  const withDirector = (href: string) => {
    if (!params.director) return href;
    const join = href.includes("?") ? "&" : "?";
    return `${href}${join}director=${encodeURIComponent(params.director)}`;
  };
  return (
    <div>
      <Breadcrumbs items={[{ href: "/", label: "Home" }, { label: "Awards" }]} />
      <h1 className="font-[family-name:var(--font-fraunces)] text-4xl">Awards</h1>
      <p className="mt-2 text-base text-[#d7c4a3]">
        {doc.coverage.films || 0} films, {doc.coverage.winners || 0} wins, sourced from ceremony pages. Gaps stay empty.
      </p>
      <DirectorFilter directors={directorChoices()} value={params.director} />
      {params.director && !director ? <p className="mt-3 text-base">That director isn’t in the guide.</p> : null}
      <div className="mt-4 flex gap-2 overflow-x-auto pb-2">
        {REGIONS.map((region) => {
          const body = doc.bodies.find((item) => item.region === region.id);
          return (
            <Link key={region.id} href={withDirector(body ? `/awards?body=${body.id}` : "/awards")} className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-[#d7c4a3] px-4 text-base">
              {region.label}
            </Link>
          );
        })}
        <Link href={withDirector("/awards?result=winner")} className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-[#d7c4a3] px-4 text-base">Winners</Link>
        <Link href={withDirector("/awards?cross=4k")} className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-[#d7c4a3] px-4 text-base">Winners in 4K</Link>
        <Link href={withDirector("/awards?cross=cannes-oscars")} className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-[#d7c4a3] px-4 text-base">Cannes and Oscars</Link>
      </div>
      <div className="mt-2 flex gap-2 overflow-x-auto">
        {doc.bodies.map((body) => (
          <Link key={body.id} href={withDirector(`/awards?body=${body.id}`)} className={`inline-flex min-h-11 shrink-0 items-center rounded-full px-4 text-base ${params.body === body.id ? "bg-[#f0b45a] text-[#1a140c]" : "text-[#d7c4a3]"}`}>
            {body.name}
          </Link>
        ))}
      </div>
      <ul className="mt-4 space-y-3">
        {shown.map((entry) => {
          const film = films.get(entry.filmId);
          const verified = verifiedById(entry.filmId);
          const match = filmMatch(entry.filmId) || (verified ? filmMatch(verified.filmId) : undefined);
          const art = storedArtwork(verified?.filmId || entry.filmId);
          const body = bodies.get(entry.bodyId);
          const awardHref = `/awards?body=${entry.bodyId}&year=${entry.year}`;
          return (
            <li key={entry.id} className="rounded-2xl border border-[#2e2a24] bg-[#191714] p-3">
              <div className="flex gap-3">
                {verified ? (
                  <Link href={verified.path} className="w-16 shrink-0">
                    <PosterArt artwork={art.poster} backdrop={art.backdrop} title={film?.title || verified.title} sizes="64px" />
                  </Link>
                ) : (
                  <span className="w-16 shrink-0">
                    <PosterArt artwork={art.poster} backdrop={art.backdrop} title={film?.title || "Film"} sizes="64px" />
                  </span>
                )}
                <div className="min-w-0 text-base">
                  {verified ? (
                    <Link href={verified.path} className="underline decoration-[#f0b45a] underline-offset-4">
                      {verified.title}
                    </Link>
                  ) : (
                    <span>{film?.title || "Untitled"}</span>
                  )}
                  <p className="mt-1">
                    {body ? (
                      <Link href={`/awards?body=${entry.bodyId}`} className="underline decoration-[#f0b45a] underline-offset-4">
                        {body.name}
                      </Link>
                    ) : null}
                    {" · "}
                    <Link href={awardHref} className="underline decoration-[#f0b45a] underline-offset-4">
                      {entry.year}
                    </Link>
                    {` · ${entry.category} · ${entry.result}`}
                  </p>
                  <p className="text-[#f0b45a]">
                    {!match?.checked ? "Not checked against vSeeBox" : match.onVsee ? `${match.apps?.[0]?.name || "On vSeeBox"}${match.quality ? ` · ${match.quality}` : ""}` : "Not on vSeeBox"}
                  </p>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {shown.length === 0 ? <p className="mt-4 text-base">No awards match these filters.</p> : null}
      {doc.omissions.length > 0 ? (
        <section className="mt-8">
          <h2 className="font-[family-name:var(--font-fraunces)] text-2xl">Left out on purpose</h2>
          <ul className="mt-2 space-y-2 text-base text-[#d7c4a3]">
            {doc.omissions.map((item) => (
              <li key={`${item.page}-${item.year}`}>{item.page} {item.year ? `(${item.year})` : ""}: {item.reason}</li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
