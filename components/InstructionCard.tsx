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
    <article className="overflow-hidden rounded-3xl border border-[#8a7d6c] bg-[#191714]">
      <div className="px-5 pt-5 pb-4 lg:px-8 lg:pt-7">
        <h1 className="section-title leading-snug">{result.headline}</h1>
        {watch ? <p className="mt-3 font-[family-name:var(--font-fraunces)] text-4xl leading-tight text-[#f6f1e7] lg:text-6xl">{watch}</p> : null}
        {result.kicker ? <p className="mt-3 text-lg leading-snug text-[#d7c4a3] lg:text-xl">{result.kicker}</p> : null}
        {result.detail ? <p className="mt-3 text-lg leading-relaxed text-[#d7c4a3] lg:text-xl">{result.detail}</p> : null}
      </div>
      {action ? (
        <ol className="space-y-3 border-t border-[#8a7d6c] px-5 py-4 lg:px-8">
          {action.steps.map((step, index) => (
            <li key={step} className="flex gap-3 text-base lg:text-lg">
              <span className="font-[family-name:var(--font-fraunces)] text-[#f0b45a]">{index + 1}</span>
              <span className="wrap">{step}</span>
            </li>
          ))}
        </ol>
      ) : null}
      {result.alternatives.length > 0 ? (
        <div className="flex flex-wrap gap-2 border-t border-[#8a7d6c] px-5 py-4 lg:px-8">
          {result.alternatives.map((alt) => (
            <Link key={alt.href + alt.label} href={alt.href} className="chip">
              {alt.label}
            </Link>
          ))}
        </div>
      ) : null}
    </article>
  );
}
