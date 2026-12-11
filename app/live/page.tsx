import Link from "next/link";
import { Suspense } from "react";
import { LiveChannels, LiveWorth } from "@/components/LiveGuide";
import { ScoreRefresh } from "@/components/ScoreRefresh";
import { loadChannelPage, loadCuratedGuide } from "@/lib/live-feed";

const CATS = [
  ["sports", "Sports"],
  ["movies", "Movies"],
  ["news", "News"],
  ["entertainment", "Entertainment"],
  ["uk", "UK"],
  ["kids", "Kids"],
] as const;

export default function LivePage({ searchParams }: { searchParams: Promise<{ view?: string; category?: string; page?: string }> }) {
  return (
    <Suspense fallback={<p className="text-lg text-[#d7c4a3]">Loading the guide…</p>}>
      <LiveBody searchParams={searchParams} />
    </Suspense>
  );
}

async function LiveBody({ searchParams }: { searchParams: Promise<{ view?: string; category?: string; page?: string }> }) {
  const params = await searchParams;
  const all = params.view === "all";
  const category = CATS.some(([id]) => id === params.category) ? params.category || "sports" : "sports";
  const page = Math.max(1, Number.parseInt(params.page || "1", 10) || 1);
  return (
    <div>
      <h1 className="page-title">Live</h1>
      <p className="lede">Games, movies, and news worth watching. Times are Central. Classics, infomercials, and empty listings stay in All channels.</p>
      <nav aria-label="Guide" className="mt-4 flex flex-wrap gap-2">
        <Link href="/live" className="chip" aria-current={all ? undefined : "page"}>
          Worth watching
        </Link>
        <Link href="/live?view=all" className="chip" aria-current={all ? "page" : undefined}>
          All channels
        </Link>
      </nav>
      {all ? <ChannelView category={category} page={page} /> : <WorthView />}
    </div>
  );
}

async function WorthView() {
  const { guide, error } = await loadCuratedGuide();
  if (error) return <p className="mt-6 text-lg text-[#d7c4a3]">{error}</p>;
  return (
    <ScoreRefresh>
      <LiveWorth guide={guide} />
    </ScoreRefresh>
  );
}

async function ChannelView({ category, page }: { category: string; page: number }) {
  let rows: Awaited<ReturnType<typeof loadChannelPage>> | null = null;
  let error = "";
  try {
    rows = await loadChannelPage(category, page);
  } catch {
    error = "Live guide didn't respond.";
  }
  return (
    <div>
      <nav aria-label="Channel category" className="mt-3 flex flex-wrap gap-2">
        {CATS.map(([id, label]) => (
          <Link key={id} href={`/live?view=all&category=${id}`} className="chip" aria-current={id === category ? "page" : undefined}>
            {label}
          </Link>
        ))}
      </nav>
      {error ? <p className="mt-6 text-lg text-[#d7c4a3]">{error}</p> : null}
      {rows ? <LiveChannels rows={rows.rows} now={rows.now} category={category} page={page} hasMore={rows.hasMore} /> : null}
    </div>
  );
}
