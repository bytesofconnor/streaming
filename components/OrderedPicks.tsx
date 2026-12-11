"use client";

import { PosterArt } from "@/components/Artwork";
import { GameCard } from "@/components/GameCard";
import { useScoreEvents } from "@/components/ScoreRefresh";
import { useHydrated } from "@/components/useHydrated";
import { formatStart, formatWindow, orderByCoverage, type LivePick } from "@/lib/live-guide";
import type { Artwork } from "@/lib/data/types";

export type PresentedPick = LivePick & { artwork: Artwork | null };

function PickCard({ pick, now, featured }: { pick: PresentedPick; now: string; featured: boolean }) {
  const kicker = `${pick.league || (pick.kind === "movie" ? "Movie" : pick.kind === "news" ? "News" : "Live")} · ${pick.phase === "now" ? "On now" : "Up next"}`;
  const status = pick.phase === "now" ? formatWindow(pick.start, pick.end) : formatStart(pick.start);
  return (
    <GameCard
      id={pick.id.replace(/[^a-zA-Z0-9]+/g, "-")}
      href={`/ask?q=${encodeURIComponent(pick.channel.name)}`}
      kicker={kicker}
      title={pick.title}
      sportHint={pick.league}
      teams={pick.teams ? [{ name: pick.teams[0] }, { name: pick.teams[1] }] : null}
      versus={pick.versus}
      status={status}
      start={pick.start}
      channel={pick.channel}
      alsoOn={pick.alsoOn}
      progress={pick.phase === "now" ? { start: pick.start, end: pick.end, now } : null}
      featured={featured}
      live={pick.phase === "now" && pick.kind === "game"}
      note={pick.nextTitle ? `Next: ${pick.nextTitle}` : null}
      media={pick.artwork ? (
        <span className={featured ? "w-28 shrink-0 overflow-hidden rounded-xl sm:w-36" : "w-24 shrink-0 overflow-hidden rounded-xl"}>
          <PosterArt artwork={pick.artwork} title={pick.title} sizes={featured ? "144px" : "96px"} zoom />
        </span>
      ) : undefined}
    />
  );
}

export function OrderedPicks({
  picks,
  now,
  featureFirst = false,
  columns = "grid gap-3 lg:grid-cols-2",
}: {
  picks: PresentedPick[];
  now: string;
  featureFirst?: boolean;
  columns?: string;
}) {
  const hydrated = useHydrated();
  const events = useScoreEvents();
  const ordered = hydrated && events ? orderByCoverage(picks, events) : picks;
  return (
    <ul className={columns}>
      {ordered.map((pick, index) => (
        <li key={pick.id} className={featureFirst && index === 0 ? "lg:col-span-2" : undefined}>
          <PickCard pick={pick} now={now} featured={featureFirst && index === 0} />
        </li>
      ))}
    </ul>
  );
}
