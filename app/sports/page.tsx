import Link from "next/link";
import { ScoreRefresh } from "@/components/ScoreRefresh";
import { GameCard } from "@/components/GameCard";
import { channelLogo, chooseBroadcast } from "@/lib/team-match";
import { vsee } from "@/lib/vsee";

const LEAGUES = ["nhl", "nba", "nfl", "mlb", "ncaaf", "ncaab", "mls"] as const;

type Game = {
  league: string;
  away: string;
  home: string;
  start?: string;
  channels?: { number: number; name: string; slug: string }[];
};

export default async function SportsPage() {
  const groups: { league: string; games: Game[] }[] = [];
  for (const league of LEAGUES) {
    try {
      const payload = await vsee<{ games?: Game[] }>(`sports/games?league=${league}`);
      groups.push({ league: league.toUpperCase(), games: payload.games || [] });
    } catch {
      groups.push({ league: league.toUpperCase(), games: [] });
    }
  }
  return (
    <ScoreRefresh>
      <div>
        <h1 className="page-title">US sports</h1>
        <p className="lede">
          Channel numbers come from the box. Scores show when ESPN has the same game. Soccer from England, Europe, and the Americas is on the <Link href="/soccer" className="underline decoration-[#f0b45a] decoration-2 underline-offset-4">Soccer</Link> tab.
        </p>
        {groups.map((group) => (
          <section key={group.league} className="mt-8 lg:mt-10">
            <h2 className="text-lg tracking-wide text-[#f0b45a] uppercase lg:text-xl">{group.league}</h2>
            {group.games.length === 0 ? <p className="mt-2 text-base text-[#d7c4a3] lg:text-lg">No games listed.</p> : null}
            <ul className="mt-3 grid gap-3 lg:grid-cols-2 lg:gap-4">
              {group.games.slice(0, 12).map((game) => {
                const chosen = chooseBroadcast(game.channels || []);
                const channel = chosen?.primary;
                const when = game.start
                  ? new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", weekday: "short", hour: "numeric", minute: "2-digit" }).format(new Date(game.start))
                  : "";
                if (!channel) {
                  return (
                    <li key={`${game.away}-${game.home}-${game.start}`} className="rounded-2xl border border-[#8a7d6c] bg-[#191714] p-4 text-lg lg:p-5">
                      {game.away} at {game.home}
                      <span className="mt-1 block text-base text-[#d7c4a3]">{when} · No channel listed</span>
                    </li>
                  );
                }
                return (
                  <li key={`${game.away}-${game.home}-${game.start}`}>
                    <GameCard
                      id={`${group.league}-${game.away}-${game.home}`}
                      href={`/ask?q=${encodeURIComponent(channel.name)}`}
                      kicker={group.league}
                      sportHint={group.league}
                      teams={[{ name: game.away }, { name: game.home }]}
                      versus="at"
                      status={when ? `${when} CT` : ""}
                      start={game.start}
                      channel={{ number: channel.number, name: channel.name, logo: channelLogo(channel) }}
                      alsoOn={chosen?.alsoOn || []}
                    />
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </ScoreRefresh>
  );
}
