import Link from "next/link";
import { Suspense } from "react";
import { listOf, vsee, type LiveRow } from "@/lib/vsee";

const CATS = ["sports", "movies", "news", "entertainment", "uk", "kids"];

export default function LivePage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  return (
    <Suspense fallback={<p className="text-sm text-[#b4a898]">Loading the guide…</p>}>
      <LiveBody searchParams={searchParams} />
    </Suspense>
  );
}

async function LiveBody({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const { category = "sports" } = await searchParams;
  const selected = CATS.includes(category) ? category : "sports";
  let rows: LiveRow[] = [];
  let error = "";
  try {
    rows = listOf<LiveRow>(await vsee(`live/now?category=${selected}&hours=4&per_page=40`));
  } catch {
    error = "Live guide didn't respond.";
  }
  return (
    <div>
      <h1 className="font-[family-name:var(--font-fraunces)] text-3xl">Live</h1>
      <div className="mt-3 flex gap-2 overflow-x-auto pb-2">
        {CATS.map((cat) => (
          <Link
            key={cat}
            href={`/live?category=${cat}`}
            className={`rounded-full px-3 py-1 text-sm capitalize ${cat === selected ? "bg-[#f0b45a] text-[#1a140c]" : "border border-[#2e2a24] text-[#b4a898]"}`}
          >
            {cat}
          </Link>
        ))}
      </div>
      {error ? <p className="mt-4 text-sm text-[#b4a898]">{error}</p> : null}
      <ul className="mt-2 space-y-2">
        {rows.map((row) => (
          <li key={row.channel.slug}>
            <Link href={`/ask?q=${encodeURIComponent(row.channel.name)}`} className="flex items-center gap-3 rounded-2xl border border-[#2e2a24] bg-[#191714] px-3 py-3">
              <span className="w-16 font-[family-name:var(--font-fraunces)] text-3xl">{row.channel.number}</span>
              <span className="min-w-0">
                <span className="block truncate">{row.channel.name}</span>
                <span className="block truncate text-sm text-[#b4a898]">{row.on_now?.title || "On now"}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
