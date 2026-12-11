import Link from "next/link";
import { PosterArt } from "@/components/Artwork";
import { formatWindow, guideHasPicks, homeHighlights, progressPercent, type LiveGuide, type LivePick } from "@/lib/live-guide";
import { movieArtwork } from "@/lib/live-posters";
import type { LiveRow } from "@/lib/vsee";

function tuneHref(name: string) {
  return `/ask?q=${encodeURIComponent(name)}`;
}

function LiveCard({ pick, now, featured = false }: { pick: LivePick; now: string; featured?: boolean }) {
  const artwork = movieArtwork(pick);
  const percent = pick.phase === "now" ? progressPercent(pick.start, pick.end, now) : null;
  const when = formatWindow(pick.start, pick.end);
  const kicker = pick.phase === "now" ? "On now" : "Up next";
  const heading = featured
    ? "font-[family-name:var(--font-fraunces)] text-3xl leading-tight lg:text-4xl"
    : "font-[family-name:var(--font-fraunces)] text-2xl leading-tight";
  return (
    <Link href={tuneHref(pick.channel.name)} id={pick.id.replace(/[^a-zA-Z0-9]+/g, "-")} className="flex h-full gap-4 rounded-2xl border border-[#8a7d6c] bg-[#191714] p-4 lg:p-5">
      {artwork ? (
        <span className={featured ? "w-28 shrink-0 sm:w-36" : "w-24 shrink-0"}>
          <PosterArt artwork={artwork} title={pick.title} sizes={featured ? "144px" : "96px"} />
        </span>
      ) : null}
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-semibold text-[#f0b45a]">{pick.league || (pick.kind === "movie" ? "Movie" : "Live")} · {kicker}</span>
        {pick.teams ? (
          <>
            <span className={`mt-1 block ${heading}`}>{pick.teams[0]}</span>
            <span className="block text-lg text-[#d7c4a3]">{pick.versus === "at" ? "at" : "vs"}</span>
            <span className={`block ${heading}`}>{pick.teams[1]}</span>
          </>
        ) : (
          <span className={`mt-1 block ${heading}`}>{pick.title}</span>
        )}
        <span className="mt-2 block text-lg">
          {pick.channel.number} · {pick.channel.name}
        </span>
        {when ? <span className="mt-1 block text-base text-[#d7c4a3]">{when}</span> : null}
        {percent !== null ? (
          <span
            className="mt-3 block h-2.5 overflow-hidden rounded-full bg-[#d7c4a3]"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            aria-label={`${percent} percent through ${pick.teams ? pick.teams.join(` ${pick.versus} `) : pick.title}`}
          >
            <span className="block h-full bg-[#1a140c]" style={{ width: `${percent}%` }} />
          </span>
        ) : null}
        {pick.nextTitle ? <span className="mt-3 block text-base text-[#d7c4a3]">Next: {pick.nextTitle}</span> : null}
      </span>
    </Link>
  );
}

function Group({ title, picks, now }: { title: string; picks: LivePick[]; now: string }) {
  if (picks.length === 0) return null;
  return (
    <section>
      <h2 className="section-title">{title}</h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {picks.map((pick) => (
          <li key={pick.id}>
            <LiveCard pick={pick} now={now} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function LiveNow({ guide }: { guide: LiveGuide }) {
  const picks = homeHighlights(guide);
  return (
    <section className="mt-10 lg:mt-14" aria-labelledby="live-now">
      <div className="mb-3 flex items-end justify-between gap-4">
        <h2 id="live-now" className="section-title">Live now</h2>
        <Link href="/live" className="inline-flex min-h-11 items-center text-base text-[#f0b45a] underline decoration-2 underline-offset-4 lg:text-lg">
          Full guide
        </Link>
      </div>
      {picks.length === 0 ? (
        <p className="text-lg text-[#d7c4a3]">Nothing notable is on right now.</p>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {picks.map((pick, index) => (
            <li key={pick.id} className={index === 0 ? "lg:col-span-2" : undefined}>
              <LiveCard pick={pick} now={guide.now} featured={index === 0} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function LiveWorth({ guide }: { guide: LiveGuide }) {
  if (!guideHasPicks(guide)) {
    return (
      <p className="mt-6 text-lg text-[#d7c4a3]">
        Nothing notable is on in this window. The full numbered guide is under All channels.
      </p>
    );
  }
  return (
    <div className="mt-8 space-y-10 lg:mt-10">
      <ul className="grid gap-3 lg:grid-cols-2">
        {guide.heroes.map((pick) => (
          <li key={pick.id}>
            <LiveCard pick={pick} now={guide.now} featured />
          </li>
        ))}
      </ul>
      <Group title="Live games" picks={guide.games} now={guide.now} />
      <Group title="Movies" picks={guide.movies} now={guide.now} />
      <Group title="News and events" picks={guide.news} now={guide.now} />
    </div>
  );
}

export function LiveChannels({
  rows,
  now,
  category,
  page,
  hasMore,
}: {
  rows: LiveRow[];
  now: string;
  category: string;
  page: number;
  hasMore: boolean;
}) {
  if (rows.length === 0) {
    return <p className="mt-6 text-lg text-[#d7c4a3]">No channels in this category.</p>;
  }
  return (
    <>
      <ul className="mt-6 divide-y divide-[#8a7d6c] border-y border-[#8a7d6c]">
        {rows.map((row) => {
          const title = row.on_now?.title?.trim() || "No listing";
          const when = row.on_now?.start && row.on_now.end ? formatWindow(row.on_now.start, row.on_now.end) : "";
          const percent = row.on_now?.start && row.on_now.end ? progressPercent(row.on_now.start, row.on_now.end, now) : null;
          return (
            <li key={`${row.channel.slug}-${row.channel.number}`}>
              <Link href={tuneHref(row.channel.name)} className="grid grid-cols-[4.75rem_1fr] gap-3 py-4">
                <span className="font-[family-name:var(--font-fraunces)] text-3xl leading-none text-[#f0b45a]">{row.channel.number}</span>
                <span className="min-w-0">
                  <span className="block text-lg">{title}</span>
                  <span className="mt-1 block text-base text-[#d7c4a3]">
                    {row.channel.name}
                    {when ? ` · ${when}` : ""}
                  </span>
                  {percent !== null ? (
                    <span
                      className="mt-2 block h-2.5 overflow-hidden rounded-full bg-[#d7c4a3]"
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={percent}
                      aria-label={`${percent} percent through ${title}`}
                    >
                      <span className="block h-full bg-[#1a140c]" style={{ width: `${percent}%` }} />
                    </span>
                  ) : null}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="mt-4 flex flex-wrap gap-2">
        {page > 1 ? (
          <Link href={`/live?view=all&category=${category}&page=${page - 1}`} className="chip">
            Previous page
          </Link>
        ) : null}
        {hasMore ? (
          <Link href={`/live?view=all&category=${category}&page=${page + 1}`} className="chip">
            Next page
          </Link>
        ) : null}
      </div>
    </>
  );
}
