import { Suspense } from "react";
import { AskBar } from "@/components/AskBar";
import { SearchResults } from "@/components/SearchResults";
import { search } from "@/lib/search/engine";
import { liveSources } from "@/lib/search/live";

export default function AskPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  return (
    <Suspense fallback={<p className="text-base text-[#d7c4a3] lg:text-lg">Searching…</p>}>
      <Answer searchParams={searchParams} />
    </Suspense>
  );
}

async function Answer({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  let result = null;
  if (q) {
    try {
      result = await search(q, liveSources());
    } catch {
      result = null;
    }
  }
  return (
    <div className="mx-auto max-w-4xl">
      <AskBar initial={q} autoFocus={!q} />
      <div className="mt-6">
        {result ? (
          <SearchResults groups={result.groups} />
        ) : (
          <p className="text-lg text-[#d7c4a3] lg:text-xl">Results show the title, why it matched, and how to watch it.</p>
        )}
      </div>
    </div>
  );
}
