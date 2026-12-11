import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { AskBar } from "@/components/AskBar";
import { Poster, Row } from "@/components/Poster";
import { SoccerCard } from "@/components/SoccerCard";
import { fromVseePoster } from "@/lib/artwork/resolve";
import { filmMatch, filmsByEra, getAwards, getGraph } from "@/lib/data/store";
import { selectHomeSoccer } from "@/lib/soccer-match";
import { weekOfSoccer } from "@/lib/soccer";
import { listOf, vsee, type LiveRow, type TitleCard } from "@/lib/vsee";

export default function HomePage() {
  return (
    <div>
      <p className="mb-3 text-lg text-[#d7c4a3]">Search a game, a channel, or a title.</p>
      <AskBar />
      <Suspense fallback={<p className="mt-7 text-base text-[#d7c4a3]">Loading soccer…</p>}>
        <Tonight />
      </Suspense>
      <LiveStrip />
      <NewStrip />
      <AwardStrip />
      <HistoryStrip />
      <Link href="/world" className="mt-7 block rounded-2xl border border-[#2e2a24] bg-[#191714] px-4 py-4">
        <p className="text-[11px] tracking-[0.16em] text-[#f0b45a] uppercase">Explore the world</p>
        <p className="font-[family-name:var(--font-fraunces)] text-2xl">Where stories are set</p>
      </Link>
      <div className="mt-4 flex gap-3 text-sm text-[#b4a898]">
        <Link href="/movies">Movies</Link>
        <Link href="/shows">Shows</Link>
        <Link href="/sports">US sports</Link>
      </div>
    </div>
  );
}

async function Tonight() {
  await connection();
  let games: Awaited<ReturnType<typeof weekOfSoccer>> = [];
  try {
    games = await weekOfSoccer();
  } catch {
    games = [];
  }
  const home = selectHomeSoccer(games, new Date());
  return (
    <section className="mt-7" aria-labelledby="tonight-soccer">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h2 id="tonight-soccer" className="font-[family-name:var(--font-fraunces)] text-xl">Tonight’s soccer</h2>
        <Link href="/soccer" className="inline-flex min-h-11 items-center text-base text-[#f0b45a]">Schedule</Link>
      </div>
      {home.kind === "tonight" ? (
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
    <Row title="Live now" href="/live">
      {rows.slice(0, 10).map((row) => (
        <Link key={row.channel.slug} href={`/ask?q=${encodeURIComponent(row.channel.name)}`} className="w-40 shrink-0 rounded-2xl border border-[#2e2a24] bg-[#191714] p-3">
          <p className="font-[family-name:var(--font-fraunces)] text-3xl">{row.channel.number}</p>
          <p className="truncate text-sm">{row.channel.name}</p>
          <p className="line-clamp-2 text-xs text-[#b4a898]">{row.on_now?.title || "On now"}</p>
        </Link>
      ))}
    </Row>
  );
}

async function NewStrip() {
  let items: TitleCard[] = [];
  try {
    items = listOf<TitleCard>(await vsee("new?per_page=12"));
  } catch {
    items = [];
  }
  return (
    <Row title="New arrivals" href="/new">
      {items.filter((item) => item.poster).slice(0, 12).map((item) => (
        <Poster key={item.slug} href={`/title/${item.type}/${item.slug}`} title={item.title} image={item.poster} meta={item.quality || ""} />
      ))}
    </Row>
  );
}

function AwardStrip() {
  const awards = getAwards();
  const films = new Map(awards.films.map((film) => [film.id, film]));
  const winners = awards.entries.filter((entry) => entry.result === "winner" && fromVseePoster(filmMatch(entry.filmId)?.poster)).slice(0, 12);
  if (winners.length === 0) return null;
  return (
    <Row title="Awards" href="/awards">
      {winners.map((entry) => {
        const film = films.get(entry.filmId);
        const match = filmMatch(entry.filmId);
        if (!match?.type || !match.slug) return null;
        return (
          <Poster
            key={entry.id}
            href={`/title/${match.type}/${match.slug}`}
            title={film?.title || "Film"}
            image={match?.poster}
            meta={String(entry.year)}
            badge={match?.quality || undefined}
          />
        );
      })}
    </Row>
  );
}

function HistoryStrip() {
  const eras = getGraph().eras.filter((era) => !era.parentId && filmsByEra(era.id).length > 0).slice(0, 8);
  if (eras.length === 0) {
    return (
      <Link href="/history" className="mt-7 block text-sm text-[#f0b45a]">Browse history</Link>
    );
  }
  return (
    <Row title="Browse history" href="/history">
      {eras.map((era) => (
        <Link key={era.id} href={`/history/${era.id}`} className="w-36 shrink-0 rounded-2xl border border-[#2e2a24] bg-[#191714] p-3">
          <p className="font-[family-name:var(--font-fraunces)] text-lg leading-tight">{era.name}</p>
          <p className="text-base text-[#d7c4a3]">{filmsByEra(era.id).length} verified</p>
        </Link>
      ))}
    </Row>
  );
}
