import Link from "next/link";
import { filmsByEra, getGraph } from "@/lib/data/store";

export default function HistoryPage() {
  const graph = getGraph();
  const count = (eraId: string) => filmsByEra(eraId).length;
  const visible = graph.eras.filter((era) => count(era.id) > 0);
  const top = visible.filter((era) => !era.parentId);
  const past = top.filter((era) => era.end <= graph.todayYear && era.id !== "future" && era.id !== "technology");
  const tech = top.filter((era) => era.id === "technology");
  const future = top.filter((era) => era.id === "future");
  return (
    <div>
      <h1 className="font-[family-name:var(--font-fraunces)] text-3xl">History</h1>
      <p className="mt-2 max-w-2xl text-base leading-relaxed text-[#d7c4a3]">
        Films and shows by the period they are set in. Every title is on vSeeBox, and a tag is here only when a Wikipedia category or Wikidata statement says so.
      </p>
      <div className="mt-5 flex gap-3 overflow-x-auto pb-2">
        {past.map((era) => (
          <Link key={era.id} href={`/history/${era.id}`} className="w-40 shrink-0 rounded-2xl border border-[#2e2a24] bg-[#191714] p-3">
            <p className="text-base text-[#d7c4a3]">{era.start < 0 ? `${Math.abs(era.start)} BCE` : era.start}</p>
            <p className="font-[family-name:var(--font-fraunces)] text-xl leading-tight">{era.name}</p>
            <p className="text-base text-[#d7c4a3]">{count(era.id)} verified</p>
          </Link>
        ))}
        <div className="grid w-24 shrink-0 place-items-center rounded-2xl border border-[#f0b45a] text-center text-base text-[#f0b45a]">
          Today
          <br />
          {graph.todayYear}
        </div>
        {tech.map((era) => (
          <Link key={era.id} href={`/history/${era.id}`} className="w-40 shrink-0 rounded-2xl border border-[#2e2a24] bg-[#191714] p-3">
            <p className="font-[family-name:var(--font-fraunces)] text-xl leading-tight">{era.name}</p>
            <p className="text-base text-[#d7c4a3]">{count(era.id)} verified</p>
          </Link>
        ))}
        {future.map((era) => (
          <Link key={era.id} href={`/history/${era.id}`} className="w-40 shrink-0 rounded-2xl border border-[#2e2a24] bg-[#191714] p-3">
            <p className="text-base text-[#d7c4a3]">Fiction</p>
            <p className="font-[family-name:var(--font-fraunces)] text-xl leading-tight">{era.name}</p>
            <p className="text-base text-[#d7c4a3]">{count(era.id)} verified</p>
          </Link>
        ))}
      </div>
      <ul className="mt-4 space-y-1">
        {visible.map((era) => (
          <li key={era.id}>
            <Link href={`/history/${era.id}`} className="flex min-h-11 items-center justify-between gap-3 rounded-xl px-1">
              <span className={era.parentId ? "pl-4 text-base text-[#d7c4a3]" : "text-base"}>{era.name}</span>
              <span className="text-base text-[#d7c4a3]">{count(era.id)} verified</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
