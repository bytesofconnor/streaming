"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { WatchCard } from "@/components/WatchCard";
import {
  CEREMONY_REGIONS,
  decadeChoices,
  filterBrowse,
  groupBrowse,
  titleCount,
  winCount,
  type BrowseCard,
  type BrowseQuery,
} from "@/lib/awards/browse";
import { categoryLine } from "@/lib/awards/present";
import type { TitleRatings } from "@/lib/data/types";

type ListedAward = BrowseCard & { rating: TitleRatings | null };

function Check() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 8.5 6.5 12 13 4" />
    </svg>
  );
}

function readQuery(params: URLSearchParams): BrowseQuery {
  const year = Number(params.get("year"));
  const decade = Number(params.get("decade"));
  const result = params.get("result");
  const cross = params.get("cross");
  const order = params.get("order");
  return {
    region: params.get("region") || undefined,
    year: Number.isInteger(year) && year > 1900 ? year : undefined,
    decade: Number.isInteger(decade) && decade >= 1900 ? decade : undefined,
    result: result === "nominee" || result === "all" ? result : "winner",
    body: params.get("body") || undefined,
    cross: cross === "4k" || cross === "cannes-oscars" ? cross : undefined,
    order: order === "oldest" ? "oldest" : "newest",
  };
}

export function AwardsBrowser({
  cards,
  primaryIds,
}: {
  cards: ListedAward[];
  primaryIds: string[];
}) {
  const params = useSearchParams();
  const router = useRouter();
  const query = readQuery(params);
  const filtered = filterBrowse(cards, query);
  const groups = groupBrowse(filtered, query);
  const years = [...new Set(cards.map((card) => card.ceremonyYear))].sort((a, b) => b - a);
  const decades = decadeChoices(years);
  const bodies = new Map<string, string>();
  for (const card of cards) bodies.set(card.bodyId, card.bodyName);
  const primary = primaryIds.filter((id) => bodies.has(id));
  const more = [...bodies.keys()].filter((id) => !primary.includes(id));
  const titles = titleCount(filtered);
  const wins = winCount(filtered);
  const dirty = params.toString().length > 0;
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    document.getElementById("award-results")?.scrollIntoView({ block: "start" });
  }, [params]);

  function write(patch: BrowseQuery, extras?: { clear?: boolean }) {
    if (extras?.clear) {
      router.replace("/awards", { scroll: false });
      return;
    }
    const next = new URLSearchParams(params.toString());
    const apply = (key: string, value: string | number | undefined) => {
      if (value === undefined || value === "") next.delete(key);
      else next.set(key, String(value));
    };
    if ("region" in patch) apply("region", patch.region);
    if ("year" in patch) apply("year", patch.year);
    if ("decade" in patch) apply("decade", patch.decade);
    if ("result" in patch) apply("result", patch.result === "winner" ? undefined : patch.result);
    if ("body" in patch) apply("body", patch.body);
    if ("cross" in patch) apply("cross", patch.cross);
    if ("order" in patch) apply("order", patch.order === "newest" ? undefined : patch.order);
    const text = next.toString();
    router.replace(text ? `/awards?${text}` : "/awards", { scroll: false });
  }

  function chip(pressed: boolean, label: string, onClick: () => void) {
    return (
      <button
        type="button"
        aria-pressed={pressed}
        onClick={onClick}
        className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full px-4 text-base font-semibold ${
          pressed ? "bg-[#f0b45a] text-[#1a140c]" : "border border-[#f6f1e7] text-[#f6f1e7]"
        }`}
      >
        {pressed ? <Check /> : null}
        {label}
      </button>
    );
  }

  return (
    <div>
      <h1 className="font-[family-name:var(--font-fraunces)] text-3xl">Awards</h1>
      <p className="mt-1 text-base text-[#f6f1e7]" data-testid="award-count">
        {titles} {titles === 1 ? "title" : "titles"}
        {wins > 0 ? ` · ${wins} ${wins === 1 ? "win" : "wins"}` : ""}
        {" "}on vSeeBox. {query.order === "oldest" ? "Oldest ceremonies first." : "Newest ceremonies first."}
      </p>
      <div className="sticky top-0 z-20 -mx-4 mt-3 bg-[#0e0d0b]/95 px-4 py-3 backdrop-blur">
        <div className="flex items-center gap-2 overflow-x-auto pb-2">
          <span className="shrink-0 text-base font-semibold text-[#f0b45a]">Region</span>
          {CEREMONY_REGIONS.filter((region) => cards.some((card) => card.bodyRegion === region.id)).map((region) => (
            <span key={region.id}>
              {chip(query.region === region.id, region.label, () => write({ region: query.region === region.id ? undefined : region.id }))}
            </span>
          ))}
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-2">
          <span className="shrink-0 text-base font-semibold text-[#f0b45a]">Year</span>
          {chip(!query.year && !query.decade, "All", () => write({ year: undefined, decade: undefined }))}
          {years.map((year) => (
            <span key={year}>
              {chip(query.year === year, String(year), () => write({ year: query.year === year ? undefined : year, decade: undefined }))}
            </span>
          ))}
          {chip(query.order !== "oldest", "Newest", () => write({ order: "newest" }))}
          {chip(query.order === "oldest", "Oldest", () => write({ order: "oldest" }))}
          {decades.length > 0 ? (
            <label className="hidden shrink-0 items-center gap-2 text-base lg:inline-flex">
              Decade
              <select
                className="min-h-11 rounded-full border border-[#f6f1e7] bg-[#1a140c] px-3 text-base text-[#f6f1e7]"
                value={query.decade ? String(query.decade) : ""}
                onChange={(event) => {
                  const value = event.target.value;
                  write({ decade: value ? Number(value) : undefined, year: undefined });
                }}
              >
                <option value="">All decades</option>
                {decades.map((decade) => (
                  <option key={decade.id} value={decade.id}>{decade.label}</option>
                ))}
              </select>
            </label>
          ) : null}
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-2">
          <span className="shrink-0 text-base font-semibold text-[#f0b45a]">Result</span>
          {chip(query.result === "winner" && !query.cross, "Winners", () => write({ result: "winner", cross: undefined }))}
          {chip(query.result === "nominee" && !query.cross, "Nominations", () => write({ result: "nominee", cross: undefined }))}
          {chip(query.result === "all" && !query.cross, "Wins and nominations", () => write({ result: "all", cross: undefined }))}
          {chip(query.cross === "4k", "Winners in 4K", () => write({ cross: query.cross === "4k" ? undefined : "4k", result: "winner" }))}
          {chip(query.cross === "cannes-oscars", "Cannes and Oscars", () => write({ cross: query.cross === "cannes-oscars" ? undefined : "cannes-oscars", result: "winner" }))}
          {dirty ? chip(false, "Clear filters", () => write({}, { clear: true })) : null}
        </div>
        <div className="flex items-center gap-2 overflow-x-auto">
          <span className="shrink-0 text-base font-semibold text-[#f0b45a]">Body</span>
          {primary.map((id) => (
            <span key={id}>
              {chip(query.body === id, bodies.get(id) || id, () => write({ body: query.body === id ? undefined : id }))}
            </span>
          ))}
          {more.length > 0 ? (
            <details className="shrink-0" {...(query.body && more.includes(query.body) ? { open: true } : {})}>
              <summary className="inline-flex min-h-11 cursor-pointer items-center rounded-full border border-[#f6f1e7] px-4 text-base font-semibold text-[#f6f1e7]">
                More festivals
              </summary>
              <div className="mt-2 flex gap-2">
                {more.map((id) => (
                  <span key={id}>
                    {chip(query.body === id, bodies.get(id) || id, () => write({ body: query.body === id ? undefined : id }))}
                  </span>
                ))}
              </div>
            </details>
          ) : null}
        </div>
      </div>
      <div id="award-results" className="mt-4 scroll-mt-24">
        {groups.length === 0 ? <p className="text-base text-[#f6f1e7]">Nothing on vSeeBox in this filter.</p> : null}
        {groups.map((group) => (
          <section key={group.year} className="mt-6">
            <h2 className="font-[family-name:var(--font-fraunces)] text-2xl">{group.heading}</h2>
            <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {group.cards.map((card) => (
                <li key={card.key}>
                  <WatchCard
                    href={card.href}
                    title={card.title}
                    poster={card.posterUrl}
                    lines={[
                      card.filmYear ? `Release year ${card.filmYear}` : "",
                      `Ceremony ${card.ceremonyYear}`,
                      `${card.bodyName} · ${categoryLine(card.categories)}`,
                    ].filter(Boolean)}
                    rating={(card as ListedAward).rating}
                    quality={card.quality}
                  />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
