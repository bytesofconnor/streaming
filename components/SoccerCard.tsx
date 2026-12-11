import { GameCard } from "@/components/GameCard";
import { kickoffLabel } from "@/lib/soccer-match";
import { espnLogo } from "@/lib/scores-model";
import { channelLogo } from "@/lib/team-match";
import type { SoccerGame } from "@/lib/soccer";

export function SoccerSkeleton() {
  return (
    <div className="mt-7" aria-busy="true" aria-live="polite">
      <p className="text-base text-[#d7c4a3]">Loading soccer…</p>
      <div className="mt-3 h-28 animate-pulse rounded-2xl border border-[#2e2a24] bg-[#191714]" aria-hidden="true" />
    </div>
  );
}

function statusOf(game: SoccerGame) {
  if (game.state === "post" || /^ft$/i.test(game.detail)) return "Final";
  if (game.state === "in") {
    if (/^ht$/i.test(game.detail)) return "Halftime";
    return game.detail || "Live";
  }
  const kick = kickoffLabel(game.start);
  return kick ? `${kick} CT` : "";
}

export function SoccerCard({ game, linked = false, compact = false }: { game: SoccerGame; linked?: boolean; compact?: boolean }) {
  const channel = game.channel;
  const href = channel ? `/ask?q=${encodeURIComponent(channel.name)}` : linked ? "/soccer" : "";
  return (
    <GameCard
      id={game.id}
      href={href}
      kicker={game.league}
      sportHint="soccer"
      versus="vs"
      teams={[
        { name: game.away.name, logo: espnLogo(game.away.crest?.url), score: game.away.score },
        { name: game.home.name, logo: espnLogo(game.home.crest?.url), score: game.home.score },
      ]}
      status={statusOf(game)}
      start={game.start}
      channel={channel ? { number: channel.number, name: channel.name, logo: channelLogo(channel) } : null}
      live={game.state === "in"}
      verified
      pinned={game.pinned}
      lines={game.watch.length > 0 ? game.watch : channel ? [`Heat Live channel ${channel.number}`] : game.watch}
      steps={!compact && game.action ? game.action.steps : undefined}
    />
  );
}
