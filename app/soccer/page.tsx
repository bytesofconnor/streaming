import { Suspense } from "react";
import Link from "next/link";
import { SoccerCard } from "@/components/SoccerCard";
import {
  LEAGUES,
  groupByDay,
  isListed,
  leagueFilterCopy,
  leagueName,
  parseLeagueFilter,
  type LeagueFilter,
} from "@/lib/soccer-match";
import { weekOfSoccer, type SoccerGame } from "@/lib/soccer";

export const maxDuration = 10;

export default function SoccerPage({ searchParams }: { searchParams: Promise<{ league?: string | string[] }> }) {
  return (
    <Suspense fallback={<SoccerSchedule filter="all" />}>
      <FilteredSoccer searchParams={searchParams} />
    </Suspense>
  );
}

async function FilteredSoccer({ searchParams }: { searchParams: Promise<{ league?: string | string[] }> }) {
  const filter = parseLeagueFilter(one((await searchParams).league));
  return <SoccerSchedule filter={filter} />;
}

function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

async function SoccerSchedule({ filter }: { filter: LeagueFilter }) {
  let games: SoccerGame[] = [];
  let error = "";
  try {
    games = (await weekOfSoccer()).games;
  } catch {
    error = "Scores didn’t load.";
  }
  const upcoming = games.filter((game) => game.state === "pre" || game.state === "in");
  const scoped = scopeGames(upcoming, filter);
  const listed = scoped.filter((game) => isListed(game));
  const verified = listed.filter((game) => game.channel);
  const liveGames = (filter === "live" ? scoped : upcoming.filter((game) => game.state === "in"));
  const name = filter !== "all" && filter !== "live" && filter !== "unknown" ? leagueName(filter) : undefined;
  const copy = leagueFilterCopy({
    filter,
    leagueName: name,
    upcoming: scoped.length,
    verified: verified.length,
    listed: listed.length,
    live: liveGames.length,
    verifiedLive: liveGames.filter((game) => game.channel).length,
    broadcasters: scoped.filter((game) => !game.channel).flatMap((game) => game.broadcasters),
  });
  const groups = error || copy ? [] : groupByDay(listed);
  return (
    <div>
      <h1 className="font-[family-name:var(--font-fraunces)] text-3xl">Soccer</h1>
      <p className="mt-2 text-base text-[#d7c4a3]">
        Kickoffs in Chicago time. A Heat Live number is shown only when a guide listing supports it. A US broadcaster is still named when no channel is confirmed.
      </p>
      <nav aria-label="Leagues" className="mt-4">
        <ul className="flex flex-wrap gap-2">
          <Chip href="/soccer" current={filter === "all"}>All</Chip>
          <Chip href="/soccer?league=live" current={filter === "live"}>Live now</Chip>
          {LEAGUES.map((league) => (
            <Chip key={league.id} href={`/soccer?league=${league.id}`} current={filter === league.id}>
              {league.name}
            </Chip>
          ))}
        </ul>
      </nav>
      {error ? <p className="mt-4 text-base">{error}</p> : copy ? <p className="mt-4 text-base">{copy}</p> : null}
      {groups.map((group) => (
        <section key={group.key} className="mt-6" aria-labelledby={`day-${group.key}`}>
          <h2 id={`day-${group.key}`} className="font-[family-name:var(--font-fraunces)] text-xl">{group.label}</h2>
          <ul className="mt-2 space-y-2">
            {group.games.map((game) => (
              <li key={game.id}>
                <SoccerCard game={game} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function scopeGames(games: SoccerGame[], filter: LeagueFilter): SoccerGame[] {
  if (filter === "unknown") return [];
  if (filter === "live") return games.filter((game) => game.state === "in");
  if (filter === "all") return games;
  return games.filter((game) => game.leagueId === filter);
}

function Chip({ href, current, children }: { href: string; current: boolean; children: string }) {
  return (
    <li>
      <Link
        href={href}
        aria-current={current ? "page" : undefined}
        className={`inline-flex min-h-11 items-center rounded-full px-4 text-base ${
          current ? "bg-[#f0b45a] font-semibold !text-[#1a140c]" : "border border-[#2e2a24] text-[#f6f1e7]"
        }`}
      >
        {children}
      </Link>
    </li>
  );
}
