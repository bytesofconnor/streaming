import { Suspense } from "react";
import Link from "next/link";
import { AskBar } from "@/components/AskBar";
import { PosterArt } from "@/components/Artwork";
import { LiveNow } from "@/components/LiveGuide";
import { SoccerCard, SoccerSkeleton } from "@/components/SoccerCard";
import { Timeline } from "@/components/Timeline";
import { TitleCard } from "@/components/title/TitleCard";
import { filmMatch, getAwards, getGraph, storedArtwork } from "@/lib/data/store";
import { loadCuratedGuide } from "@/lib/live-feed";
import { weekOfSoccer, type SoccerHome } from "@/lib/soccer";
import { timelineModel } from "@/lib/timeline/model";
import { verifiedById } from "@/lib/title/catalog";
import { cardForCatalog, titleCard } from "@/lib/title/view";
import { listOf, vsee, type TitleCard as LiveTitle } from "@/lib/vsee";

export const maxDuration = 10;

export default function HomePage() {
  return (
    <div>
      <p className="mb-4 max-w-3xl text-lg text-[#d7c4a3] lg:text-xl">Search a game, a channel, or a title.</p>
      <AskBar />
      <Suspense fallback={<SoccerSkeleton />}>
        <Tonight />
      </Suspense>
      <LiveStrip />
      <NewStrip />
      <AwardStrip />
      <HistoryStrip />
      <Link href="/world" className="mt-10 block rounded-3xl border border-[#8a7d6c] bg-[#191714] px-5 py-5 lg:mt-14 lg:px-8 lg:py-7">
        <p className="text-base tracking-wide text-[#f0b45a] uppercase lg:text-lg">Explore the world</p>
        <p className="section-title mt-1">Where stories are set</p>
      </Link>
      <div className="mt-5 flex flex-wrap gap-3">
        <Link href="/movies" className="chip">Movies</Link>
        <Link href="/shows" className="chip">Shows</Link>
        <Link href="/directors" className="chip">Directors</Link>
        <Link href="/sports" className="chip">US sports</Link>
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
    <section className="mt-10 lg:mt-14" aria-labelledby="tonight-soccer">
      <div className="mb-3 flex items-end justify-between gap-4">
        <h2 id="tonight-soccer" className="section-title">Tonight’s soccer</h2>
        <Link href="/soccer" className="inline-flex min-h-11 items-center text-base text-[#f0b45a] underline decoration-2 underline-offset-4 lg:text-lg">
          Schedule
        </Link>
      </div>
      {!home ? <p className="text-lg">Scores didn’t load.</p> : home.kind === "tonight" ? (
        <ul className="grid gap-3 lg:grid-cols-2 lg:gap-4">
          {home.games.map((game) => (
            <li key={game.id}>
              <SoccerCard game={game} linked compact />
            </li>
          ))}
        </ul>
      ) : (
        <div>
          <p className="text-lg text-[#d7c4a3]">No soccer on tonight</p>
          {home.next ? (
            <div className="mt-4">
              <h3 className="section-title mb-3">Next match</h3>
              <SoccerCard game={home.next} linked compact />
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}

async function LiveStrip() {
  const { guide, error } = await loadCuratedGuide();
  if (error) {
    return (
      <section className="mt-10 lg:mt-14" aria-labelledby="live-now">
        <h2 id="live-now" className="section-title">Live now</h2>
        <p className="mt-3 text-lg text-[#d7c4a3]">{error}</p>
      </section>
    );
  }
  return <LiveNow guide={guide} />;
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
    <section className="mt-10 lg:mt-14">
      <div className="mb-3 flex items-end justify-between gap-4">
        <h2 className="section-title">New arrivals</h2>
        <Link href="/new" className="inline-flex min-h-11 items-center text-base text-[#f0b45a] underline decoration-2 underline-offset-4 lg:text-lg">See all</Link>
      </div>
      <div className="-mx-4 flex gap-4 overflow-x-auto px-4 py-3 sm:-mx-6 sm:px-6 lg:mx-0 lg:gap-5 lg:px-1">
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
    <section className="mt-10 lg:mt-14">
      <div className="mb-3 flex items-end justify-between gap-4">
        <h2 className="section-title">Awards</h2>
        <Link href="/awards" className="inline-flex min-h-11 items-center text-base text-[#f0b45a] underline decoration-2 underline-offset-4 lg:text-lg">See all</Link>
      </div>
      <div className="-mx-4 flex gap-4 overflow-x-auto px-4 py-3 sm:-mx-6 sm:px-6 lg:mx-0 lg:gap-5 lg:px-1">
        {winners.map((entry) => {
          const verified = verifiedById(entry.filmId);
          if (verified) return <TitleCard key={entry.id} card={titleCard(verified)} />;
          const film = films.get(entry.filmId);
          const match = filmMatch(entry.filmId);
          const art = storedArtwork(entry.filmId);
          const body = bodies.get(entry.bodyId);
          return (
            <Link key={entry.id} href={`/awards?body=${entry.bodyId}&year=${entry.year}`} className="w-36 shrink-0 sm:w-44 lg:w-52">
              <PosterArt artwork={art.poster} backdrop={art.backdrop} title={film?.title || "Film"} sizes="(min-width: 1024px) 208px, 144px" />
              <p className="mt-2 text-base leading-snug lg:text-lg">{film?.title || "Film"}</p>
              <p className="text-base text-[#d7c4a3] lg:text-lg">{[entry.year, body, match?.onVsee ? match.quality : ""].filter(Boolean).join(" · ")}</p>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

function HistoryStrip() {
  const graph = getGraph();
  if (graph.eras.length === 0) {
    return (
      <Link href="/history" className="mt-10 inline-flex min-h-11 items-center text-base text-[#f0b45a] underline lg:text-lg">Browse history</Link>
    );
  }
  const timeline = timelineModel();
  return (
    <section className="mt-10 lg:mt-14">
      <div className="mb-1 flex items-end justify-between gap-4">
        <h2 className="section-title">Browse history</h2>
        <Link href="/history" className="inline-flex min-h-11 items-center text-base text-[#f0b45a] underline decoration-2 underline-offset-4 lg:text-lg">
          Full timeline
        </Link>
      </div>
      <Timeline eras={timeline.eras} todayYear={timeline.todayYear} variant="preview" />
    </section>
  );
}
