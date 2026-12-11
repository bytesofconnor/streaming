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
      <h1 className="font-[family-name:var(--font-fraunces)] text-3xl">US sports</h1>
      <p className="mt-1 text-sm text-[#b4a898]">
        These listings have channel numbers and no scores. Soccer from England, Europe, and the Americas is on the Soccer tab.
      </p>
      {groups.map((group) => (
        <section key={group.league} className="mt-6">
          <h2 className="text-[11px] tracking-[0.16em] text-[#f0b45a] uppercase">{group.league}</h2>
          {group.games.length === 0 ? <p className="mt-2 text-sm text-[#b4a898]">No games listed.</p> : null}
          <ul className="mt-2 space-y-2">
            {group.games.slice(0, 12).map((game) => {
              const channel = game.channels?.[0];
              return (
                <li key={`${game.away}-${game.home}-${game.start}`} className="rounded-2xl border border-[#2e2a24] bg-[#191714] p-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p>{game.away} at {game.home}</p>
                      <p className="text-xs text-[#b4a898]">
                        {game.start
                          ? new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", weekday: "short", hour: "numeric", minute: "2-digit" }).format(new Date(game.start))
                          : ""}
                        {channel ? ` · ${channel.name}` : " · No channel listed"}
                      </p>
                    </div>
                    {channel ? (
                      <Link href={`/ask?q=${encodeURIComponent(channel.name)}`} className="font-[family-name:var(--font-fraunces)] text-3xl text-[#f0b45a]">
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
