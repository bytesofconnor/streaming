import Link from "next/link";
import { Crest } from "@/components/Artwork";
import { kickoffLabel } from "@/lib/soccer-match";
import type { SoccerGame } from "@/lib/soccer";

export function SoccerSkeleton() {
  return (
    <div className="mt-7" aria-busy="true" aria-live="polite">
      <p className="text-base text-[#d7c4a3]">Loading soccer…</p>
      <div className="mt-3 h-28 animate-pulse rounded-2xl border border-[#2e2a24] bg-[#191714]" aria-hidden="true" />
    </div>
  );
}

export function SoccerCard({ game, linked = false, compact = false }: { game: SoccerGame; linked?: boolean; compact?: boolean }) {
  const body = (
    <>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-base text-[#d7c4a3]">{game.league}</p>
          <Club name={game.away.name} artwork={game.away.crest} />
          <p className="py-1 text-base text-[#d7c4a3]">vs</p>
          <Club name={game.home.name} artwork={game.home.crest} />
          <p className="mt-2 text-base text-[#d7c4a3]">{kickoffLabel(game.start)}</p>
          {game.pinned || game.state === "in" ? (
            <p className="mt-1 text-base">
              {game.pinned ? "Pinned" : null}
              {game.pinned && game.state === "in" ? " " : null}
              {game.state === "in" ? "Live" : null}
            </p>
          ) : null}
        </div>
        {game.channel ? (
          <p className="max-w-40 shrink-0 text-right">
            <span className="sr-only">Heat Live channel </span>
            <span className="block font-[family-name:var(--font-fraunces)] text-3xl text-[#f0b45a]">{game.channel.number}</span>
            <span className="block text-base">{game.channel.name}</span>
          </p>
        ) : null}
      </div>
      {game.watch.length > 0 ? (
        <div className="mt-3">
          <p className="text-base">How to watch</p>
          {game.watch.map((line) => (
            <p key={line} className="text-base text-[#d7c4a3]">{line}</p>
          ))}
        </div>
      ) : null}
      {!compact && game.note ? <p className="mt-3 text-base text-[#d7c4a3]">{game.note}</p> : null}
      {!compact && game.action ? (
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-base">
          {game.action.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      ) : null}
    </>
  );
  if (linked) {
    return (
      <Link href="/soccer" className="block rounded-2xl border border-[#2e2a24] bg-[#191714] p-4">
        {body}
      </Link>
    );
  }
  return <article className="rounded-2xl border border-[#2e2a24] bg-[#191714] p-4">{body}</article>;
}

function Club({ name, artwork }: { name: string; artwork: SoccerGame["home"]["crest"] }) {
  return (
    <div className="flex items-center gap-2">
      <Crest artwork={artwork} name={name} fallback="blank" />
      <p className="text-base">{name}</p>
    </div>
  );
}
