import Link from "next/link";
import type { Resolution } from "@/lib/data/types";

export function InstructionCard({ result }: { result: Resolution }) {
  const action = result.action;
  const watch = action?.kind === "tune"
    ? `${action.appName} · Ch ${action.channelNumber}`
    : action?.kind === "search"
      ? `${action.appName} · say “${action.phrase}”`
      : null;
  return (
    <article className="overflow-hidden rounded-3xl border border-[#2e2a24] bg-[#191714]">
      <div className="px-5 pt-5 pb-3">
        <h1 className="text-2xl leading-snug">{result.headline}</h1>
        {watch ? <p className="mt-2 text-3xl leading-snug text-[#f6f1e7]">{watch}</p> : null}
        {result.kicker ? <p className="mt-2 text-lg leading-snug text-[#d7c4a3]">{result.kicker}</p> : null}
        {result.detail ? <p className="mt-3 text-lg leading-relaxed text-[#d7c4a3]">{result.detail}</p> : null}
      </div>
      {action ? (
        <ol className="space-y-2 border-t border-[#2e2a24] px-5 py-4">
          {action.steps.map((step, index) => (
            <li key={step} className="flex gap-3 text-base">
              <span className="font-[family-name:var(--font-fraunces)] text-[#f0b45a]">{index + 1}</span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      ) : null}
      {result.alternatives.length > 0 ? (
        <div className="flex flex-wrap gap-2 border-t border-[#2e2a24] px-5 py-4">
          {result.alternatives.map((alt) => (
            <Link key={alt.href + alt.label} href={alt.href} className="inline-flex min-h-11 items-center rounded-full border border-[#d7c4a3] px-4 text-base text-[#d7c4a3]">
              {alt.label}
            </Link>
          ))}
        </div>
      ) : null}
    </article>
  );
}
