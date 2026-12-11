import { Suspense } from "react";
import { AskBar } from "@/components/AskBar";
import { SearchResults } from "@/components/SearchResults";
import { search } from "@/lib/search/engine";
import { liveSources } from "@/lib/search/live";

export default function AskPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  return (
    <Suspense fallback={<p className="text-base text-[#d7c4a3]">Searching…</p>}>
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
    <div>
      <AskBar initial={q} autoFocus={!q} />
      <div className="mt-5">
        {result ? (
          <SearchResults groups={result.groups} />
        ) : (
          <p className="text-lg text-[#d7c4a3]">Results show the title, why it matched, and how to watch it.</p>
        )}
      </div>
    </div>
  );
}
