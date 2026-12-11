import Link from "next/link";
import { AirProgress } from "@/components/AirProgress";
import { OnNowChannel } from "@/components/OnNowChannel";
import { OrderedPicks, type PresentedPick } from "@/components/OrderedPicks";
import { formatWindow, guideHasPicks, homeHighlights, sportSections, type LiveGuide, type LivePick } from "@/lib/live-guide";
import { channelLogo } from "@/lib/team-match";
import { movieArtwork } from "@/lib/live-posters";
import type { LiveRow } from "@/lib/vsee";

function tuneHref(name: string) {
  return `/ask?q=${encodeURIComponent(name)}`;
}

function present(pick: LivePick): PresentedPick {
  return { ...pick, artwork: movieArtwork(pick) };
}

function Group({ title, picks, now }: { title: string; picks: LivePick[]; now: string }) {
  if (picks.length === 0) return null;
  return (
    <section>
      <h2 className="section-title">{title}</h2>
      <OrderedPicks picks={picks.map(present)} now={now} columns="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3" />
    </section>
  );
}

export function TonightSports({ guide }: { guide: LiveGuide }) {
  const sections = sportSections(guide);
  if (sections.length === 0) return null;
  return (
    <>
      {sections.map((section) => (
        <section key={section.id} className="mt-10 lg:mt-14" aria-labelledby={`tonight-${section.id}`}>
          <h2 id={`tonight-${section.id}`} className="section-title">{section.title}</h2>
          <OrderedPicks picks={section.picks.map(present)} now={guide.now} columns="mt-3 grid gap-3 lg:grid-cols-2 lg:gap-4" />
        </section>
      ))}
    </>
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
        <OrderedPicks picks={picks.map(present)} now={guide.now} featureFirst />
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
      <OrderedPicks picks={[...guide.heroes, ...guide.games].map(present)} now={guide.now} featureFirst />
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
          return (
            <li key={`${row.channel.slug}-${row.channel.number}`}>
              <Link href={tuneHref(row.channel.name)} className="card-link block rounded-2xl border border-transparent py-4">
                <span className="flex flex-wrap items-start justify-between gap-3">
                  <span className="min-w-0 flex-1">
                    <span className="block text-lg">{title}</span>
                    {when ? <span className="mt-1 block text-base text-[#d7c4a3]">{when}</span> : null}
                  </span>
                  <OnNowChannel number={row.channel.number} name={row.channel.name} logo={channelLogo(row.channel)} />
                </span>
                {row.on_now?.start && row.on_now.end ? (
                  <AirProgress start={row.on_now.start} end={row.on_now.end} now={now} label={title} />
                ) : null}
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
