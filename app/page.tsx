import Link from "next/link";
import { AskBar } from "@/components/AskBar";
import { Poster, Row } from "@/components/Poster";
import { filmMatch, getAwards, getGraph, storedArtwork } from "@/lib/data/store";
import { kickoffLabel, weekOfSoccer } from "@/lib/soccer";
import { listOf, vsee, type LiveRow, type TitleCard } from "@/lib/vsee";

export default function HomePage() {
  return (
    <div>
      <p className="mb-3 text-lg text-[#d7c4a3]">Search a game, a channel, or a title.</p>
      <AskBar />
      <Tonight />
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
  let games: Awaited<ReturnType<typeof weekOfSoccer>> = [];
  try {
    games = (await weekOfSoccer()).slice(0, 4);
  } catch {
    games = [];
  }
  if (games.length === 0) return null;
  return (
    <section className="mt-7">
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="font-[family-name:var(--font-fraunces)] text-xl">Tonight’s football</h2>
        <Link href="/football" className="text-xs text-[#f0b45a]">Week</Link>
      </div>
      <div className="space-y-2">
        {games.map((game) => (
          <Link key={game.id} href="/football" className="flex items-center gap-3 rounded-2xl border border-[#2e2a24] bg-[#191714] px-3 py-2">
            <div className="min-w-0 flex-1">
              <p className="text-[10px] tracking-wide text-[#b4a898] uppercase">{game.league}</p>
              <p className="truncate text-sm">{game.away.name} · {game.home.name}</p>
              <p className="text-xs text-[#b4a898]">{kickoffLabel(game.start)}</p>
            </div>
            <p className="font-[family-name:var(--font-fraunces)] text-3xl text-[#f0b45a]">
              {game.channel ? game.channel.number : "—"}
            </p>
          </Link>
        ))}
      </div>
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
      {items.slice(0, 12).map((item) => (
        <Poster key={item.slug} href={`/title/${item.type}/${item.slug}`} title={item.title} image={item.poster} meta={item.quality || ""} />
      ))}
    </Row>
  );
}

function AwardStrip() {
  const awards = getAwards();
  const films = new Map(awards.films.map((film) => [film.id, film]));
  const winners = awards.entries.filter((entry) => entry.result === "winner").slice(0, 12);
  if (winners.length === 0) return null;
  return (
    <Row title="Awards" href="/awards">
      {winners.map((entry) => {
        const film = films.get(entry.filmId);
        const match = filmMatch(entry.filmId);
        const art = storedArtwork(entry.filmId);
        return (
          <Poster
            key={entry.id}
            href="/awards"
            title={film?.title || "Film"}
            artwork={art.poster}
            backdrop={art.backdrop}
            meta={String(entry.year)}
            badge={match?.checked ? (match.onVsee ? match.quality || "On vSeeBox" : "Not on vSeeBox") : undefined}
          />
        );
      })}
    </Row>
  );
}

function HistoryStrip() {
  const eras = getGraph().eras.filter((era) => !era.parentId).slice(0, 8);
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
        </Link>
      ))}
    </Row>
  );
}
