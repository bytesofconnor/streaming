"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { WatchCard } from "@/components/WatchCard";
import type { FilmPreview } from "@/lib/films/preview";
import { replaceShallow } from "@/lib/nav/shallow";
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
import type { TitleRatings } from "@/lib/data/types";

type ListedAward = BrowseCard & { rating: TitleRatings | null; preview?: FilmPreview | null };

const FILTER_KEYS = ["region", "year", "decade", "result", "body", "cross", "order"];

function Check() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="chip-check h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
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

function queryUrl(query: BrowseQuery, clear = false): string {
  const next = clear ? new URLSearchParams() : new URLSearchParams(window.location.search);
  if (!clear) {
    for (const key of FILTER_KEYS) next.delete(key);
    if (query.region) next.set("region", query.region);
    if (query.year) next.set("year", String(query.year));
    if (query.decade) next.set("decade", String(query.decade));
    if (query.result && query.result !== "winner") next.set("result", query.result);
    if (query.body) next.set("body", query.body);
    if (query.cross) next.set("cross", query.cross);
    if (query.order === "oldest") next.set("order", "oldest");
  }
  const text = next.toString();
  return text ? `/awards?${text}` : "/awards";
}

export function AwardsBrowser({
  cards,
  primaryIds,
}: {
  cards: ListedAward[];
  primaryIds: string[];
}) {
  const params = useSearchParams();
  const [query, setQuery] = useState<BrowseQuery>(() => readQuery(params));
  const [hold, setHold] = useState(0);
  const contentRef = useRef<HTMLDivElement>(null);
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
  const dirty = Boolean(query.region || query.year || query.decade || query.body || query.cross || query.result !== "winner" || query.order === "oldest");

  useEffect(() => {
    function onPop() {
      setQuery(readQuery(new URLSearchParams(window.location.search)));
    }
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useLayoutEffect(() => {
    const next = contentRef.current?.offsetHeight ?? 0;
    setHold((current) => (next && next !== current ? next : current));
  }, [query, groups.length]);

  function commit(patch: BrowseQuery, extras?: { clear?: boolean }) {
    const next = extras?.clear ? readQuery(new URLSearchParams()) : { ...query, ...patch };
    const apply = () => {
      setQuery(next);
      replaceShallow(queryUrl(next, Boolean(extras?.clear)));
    };
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduced && typeof document.startViewTransition === "function") {
      try {
        document.startViewTransition(() => {
          flushSync(apply);
        });
      } catch {
        apply();
      }
    } else {
      apply();
    }
  }

  function chip(pressed: boolean, label: string, onClick: () => void) {
    return (
      <button
        type="button"
        aria-pressed={pressed}
        onClick={onClick}
        className={`filter-chip inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full px-4 text-base font-semibold ${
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
      <p className="text-base text-[#f6f1e7]" data-testid="award-count" aria-live="polite">
        {titles} {titles === 1 ? "title" : "titles"}
        {wins > 0 ? ` · ${wins} ${wins === 1 ? "win" : "wins"}` : ""}
        {" "}on vSeeBox. {query.order === "oldest" ? "Oldest ceremonies first." : "Newest ceremonies first."}
      </p>
      <div className="sticky top-0 z-20 -mx-4 mt-3 bg-[#0e0d0b]/95 px-4 py-3 backdrop-blur">
        <div className="flex items-center gap-2 overflow-x-auto pb-2">
          <span className="shrink-0 text-base font-semibold text-[#f0b45a]">Region</span>
          {CEREMONY_REGIONS.filter((region) => cards.some((card) => card.bodyRegion === region.id)).map((region) => (
            <span key={region.id}>
              {chip(query.region === region.id, region.label, () => commit({ region: query.region === region.id ? undefined : region.id }))}
            </span>
          ))}
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-2" role="group" aria-label="Year">
          <span className="shrink-0 text-base font-semibold text-[#f0b45a]">Year</span>
          {chip(!query.year && !query.decade, "All", () => commit({ year: undefined, decade: undefined }))}
          {years.map((year) => (
            <span key={year}>
              {chip(query.year === year, String(year), () => commit({ year: query.year === year ? undefined : year, decade: undefined }))}
            </span>
          ))}
          {decades.length > 0 ? (
            <label className="hidden shrink-0 items-center gap-2 text-base lg:inline-flex">
              Decade
              <select
                className="min-h-11 rounded-full border border-[#f6f1e7] bg-[#1a140c] px-3 text-base text-[#f6f1e7]"
                value={query.decade ? String(query.decade) : ""}
                onChange={(event) => {
                  const value = event.target.value;
                  commit({ decade: value ? Number(value) : undefined, year: undefined });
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
        <div className="flex items-center gap-2 overflow-x-auto pb-2" role="group" aria-label="Sort">
          <span className="shrink-0 text-base font-semibold text-[#f0b45a]">Sort</span>
          {chip(query.order !== "oldest", "Newest", () => commit({ order: "newest" }))}
          {chip(query.order === "oldest", "Oldest", () => commit({ order: "oldest" }))}
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-2">
          <span className="shrink-0 text-base font-semibold text-[#f0b45a]">Result</span>
          {chip(query.result === "winner" && !query.cross, "Winners", () => commit({ result: "winner", cross: undefined }))}
          {chip(query.result === "nominee" && !query.cross, "Nominations", () => commit({ result: "nominee", cross: undefined }))}
          {chip(query.result === "all" && !query.cross, "Wins and nominations", () => commit({ result: "all", cross: undefined }))}
          {chip(query.cross === "4k", "Winners in 4K", () => commit({ cross: query.cross === "4k" ? undefined : "4k", result: "winner" }))}
          {chip(query.cross === "cannes-oscars", "Cannes and Oscars", () => commit({ cross: query.cross === "cannes-oscars" ? undefined : "cannes-oscars", result: "winner" }))}
          {dirty ? chip(false, "Clear filters", () => commit({}, { clear: true })) : null}
        </div>
        <div className="flex items-center gap-2 overflow-x-auto">
          <span className="shrink-0 text-base font-semibold text-[#f0b45a]">Body</span>
          {primary.map((id) => (
            <span key={id}>
              {chip(query.body === id, bodies.get(id) || id, () => commit({ body: query.body === id ? undefined : id }))}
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
                    {chip(query.body === id, bodies.get(id) || id, () => commit({ body: query.body === id ? undefined : id }))}
                  </span>
                ))}
              </div>
            </details>
          ) : null}
        </div>
      </div>
      <div
        id="award-results"
        className="mt-4 scroll-mt-24"
        style={{ minHeight: hold || undefined, viewTransitionName: "award-results" }}
      >
        <div ref={contentRef}>
        {groups.length === 0 ? <p className="text-base text-[#f6f1e7]">Nothing on vSeeBox in this filter.</p> : null}
        {groups.map((group) => (
          <section key={group.year} className="mt-6">
            <h2 className="font-[family-name:var(--font-fraunces)] text-2xl">{group.heading}</h2>
            <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {group.cards.map((card) => {
                const full = card as ListedAward;
                return (
                  <li key={full.key} className="result-card">
                    <WatchCard
                      href={full.href}
                      title={full.title}
                      poster={full.posterUrl}
                      lines={[full.prizeLabel, full.ceremonyLabel].filter(Boolean)}
                      rating={full.rating}
                      quality={full.quality}
                      preview={full.preview}
                    />
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        </div>
      </div>
    </div>
  );
}
