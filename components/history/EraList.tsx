"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { yearLabel, yearToT, type Stop } from "@/lib/timeline/scale";
import type { TimelineEra } from "@/lib/timeline/types";
import { PosterRail } from "./PosterRail";
import { Thumb } from "./Thumb";

function range(era: TimelineEra, todayYear: number) {
  return `${yearLabel(era.start, todayYear)} – ${yearLabel(era.end, todayYear)}`;
}

function countLabel(count: number) {
  return `${count} ${count === 1 ? "title" : "titles"}`;
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg className="era-chevron" data-open={open ? "true" : "false"} width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

function PanelBody({
  era,
  todayYear,
  periods,
  parentName,
  onOpen,
  onClose,
}: {
  era: TimelineEra;
  todayYear: number;
  periods: TimelineEra[];
  parentName: string | null;
  onOpen: (id: string) => void;
  onClose: () => void;
}) {
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 id={`era-heading-${era.id}`} className="section-title wrap">{era.name}</h3>
          <p className="mt-1 text-base text-[#d7c4a3] lg:text-lg">
            {range(era, todayYear)} · {countLabel(era.count)} verified
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="chip gap-1" data-close="true" onClick={onClose} aria-label={`Close ${era.name}`}>
            <span aria-hidden="true">×</span>
            Close
          </button>
          <Link href={`/history/${era.id}`} className="chip">Open era</Link>
        </div>
      </div>
      <p className="mt-3 max-w-3xl text-base leading-relaxed lg:text-lg">
        {range(era, todayYear)}. {countLabel(era.count)} in the verified catalog.
        {parentName ? ` Part of ${parentName}.` : ""}
        {periods.length > 0 ? ` Periods inside: ${periods.map((child) => child.name).join(", ")}.` : ""}
      </p>
      <PosterRail posters={era.posters} label={`${era.name} posters`} />
      {periods.length > 0 ? (
        <ul className="mt-4 flex flex-wrap gap-2">
          {periods.map((child) => (
            <li key={child.id}>
              <button type="button" className="chip" onClick={() => onOpen(child.id)}>
                {child.name}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}

function Sheet({
  era,
  todayYear,
  periods,
  parentName,
  onOpen,
  onClose,
}: {
  era: TimelineEra;
  todayYear: number;
  periods: TimelineEra[];
  parentName: string | null;
  onOpen: (id: string) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current;
    root?.querySelector<HTMLElement>("[data-close]")?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Tab" || !root) return;
      const items = [...root.querySelectorAll<HTMLElement>("a[href], button:not([disabled])")];
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [era.id]);
  return createPortal(
    <div className="era-sheet fixed inset-0 z-40 flex items-end bg-[#0e0d0b]/70" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        id={`era-panel-${era.id}`}
        aria-labelledby={`era-heading-${era.id}`}
        className="max-h-[85vh] w-full overflow-auto rounded-t-3xl border border-[#8a7d6c] bg-[#191714] p-4 pb-8"
      >
        <PanelBody era={era} todayYear={todayYear} periods={periods} parentName={parentName} onOpen={onOpen} onClose={onClose} />
      </div>
    </div>,
    document.body,
  );
}

export function EraList({
  groups,
  todayYear,
  openId,
  sheet,
  stops,
  onToggle,
  onKey,
}: {
  groups: { id: string; label: string; eras: TimelineEra[] }[];
  todayYear: number;
  openId: string | null;
  sheet: boolean;
  stops: Stop[];
  onToggle: (id: string) => void;
  onKey: (id: string, key: string) => void;
}) {
  const byId = new Map(groups.flatMap((group) => group.eras.map((era) => [era.id, era])));
  const open = openId ? byId.get(openId) : undefined;
  const openChildren = open ? groups.flatMap((group) => group.eras).filter((era) => era.parentId === open.id) : [];

  return (
    <div className="mt-8 space-y-8">
      {groups.map((group) => {
        const tops = group.eras.filter((era) => !group.eras.some((parent) => parent.id === era.parentId));
        return (
          <section key={group.id} aria-labelledby={`band-${group.id}`}>
            <h2 id={`band-${group.id}`} className="band-sticky">{group.label}</h2>
            <ul className="mt-3 space-y-3">
              {tops.map((era) => (
                <EraRow
                  key={era.id}
                  era={era}
                  todayYear={todayYear}
                  open={openId === era.id}
                  sheet={sheet}
                  nested={group.eras.filter((child) => child.parentId === era.id)}
                  openId={openId}
                  parentName={era.parentId ? byId.get(era.parentId)?.name ?? null : null}
                  stops={stops}
                  onToggle={onToggle}
                  onKey={onKey}
                />
              ))}
            </ul>
          </section>
        );
      })}
      {sheet && open ? (
        <Sheet
          era={open}
          todayYear={todayYear}
          periods={openChildren}
          parentName={open.parentId ? byId.get(open.parentId)?.name ?? null : null}
          onOpen={onToggle}
          onClose={() => onToggle(open.id)}
        />
      ) : null}
    </div>
  );
}

function EraRow({
  era,
  todayYear,
  open,
  sheet,
  nested,
  openId,
  parentName,
  stops,
  onToggle,
  onKey,
  nestedRow = false,
}: {
  era: TimelineEra;
  todayYear: number;
  open: boolean;
  sheet: boolean;
  nested: TimelineEra[];
  openId: string | null;
  parentName: string | null;
  stops: Stop[];
  onToggle: (id: string) => void;
  onKey: (id: string, key: string) => void;
  nestedRow?: boolean;
}) {
  const span = Math.max(0.06, Math.min(1, yearToT(stops, era.end) - yearToT(stops, era.start)));
  return (
    <li className={nestedRow ? "ml-4 sm:ml-8" : undefined}>
      <div className={`era-row ${open ? "era-row-open" : ""}`}>
        <button
          id={`era-row-${era.id}`}
          type="button"
          className="era-hit era-row-button"
          aria-expanded={open}
          aria-controls={open ? `era-panel-${era.id}` : undefined}
          onClick={() => onToggle(era.id)}
          onKeyDown={(event) => {
            if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) return;
            event.preventDefault();
            event.stopPropagation();
            onKey(era.id, event.key);
          }}
        >
          <Chevron open={open} />
          <span className="min-w-0 flex-1">
            <span className="block text-lg leading-snug lg:text-xl">{era.name}</span>
            <span className="mt-1 block text-base text-[#d7c4a3] lg:text-lg">{range(era, todayYear)} · {countLabel(era.count)}</span>
            <span className="mt-2 block h-2 overflow-hidden rounded-full bg-[#4a4338]" aria-hidden="true">
              <span className="block h-full rounded-full bg-[#f0b45a]" style={{ width: `${Math.round(span * 100)}%` }} />
            </span>
          </span>
        </button>
        {era.posters.length > 0 ? (
          <ul className="flex shrink-0 items-center gap-2 pr-3" aria-label={`${era.name} posters`}>
            {era.posters.slice(0, 4).map((poster, index) => (
              <li key={poster.src + poster.title} className={index > 1 ? "hidden sm:block" : undefined}>
                <Link href={poster.href} className="block rounded-md" aria-label={poster.title}>
                  <Thumb poster={poster} />
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      {open && !sheet ? (
        <div id={`era-panel-${era.id}`} role="region" aria-labelledby={`era-heading-${era.id}`} className="era-panel-inline">
          <PanelBody era={era} todayYear={todayYear} periods={nested} parentName={parentName} onOpen={onToggle} onClose={() => onToggle(era.id)} />
        </div>
      ) : null}
      {nested.length > 0 ? (
        <ul className="mt-3 space-y-3">
          {nested.map((child) => (
            <EraRow
              key={child.id}
              era={child}
              todayYear={todayYear}
              open={openId === child.id}
              sheet={sheet}
              nested={[]}
              openId={openId}
              parentName={era.name}
              stops={stops}
              onToggle={onToggle}
              onKey={onKey}
              nestedRow
            />
          ))}
        </ul>
      ) : null}
    </li>
  );
}
