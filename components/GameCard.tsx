"use client";

import Link from "next/link";
import { type ReactNode } from "react";
import { useHydrated } from "@/components/useHydrated";
import { AirProgress } from "@/components/AirProgress";
import { OfficialLogo } from "@/components/OfficialLogo";
import { OnNowChannel } from "@/components/OnNowChannel";
import { useScoreCrests, useScoreEvents } from "@/components/ScoreRefresh";
import { formatStart, listingRole, type ListingRole } from "@/lib/live-guide";
import { crestFor, matchEvent, type ScoreBout, type ScoreEvent, type ScoreSide } from "@/lib/scores-model";
import { namesMatch } from "@/lib/team-match";

export type WatchTeam = {
  name: string;
  logo?: string;
  score?: string;
};

export type WatchChannel = {
  number: number;
  name: string;
  logo?: string;
};

function displayKicker(kicker: string, role: ListingRole, verified: boolean) {
  if (verified || role === "live" || role === "airing") return kicker;
  const label = role === "classic" ? "Classic" : role === "replay" ? "Replay" : role === "final" ? "Final" : "";
  if (!label) return kicker.replace(/\s*·\s*On now/gi, "");
  if (/On now/i.test(kicker)) return kicker.replace(/On now/gi, label);
  return kicker.includes(label) ? kicker : `${kicker} · ${label}`;
}

function sideFor(name: string, event: ScoreEvent): ScoreSide | undefined {
  const sides = [event.away, event.home].filter((side): side is ScoreSide => Boolean(side));
  return sides.find((side) => namesMatch(name, side.name) || namesMatch(name, side.shortName));
}

function TeamLine({ name, logo, score, featured }: { name: string; logo?: string; score?: string; featured?: boolean }) {
  const size = featured ? 48 : 40;
  return (
    <span className="mt-1 flex items-center gap-2">
      <OfficialLogo src={logo} name={name} size={size} />
      <span className={`min-w-0 flex-1 leading-tight ${featured ? "font-[family-name:var(--font-fraunces)] text-2xl lg:text-3xl" : "text-xl leading-snug"}`}>{name}</span>
      {score != null && score !== "" ? (
        <span className="shrink-0 font-[family-name:var(--font-fraunces)] text-3xl leading-none tabular-nums lg:text-4xl" suppressHydrationWarning>{score}</span>
      ) : null}
    </span>
  );
}

function BoutLine({ bout, featured }: { bout: ScoreBout; featured?: boolean }) {
  const size = featured ? 48 : 40;
  return (
    <span className="mt-2 block">
      <span className="flex items-center gap-2">
        <OfficialLogo src={bout.redLogo} name={bout.red} size={size} />
        <span className="text-xl leading-snug">{bout.red}</span>
      </span>
      <span className="block py-1 text-base text-[#d7c4a3]">vs</span>
      <span className="flex items-center gap-2">
        <OfficialLogo src={bout.blueLogo} name={bout.blue} size={size} />
        <span className="text-xl leading-snug">{bout.blue}</span>
      </span>
    </span>
  );
}

export function GameCard({
  id,
  href,
  kicker,
  title,
  sportHint,
  teams,
  versus,
  status,
  start,
  channel,
  alsoOn,
  progress,
  featured = false,
  live = false,
  lines,
  note,
  steps,
  pinned = false,
  media,
  verified = false,
}: {
  id: string;
  href: string;
  kicker: string;
  title?: string;
  sportHint?: string | null;
  teams?: WatchTeam[] | null;
  versus?: "at" | "vs" | null;
  status: string;
  start?: string;
  channel?: WatchChannel | null;
  alsoOn?: WatchChannel[];
  progress?: { start: string; end: string; now: string } | null;
  featured?: boolean;
  live?: boolean;
  lines?: string[];
  note?: string | null;
  steps?: string[];
  pinned?: boolean;
  media?: ReactNode;
  /** Soccer schedule cards already come from a matched feed. EPG cards do not. */
  verified?: boolean;
}) {
  const hydrated = useHydrated();
  const events = useScoreEvents();
  const crests = useScoreCrests();
  const pair = teams && teams.length >= 2 ? ([teams[0].name, teams[1].name] as [string, string]) : null;
  const visibleEvents = hydrated ? events : null;
  const visibleCrests = hydrated ? crests : [];
  const overlay = visibleEvents ? matchEvent(visibleEvents, { teams: pair, title: title || teams?.map((team) => team.name).join(" ") || kicker, league: sportHint || kicker }) : null;
  const role: ListingRole = !pair || verified
    ? "airing"
    : listingRole(
        {
          kind: "game",
          title: title || pair.join(" "),
          league: sportHint || null,
          teams: pair,
          phase: live ? "now" : "next",
          channel: { name: channel?.name || "" },
        },
        visibleEvents,
      );
  const liveLook = verified ? live : role !== "replay" && role !== "classic" && role !== "pending";
  const allowScore = verified || role === "live" || role === "final";
  const resolvedTeams = teams?.map((team) => {
    const side = overlay ? sideFor(team.name, overlay) : undefined;
    const overlayScore = overlay && overlay.state !== "pre" ? side?.score : undefined;
    return {
      name: team.name,
      logo: side?.logo || crestFor(team.name, visibleCrests) || team.logo,
      score: allowScore ? overlayScore ?? (verified ? team.score : undefined) : undefined,
    };
  });
  let clock = status;
  if (allowScore && overlay?.state === "in") clock = overlay.clock || "Live";
  else if (allowScore && overlay?.state === "post") clock = overlay.clock || "Final";
  else if (overlay?.state === "pre" && start) clock = formatStart(start);
  const shownKicker = displayKicker(kicker, role, verified);
  const currentBout = overlay?.bouts?.find((bout) => bout.state === "in") || null;
  const results = (overlay?.bouts || []).filter((bout) => bout.state === "post" && bout.winner).slice(0, 3);
  const leaders = overlay?.leaders || [];
  const polling = verified
    ? overlay?.state === "in" || (!overlay && live && Boolean(teams || currentBout))
    : role === "live" || role === "pending";
  const body = (
    <>
      <span className="flex items-start gap-3">
        {media}
        <span className="flex min-w-0 flex-1 flex-col-reverse gap-3 sm:flex-row sm:items-start sm:justify-between">
        <span className="min-w-0 sm:flex-1">
          <span className={`block text-lg font-semibold ${liveLook ? "text-[#f0b45a]" : "text-[#d7c4a3]"}`}>{shownKicker}</span>
          {resolvedTeams && resolvedTeams.length >= 2 ? (
            <>
              <TeamLine name={resolvedTeams[0].name} logo={resolvedTeams[0].logo} score={resolvedTeams[0].score} featured={featured} />
              <span className="block py-1 text-base text-[#d7c4a3]">{versus === "at" ? "at" : "vs"}</span>
              <TeamLine name={resolvedTeams[1].name} logo={resolvedTeams[1].logo} score={resolvedTeams[1].score} featured={featured} />
            </>
          ) : (
            <span className={`mt-1 block font-[family-name:var(--font-fraunces)] leading-tight ${featured ? "text-3xl lg:text-4xl" : "text-2xl"}`}>{title}</span>
          )}
          {currentBout ? <BoutLine bout={currentBout} featured={featured} /> : null}
          {leaders.length > 0 ? (
            <span className="mt-2 block">
              {overlay?.session ? <span className="block text-base text-[#d7c4a3]">{overlay.session}</span> : null}
              {leaders.map((leader, index) => (
                <span key={leader.name} className="mt-1 flex items-center gap-2">
                  <OfficialLogo src={leader.logo} name={leader.name} size={featured ? 48 : 40} />
                  <span className="text-xl leading-snug">{index + 1}. {leader.name}</span>
                </span>
              ))}
            </span>
          ) : null}
          {clock ? <span className="mt-2 block text-lg" suppressHydrationWarning>{clock}</span> : null}
          {pinned ? <span className="mt-1 block text-base">Pinned</span> : null}
          {results.length > 0 ? (
            <span className="mt-2 block text-base text-[#d7c4a3]">
              {results.map((bout) => `${bout.winner} def. ${bout.winner === bout.red ? bout.blue : bout.red}`).join(" · ")}
            </span>
          ) : null}
        </span>
        {channel ? <span className="self-end sm:self-start"><OnNowChannel number={channel.number} name={channel.name} logo={channel.logo} featured={featured} /></span> : null}
        </span>
      </span>
      {progress ? <AirProgress start={progress.start} end={progress.end} now={progress.now} label={teams ? teams.map((team) => team.name).join(` ${versus === "at" ? "at" : "vs"} `) : title || kicker} /> : null}
      {alsoOn && alsoOn.length > 0 ? (
        <span className="mt-3 block text-base text-[#d7c4a3]">
          Also on {alsoOn.map((item) => `${item.number} · ${item.name}`).join(", ")}
        </span>
      ) : null}
      {note ? <span className="mt-3 block text-base text-[#d7c4a3]">{note}</span> : null}
      {lines && lines.length > 0 ? (
        <span className="mt-3 block">
          <span className="block text-base">How to watch</span>
          {lines.map((line) => (
            <span key={line} className="block text-base text-[#d7c4a3]">{line}</span>
          ))}
        </span>
      ) : null}
      {steps && steps.length > 0 ? (
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-base">
          {steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      ) : null}
    </>
  );
  const className = "card-link block h-full rounded-2xl border border-[#8a7d6c] bg-[#191714] p-4 lg:p-5";
  if (!href) {
    return (
      <article id={id} className={className} data-live-card={polling ? "true" : undefined}>
        {body}
      </article>
    );
  }
  return (
    <Link id={id} href={href} className={className} data-live-card={polling ? "true" : undefined}>
      {body}
    </Link>
  );
}
