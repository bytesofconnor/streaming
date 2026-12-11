import Link from "next/link";
import { vsee } from "@/lib/vsee";

const LEAGUES = ["nfl", "nba", "nhl", "mlb", "ncaaf", "ncaab", "mls"] as const;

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
    <div>
      <h1 className="page-title">US sports</h1>
      <p className="lede">
        These listings have channel numbers and no scores. Soccer from England, Europe, and the Americas is on the <Link href="/soccer" className="underline decoration-[#f0b45a] decoration-2 underline-offset-4">Soccer</Link> tab.
      </p>
      {groups.map((group) => (
        <section key={group.league} className="mt-8 lg:mt-10">
          <h2 className="text-lg tracking-wide text-[#f0b45a] uppercase lg:text-xl">{group.league}</h2>
          {group.games.length === 0 ? <p className="mt-2 text-base text-[#d7c4a3] lg:text-lg">No games listed.</p> : null}
          <ul className="mt-3 grid gap-3 lg:grid-cols-2 lg:gap-4">
            {group.games.slice(0, 12).map((game) => {
              const channel = game.channels?.[0];
              return (
                <li key={`${game.away}-${game.home}-${game.start}`} className="rounded-2xl border border-[#8a7d6c] bg-[#191714] p-4 lg:p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="wrap">
                      <p className="text-base leading-snug lg:text-xl">{game.away} at {game.home}</p>
                      <p className="mt-1 text-base text-[#d7c4a3] lg:text-lg">
                        {game.start
                          ? new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", weekday: "short", hour: "numeric", minute: "2-digit" }).format(new Date(game.start))
                          : ""}
                        {channel ? ` · ${channel.name}` : " · No channel listed"}
                      </p>
                    </div>
                    {channel ? (
                      <Link href={`/ask?q=${encodeURIComponent(channel.name)}`} className="channel shrink-0">
                        {channel.number}
                      </Link>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
