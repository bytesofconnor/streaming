"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { FeatureCollection } from "geojson";
import { MapExplorer } from "@/components/MapExplorer";
import { PosterArt } from "@/components/Artwork";
import type { Artwork } from "@/lib/data/types";

export type WorldMode = "made" | "set" | "both";

export type WorldTitle = {
  id: string;
  type: "movie" | "show";
  title: string;
  year: number | null;
  path: string;
  poster: string | null;
  madeIn: string[];
  setIn: string[];
  filmedIn: string[];
  historicalMade?: string[];
  madeFromText: boolean;
  setFromText: boolean;
};

type Country = { iso2: string; name: string };

type Props = {
  geo: FeatureCollection;
  titles: WorldTitle[];
  countries: Country[];
  total: number;
};

const MODES: { id: WorldMode; label: string }[] = [
  { id: "made", label: "Made in" },
  { id: "set", label: "Set in" },
  { id: "both", label: "Both" },
];

function posterArt(url: string | null): Artwork | null {
  if (!url) return null;
  return { role: "poster", url, source: "watchonvseebox", sourceField: "poster" };
}

function isosFor(title: WorldTitle, mode: WorldMode): string[] {
  if (mode === "made") return title.madeIn;
  if (mode === "set") return title.setIn;
  return [...new Set([...title.madeIn, ...title.setIn])];
}

function listIds(title: WorldTitle, mode: WorldMode): string[] {
  const modern = isosFor(title, mode);
  if (mode === "set") return modern;
  return [...modern, ...(title.historicalMade || [])];
}

export function CountryTitleList({ titles }: { titles: WorldTitle[] }) {
  if (!titles.length) {
    return <p className="mt-4 text-base text-[#d7c4a3] lg:text-lg">No on-box titles for this view.</p>;
  }
  return (
    <ul className="mt-4 grid list-none gap-3 sm:grid-cols-2">
      {titles.map((title) => {
        const heading = title.year ? `${title.title} (${title.year})` : title.title;
        const notes = [];
        if (title.madeIn.length) notes.push(title.madeFromText ? "Made here, from Wikipedia text" : "Made here");
        if (title.setIn.length) notes.push(title.setFromText ? "Set here, from Wikipedia text" : "Set here");
        if (title.filmedIn.length) notes.push("Filmed here");
        const art = posterArt(title.poster);
        return (
          <li key={title.id} className="rounded-2xl border border-[#8a7d6c] bg-[#191714] p-4">
            <Link href={title.path} className="flex items-start gap-4">
              {art ? (
                <span className="w-16 shrink-0 sm:w-20">
                  <PosterArt artwork={art} title="" sizes="80px" />
                </span>
              ) : null}
              <span className="min-w-0">
                <span className="block text-base underline decoration-[#f0b45a] decoration-2 underline-offset-4 lg:text-lg">{heading}</span>
                {notes.length ? <span className="mt-1 block text-base text-[#d7c4a3]">{notes.join(" · ")}</span> : null}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function WorldBrowser({ geo, titles, countries, total }: Props) {
  const [mode, setMode] = useState<WorldMode>("made");
  const [selected, setSelected] = useState<string | null>(null);
  const panelRef = useRef<HTMLHeadingElement>(null);
  const groupId = useId();
  const names = useMemo(() => new Map(countries.map((country) => [country.iso2, country.name])), [countries]);

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const title of titles) {
      for (const iso of isosFor(title, mode)) map.set(iso, (map.get(iso) || 0) + 1);
    }
    return map;
  }, [titles, mode]);

  const listCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const title of titles) {
      for (const iso of listIds(title, mode)) map.set(iso, (map.get(iso) || 0) + 1);
    }
    return map;
  }, [titles, mode]);

  const ranked = [...listCounts.entries()].sort((a, b) => b[1] - a[1] || (names.get(a[0]) || a[0]).localeCompare(names.get(b[0]) || b[0]));
  const modernRanked = ranked.filter(([iso]) => !iso.startsWith("hist:")).slice(0, 12);
  const historicalRanked = ranked.filter(([iso]) => iso.startsWith("hist:"));
  const tagged = titles.filter((title) => listIds(title, mode).length).length;
  const coverage = mode === "made"
    ? `${tagged} of ${total} titles tagged with a country of origin`
    : mode === "set"
      ? `${tagged} of ${total} titles tagged with a narrative location`
      : `${tagged} of ${total} titles tagged`;

  const selectedName = selected ? names.get(selected) || selected : "";
  const selectedTitles = selected
    ? titles
      .filter((title) => listIds(title, mode).includes(selected))
      .map((title) => ({
        ...title,
        madeIn: title.madeIn.includes(selected) || (title.historicalMade || []).includes(selected) ? [selected] : [],
        setIn: title.setIn.includes(selected) ? [selected] : [],
        filmedIn: title.filmedIn.includes(selected) ? [selected] : [],
      }))
      .sort((a, b) => a.title.localeCompare(b.title) || (b.year || 0) - (a.year || 0))
    : [];

  useEffect(() => {
    if (!selected || !panelRef.current) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    panelRef.current.focus();
    panelRef.current.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest" });
  }, [selected, mode]);

  function choose(iso: string) {
    setSelected((current) => (current === iso ? current : iso));
  }

  return (
    <div>
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Country field" id={groupId}>
        {MODES.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={mode === item.id}
            className="chip"
            onClick={() => {
              setMode(item.id);
              if (item.id === "set") setSelected((current) => (current?.startsWith("hist:") ? null : current));
            }}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="mt-6 grid items-start gap-8 xl:grid-cols-[minmax(0,1.4fr)_minmax(18rem,0.7fr)]">
        <div>
          <div className="overflow-hidden rounded-3xl border border-[#8a7d6c]">
            <MapExplorer
              geo={geo}
              counts={Object.fromEntries(counts)}
              selected={selected}
              onSelect={choose}
            />
          </div>
          <p className="mt-3 text-base leading-snug text-[#d7c4a3] lg:text-lg">{coverage}</p>
        </div>
        <div>
          <h2 className="section-title">Most titles</h2>
          <ul className="mt-3 divide-y divide-[#3a342c]">
            {[...modernRanked, ...historicalRanked].map(([iso, count]) => (
              <li key={iso}>
                <button
                  type="button"
                  className="flex min-h-12 w-full items-baseline justify-between gap-4 py-2 text-left text-base lg:text-lg"
                  aria-pressed={selected === iso}
                  onClick={() => choose(iso)}
                >
                  <span className="wrap">{names.get(iso) || iso}</span>
                  <span className="shrink-0 font-[family-name:var(--font-fraunces)] text-lg text-[#f0b45a] tabular-nums">{count}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className={`country-sheet ${selected ? "country-sheet-open" : ""}`}>
        <div className="overflow-hidden">
          {selected ? (
            <section className="mt-6 rounded-3xl border border-[#8a7d6c] bg-[#120f0c] p-4 sm:p-5" aria-labelledby="country-panel-title">
              <h2 id="country-panel-title" ref={panelRef} tabIndex={-1} className="section-title">
                {selectedName}
              </h2>
              <p className="mt-2 text-base text-[#d7c4a3] lg:text-lg">
                {selectedTitles.length} {selectedTitles.length === 1 ? "title" : "titles"} on vSeeBox
              </p>
              <CountryTitleList titles={selectedTitles} />
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
