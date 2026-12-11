import { Suspense } from "react";
import Link from "next/link";
import { AskBar } from "@/components/AskBar";
import { PosterArt } from "@/components/Artwork";
import { SoccerCard, SoccerSkeleton } from "@/components/SoccerCard";
import { TitleCard } from "@/components/title/TitleCard";
import { filmMatch, getAwards, getGraph, storedArtwork } from "@/lib/data/store";
import { weekOfSoccer, type SoccerHome } from "@/lib/soccer";
import { verifiedById } from "@/lib/title/catalog";
import { cardForCatalog, titleCard } from "@/lib/title/view";
import { listOf, vsee, type LiveRow, type TitleCard as LiveTitle } from "@/lib/vsee";

export const maxDuration = 10;

export default function HomePage() {
  return (
    <div>
      <p className="mb-3 text-lg text-[#d7c4a3]">Search a game, a channel, or a title.</p>
      <AskBar />
      <Suspense fallback={<SoccerSkeleton />}>
        <Tonight />
      </Suspense>
      <LiveStrip />
      <NewStrip />
      <AwardStrip />
      <HistoryStrip />
      <Link href="/world" className="mt-7 block rounded-2xl border border-[#2e2a24] bg-[#191714] px-4 py-4">
        <p className="text-base text-[#f0b45a]">Explore the world</p>
        <p className="font-[family-name:var(--font-fraunces)] text-2xl">Where stories are set</p>
      </Link>
      <div className="mt-4 flex flex-wrap gap-4 text-base">
        <Link href="/movies" className="underline decoration-[#f0b45a] underline-offset-4">Movies</Link>
        <Link href="/shows" className="underline decoration-[#f0b45a] underline-offset-4">Shows</Link>
        <Link href="/directors" className="underline decoration-[#f0b45a] underline-offset-4">Directors</Link>
        <Link href="/sports" className="underline decoration-[#f0b45a] underline-offset-4">US sports</Link>
      </div>
    </div>
  );
}

async function Tonight() {
  let home: SoccerHome | null = null;
  try {
    home = (await weekOfSoccer()).home;
  } catch {
    home = null;
  }
  return (
    <section className="mt-7" aria-labelledby="tonight-soccer">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h2 id="tonight-soccer" className="font-[family-name:var(--font-fraunces)] text-xl">Tonight’s soccer</h2>
        <Link href="/soccer" className="inline-flex min-h-11 items-center text-base text-[#f0b45a]">Schedule</Link>
      </div>
      {!home ? <p className="text-base">Scores didn’t load.</p> : home.kind === "tonight" ? (
        <ul className="space-y-2">
          {home.games.map((game) => (
            <li key={game.id}>
              <SoccerCard game={game} linked compact />
            </li>
          ))}
        </ul>
      ) : (
        <div>
          <p className="text-base">No soccer on tonight</p>
          {home.next ? (
            <div className="mt-3">
              <h3 className="mb-2 font-[family-name:var(--font-fraunces)] text-xl">Next match</h3>
              <SoccerCard game={home.next} linked compact />
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}

async function LiveStrip() {
  let rows: LiveRow[] = [];
  try {
    rows = listOf<LiveRow>(await vsee("live/now?category=sports&hours=4&per_page=12"));
  } catch {
    rows = [];
  }
  return (
    <section className="mt-7">
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="font-[family-name:var(--font-fraunces)] text-2xl">Live now</h2>
        <Link href="/live" className="text-base text-[#f0b45a] underline decoration-[#f0b45a] underline-offset-4">See all</Link>
      </div>
      <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2">
        {rows.slice(0, 10).map((row) => (
          <Link key={row.channel.slug} href={`/ask?q=${encodeURIComponent(row.channel.name)}`} className="w-44 shrink-0 rounded-2xl border border-[#2e2a24] bg-[#191714] p-3">
            <p className="font-[family-name:var(--font-fraunces)] text-3xl">{row.channel.number}</p>
            <p className="text-base">{row.channel.name}</p>
            <p className="line-clamp-2 text-base text-[#d7c4a3]">{row.on_now?.title || "On now"}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}

async function NewStrip() {
  let items: LiveTitle[] = [];
  try {
    items = listOf<LiveTitle>(await vsee("new?per_page=12"));
  } catch {
    items = [];
  }
  const cards = items.map((item) => cardForCatalog(item)).filter((card) => card !== null);
  if (cards.length === 0) return null;
  return (
    <section className="mt-7">
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="font-[family-name:var(--font-fraunces)] text-2xl">New arrivals</h2>
        <Link href="/new" className="text-base text-[#f0b45a] underline decoration-[#f0b45a] underline-offset-4">See all</Link>
      </div>
      <div className="-mx-4 flex gap-4 overflow-x-auto px-4 py-2">
        {cards.slice(0, 12).map((card) => (
          <TitleCard key={card.path} card={card} />
        ))}
      </div>
    </section>
  );
}

function AwardStrip() {
  const awards = getAwards();
  const films = new Map(awards.films.map((film) => [film.id, film]));
  const bodies = new Map(awards.bodies.map((body) => [body.id, body.name]));
  const winners = awards.entries.filter((entry) => entry.result === "winner").slice(0, 12);
  if (winners.length === 0) return null;
  return (
    <section className="mt-7">
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="font-[family-name:var(--font-fraunces)] text-2xl">Awards</h2>
        <Link href="/awards" className="text-base text-[#f0b45a] underline decoration-[#f0b45a] underline-offset-4">See all</Link>
      </div>
      <div className="-mx-4 flex gap-4 overflow-x-auto px-4 py-2">
        {winners.map((entry) => {
          const verified = verifiedById(entry.filmId);
          if (verified) return <TitleCard key={entry.id} card={titleCard(verified)} />;
          const film = films.get(entry.filmId);
          const match = filmMatch(entry.filmId);
          const art = storedArtwork(entry.filmId);
          const body = bodies.get(entry.bodyId);
          return (
            <Link key={entry.id} href={`/awards?body=${entry.bodyId}&year=${entry.year}`} className="w-36 shrink-0">
              <PosterArt artwork={art.poster} backdrop={art.backdrop} title={film?.title || "Film"} sizes="144px" />
              <p className="mt-2 text-base leading-snug">{film?.title || "Film"}</p>
              <p className="text-base text-[#d7c4a3]">{[entry.year, body, match?.onVsee ? match.quality : ""].filter(Boolean).join(" · ")}</p>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

function HistoryStrip() {
  const eras = getGraph().eras.filter((era) => !era.parentId).slice(0, 8);
  if (eras.length === 0) {
    return (
      <Link href="/history" className="mt-7 block text-base text-[#f0b45a] underline">Browse history</Link>
    );
  }
  return (
    <section className="mt-7">
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="font-[family-name:var(--font-fraunces)] text-2xl">Browse history</h2>
        <Link href="/history" className="text-base text-[#f0b45a] underline decoration-[#f0b45a] underline-offset-4">See all</Link>
      </div>
      <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2">
        {eras.map((era) => (
          <Link key={era.id} href={`/history/${era.id}`} className="w-40 shrink-0 rounded-2xl border border-[#2e2a24] bg-[#191714] p-3">
            <p className="font-[family-name:var(--font-fraunces)] text-xl leading-tight">{era.name}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}
