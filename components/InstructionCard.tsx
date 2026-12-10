import Link from "next/link";
import type { Resolution } from "@/lib/data/types";

export function InstructionCard({ result }: { result: Resolution }) {
  const action = result.action;
  const number = action?.kind === "tune" ? action.channelNumber : null;
  return (
    <article className="overflow-hidden rounded-3xl border border-[#2e2a24] bg-[#191714]">
      <div className="px-5 pt-5 pb-3">
        <p className="text-[11px] tracking-[0.18em] text-[#f0b45a] uppercase">{result.kicker}</p>
        {number ? (
          <p className="font-[family-name:var(--font-fraunces)] text-[92px] leading-none text-[#f6f1e7]">
            {number}
          </p>
        ) : (
          <h1 className="font-[family-name:var(--font-fraunces)] text-4xl leading-tight">{result.headline}</h1>
        )}
        {number ? <p className="mt-1 text-lg text-[#f6f1e7]">{result.kicker}</p> : null}
        {result.detail ? <p className="mt-3 text-sm leading-relaxed text-[#b4a898]">{result.detail}</p> : null}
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
            <Link key={alt.href + alt.label} href={alt.href} className="rounded-full border border-[#2e2a24] px-3 py-1 text-sm text-[#b4a898]">
              {alt.label}
            </Link>
          ))}
        </div>
      ) : null}
    </article>
  );
}
