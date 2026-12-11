import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { AskBar } from "@/components/AskBar";
import { HomeAwards, type HomeAwardCard } from "@/components/HomeAwards";
import { LiveNow, TonightSports } from "@/components/LiveGuide";
import { OrderedPicks } from "@/components/OrderedPicks";
import { OscarContenders } from "@/components/OscarContenders";
import { ScoreRefresh } from "@/components/ScoreRefresh";
import { SoccerCard, SoccerSkeleton } from "@/components/SoccerCard";
import { HistoryPreview } from "@/components/history/HistoryPreview";
import { WatchCard } from "@/components/WatchCard";
import { onBoxAwards } from "@/lib/awards/catalog";
import { oscarContenderRailModel } from "@/lib/awards/oscar-contenders";
import { getGraph, getReleases, ratingForImdb } from "@/lib/data/store";
import { loadCuratedGuide } from "@/lib/live-feed";
import { filmPreview, releasePreview } from "@/lib/films/preview";
import { soccerOnNow, type LivePick } from "@/lib/live-guide";
import { currentReleases, releasedLabel } from "@/lib/releases/select";
import { weekOfSoccer, type SoccerGame, type SoccerHome } from "@/lib/soccer";
import { namesMatch } from "@/lib/team-match";
import { timelineModel } from "@/lib/timeline/model";

export const maxDuration = 10;

export default function HomePage() {
  return (
    <div>
      <p className="mb-4 max-w-3xl text-lg text-[#d7c4a3] lg:text-xl">Search a game, a channel, or a title.</p>
      <AskBar />
      <ScoreRefresh>
        <Suspense fallback={<SoccerSkeleton />}>
          <HomeSports />
        </Suspense>
      </ScoreRefresh>
      <Suspense fallback={<p className="mt-10 text-base text-[#f6f1e7]">Opening new releases…</p>}>
        <NewStrip />
      </Suspense>
      <Suspense fallback={<p className="mt-10 text-base text-[#f6f1e7]">Opening awards…</p>}>
        <AwardStrip />
      </Suspense>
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

function sameFixture(game: SoccerGame, pick: LivePick) {
  if (!pick.teams) return false;
  const [left, right] = pick.teams;
  return (namesMatch(game.home.name, left) && namesMatch(game.away.name, right))
    || (namesMatch(game.home.name, right) && namesMatch(game.away.name, left));
}

async function HomeSports() {
  const [home, curated] = await Promise.all([
    weekOfSoccer().then((week) => week.home).catch(() => null as SoccerHome | null),
    loadCuratedGuide(),
  ]);
  const listed = home?.kind === "tonight" ? home.games : [];
  const extra = soccerOnNow(curated.guide).filter((pick) => !/college|ncaa/i.test(`${pick.league || ""} ${pick.title}`) && !listed.some((game) => sameFixture(game, pick)));
  return (
    <>
      <section className="mt-10 lg:mt-14" aria-labelledby="tonight-soccer">
        <div className="mb-3 flex items-end justify-between gap-4">
          <h2 id="tonight-soccer" className="section-title">Tonight’s soccer</h2>
          <Link href="/soccer" className="inline-flex min-h-11 items-center text-base text-[#f0b45a] underline decoration-2 underline-offset-4 lg:text-lg">
            Schedule
          </Link>
        </div>
        {!home && extra.length === 0 ? <p className="text-lg">Scores didn’t load.</p> : (
          <>
            {listed.length > 0 ? (
              <ul className="grid gap-3 lg:grid-cols-2 lg:gap-4">
                {listed.map((game) => (
                  <li key={game.id}>
                    <SoccerCard game={game} linked compact />
                  </li>
                ))}
              </ul>
            ) : (
              <div>
                <p className="text-lg text-[#d7c4a3]">No soccer on tonight</p>
                {home?.kind === "none" && home.next ? (
                  <div className="mt-4">
                    <h3 className="section-title mb-3">Next match</h3>
                    <SoccerCard game={home.next} linked compact />
                  </div>
                ) : null}
              </div>
            )}
            {extra.length > 0 ? (
              <div className="mt-4">
                <OrderedPicks picks={extra.map((pick) => ({ ...pick, artwork: null }))} now={curated.guide.now} />
              </div>
            ) : null}
          </>
        )}
      </section>
      {curated.error ? (
        <section className="mt-10 lg:mt-14" aria-labelledby="live-now">
          <h2 id="live-now" className="section-title">Live now</h2>
          <p className="mt-3 text-lg text-[#d7c4a3]">{curated.error}</p>
        </section>
      ) : (
        <>
          <TonightSports guide={curated.guide} />
          <LiveNow guide={curated.guide} />
        </>
      )}
    </>
  );
}

async function NewStrip() {
  await connection();
  const titles = currentReleases(getReleases().titles).slice(0, 12);
  if (titles.length === 0) return null;
  return (
    <section className="mt-10 lg:mt-14">
      <div className="mb-3 flex items-end justify-between gap-4">
        <h2 className="section-title">New releases</h2>
        <Link href="/new" className="inline-flex min-h-11 items-center text-base text-[#f0b45a] underline decoration-2 underline-offset-4 lg:text-lg">See all</Link>
      </div>
      <div className="-mx-4 flex gap-4 overflow-x-auto px-4 py-3 sm:-mx-6 sm:px-6 lg:mx-0 lg:gap-5 lg:px-1">
        {titles.map((title) => (
          <WatchCard
            key={`${title.type}-${title.slug}`}
            layout="rail"
            href={title.type === "show" ? `/show/${title.slug}` : `/film/${title.slug}`}
            title={title.title}
            poster={title.poster}
            lines={[releasedLabel(title.releaseDate, title.precision) || ""].filter(Boolean)}
            rating={ratingForImdb(title.imdbId)}
            quality={title.quality}
            preview={releasePreview(title)}
          />
        ))}
      </div>
    </section>
  );
}

function AwardStrip() {
  const cards: HomeAwardCard[] = onBoxAwards().map((card) => ({
    key: card.key,
    filmId: card.filmId,
    bodyId: card.bodyId,
    bodyName: card.bodyName,
    ceremonyYear: card.ceremonyYear,
    filmYear: card.filmYear,
    title: card.title,
    heading: card.heading,
    categories: card.categories,
    posterUrl: card.posterUrl,
    href: card.href,
    quality: card.quality,
    rating: card.rating,
    prizeLabel: card.prizeLabel,
    ceremonyLabel: card.ceremonyLabel,
    preview: filmPreview(card.filmId, { quality: card.quality }),
  }));
  if (cards.length === 0) return null;
  const rail = oscarContenderRailModel();
  return (
    <HomeAwards cards={cards} showPredictions={rail.items.length > 0}>
      <OscarContenders items={rail.items} asOf={rail.asOf} status={rail.status} seeAllHref={rail.seeAllHref} />
    </HomeAwards>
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
    <section className="mt-10 min-w-0 max-w-full lg:mt-12" aria-labelledby="browse-history">
      <div className="mb-2 flex min-w-0 items-end justify-between gap-3">
        <h2 id="browse-history" className="section-title min-w-0">Browse history</h2>
        <Link href="/history" className="inline-flex min-h-11 shrink-0 items-center text-base text-[#f0b45a] underline decoration-2 underline-offset-4 lg:text-lg">
          Full timeline
        </Link>
      </div>
      <HistoryPreview eras={timeline.eras} todayYear={timeline.todayYear} />
    </section>
  );
}
