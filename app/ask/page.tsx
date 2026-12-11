import { Suspense } from "react";
import { AskBar } from "@/components/AskBar";
import { InstructionCard } from "@/components/InstructionCard";
import { resolveRequest } from "@/lib/resolve";
import { vsee } from "@/lib/vsee";

export default function AskPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  return (
    <Suspense fallback={<p className="text-base text-[#d7c4a3]">Looking that up…</p>}>
      <Answer searchParams={searchParams} />
    </Suspense>
  );
}

async function Answer({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const result = q
    ? await resolveRequest(q, (path) => vsee(path))
    : null;
  return (
    <div>
      <AskBar initial={q} autoFocus={!q} />
      <div className="mt-5">
        {result ? <InstructionCard result={result} /> : <p className="text-lg text-[#d7c4a3]">Search results show the channel or the app and the phrase.</p>}
      </div>
    </div>
  );
}
