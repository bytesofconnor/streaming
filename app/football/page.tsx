import { Crest } from "@/components/Artwork";
import { kickoffLabel, weekOfSoccer, type SoccerGame } from "@/lib/soccer";

export default async function FootballPage() {
  let games: SoccerGame[] = [];
  let error = "";
  try {
    games = await weekOfSoccer();
  } catch {
    error = "Scores didn't load.";
  }
  const groups = new Map<string, SoccerGame[]>();
  for (const game of games) {
    const list = groups.get(game.league) || [];
    list.push(game);
    groups.set(game.league, list);
  }
  return (
    <div>
      <h1 className="font-[family-name:var(--font-fraunces)] text-3xl">Football</h1>
      <p className="mt-1 text-sm text-[#b4a898]">Kickoffs in Chicago time. Channel numbers are Heat Live.</p>
      {error ? <p className="mt-4 text-sm text-[#b4a898]">{error}</p> : null}
      {[...groups.entries()].map(([league, list]) => (
        <section key={league} className="mt-6">
          <h2 className="flex items-center gap-2 text-[11px] tracking-[0.16em] text-[#f0b45a] uppercase">
            {list[0]?.leagueArt ? <Crest artwork={list[0].leagueArt} name={league} /> : null}
            {league}
          </h2>
          <ul className="mt-2 space-y-2">
            {list.map((game) => (
              <li key={game.id} className="rounded-2xl border border-[#2e2a24] bg-[#191714] p-3">
                <div className="flex items-center gap-3">
                  <Side side={game.away} />
                  <div className="w-16 text-center">
                    {game.state === "pre" ? (
                      <p className="text-xs text-[#b4a898]">vs</p>
                    ) : (
                      <p className="font-[family-name:var(--font-fraunces)] text-lg">
                        {game.away.score ?? "0"}–{game.home.score ?? "0"}
                      </p>
                    )}
                    <p className="text-[10px] text-[#b4a898]">{game.state === "in" ? "Live" : game.detail}</p>
                  </div>
                  <Side side={game.home} align="right" />
                  <div className="w-16 text-right">
                    <p className="font-[family-name:var(--font-fraunces)] text-3xl text-[#f0b45a]">
                      {game.channel?.number ?? "—"}
                    </p>
                  </div>
                </div>
                <p className="mt-2 text-xs text-[#b4a898]">
                  {kickoffLabel(game.start)}
                  {game.channel ? ` · ${game.channel.name}` : ""}
                  {game.broadcasters.length ? ` · ${game.broadcasters.slice(0, 2).join(", ")}` : ""}
                </p>
                {game.note ? <p className="mt-1 text-xs text-[#f6f1e7]">{game.note}</p> : null}
                {game.action ? (
                  <ol className="mt-2 space-y-1 text-sm">
                    {game.action.steps.map((step, index) => (
                      <li key={step}>{index + 1}. {step}</li>
                    ))}
                  </ol>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Side({ side, align = "left" }: { side: SoccerGame["home"]; align?: "left" | "right" }) {
  return (
    <div className={`flex min-w-0 flex-1 items-center gap-2 ${align === "right" ? "flex-row-reverse text-right" : ""}`}>
      <Crest artwork={side.crest} name={side.name} />
      <span className="truncate text-sm">{side.abbreviation || side.name}</span>
    </div>
  );
}
