"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  decadesMostlyEmpty,
  defaultPeriodIndex,
  periodIndexNear,
  periodsFor,
  stepControlName,
} from "@/lib/timeline/periods";
import { yearLabel, type ZoomName } from "@/lib/timeline/scale";
import type { TimelineEra } from "@/lib/timeline/types";
import { Thumb } from "./Thumb";

const CHOICES: { id: ZoomName; label: string }[] = [
  { id: "millennia", label: "Millennia" },
  { id: "centuries", label: "Centuries" },
  { id: "decades", label: "Decades" },
];

function countLabel(count: number) {
  return `${count} ${count === 1 ? "title" : "titles"}`;
}

export function HistoryPreview({ eras, todayYear }: { eras: TimelineEra[]; todayYear: number }) {
  const zooms = useMemo(
    () => CHOICES.filter((choice) => {
      if (choice.id === "decades" && decadesMostlyEmpty(eras, todayYear)) return false;
      return periodsFor(eras, choice.id).length > 0;
    }),
    [eras, todayYear],
  );
  const [zoom, setZoom] = useState<ZoomName>("millennia");
  const activeZoom = zooms.some((choice) => choice.id === zoom) ? zoom : zooms[0]?.id ?? "millennia";
  const periods = useMemo(() => periodsFor(eras, activeZoom), [eras, activeZoom]);
  const [index, setIndex] = useState(() => defaultPeriodIndex(periodsFor(eras, "millennia")));
  const [motion, setMotion] = useState({ n: 0, shift: "0px" });
  const safeIndex = Math.min(Math.max(index, 0), Math.max(periods.length - 1, 0));
  const period = periods[safeIndex];
  const previous = periods[safeIndex - 1];
  const next = periods[safeIndex + 1];

  function go(nextIndex: number) {
    setMotion({ n: motion.n + 1, shift: nextIndex > safeIndex ? "16px" : "-16px" });
    setIndex(nextIndex);
  }

  function changeZoom(name: ZoomName) {
    const nextPeriods = periodsFor(eras, name);
    const around = period ? (period.start + period.end) / 2 : todayYear;
    setMotion({ n: motion.n + 1, shift: "0px" });
    setZoom(name);
    setIndex(periodIndexNear(nextPeriods, around));
  }

  if (!period) return null;

  const dates = `${yearLabel(period.start, todayYear)} – ${yearLabel(period.end, todayYear)}`;
  const count = countLabel(period.count);

  return (
    <div className="history-card">
      <div className="flex max-w-full flex-wrap gap-2" role="group" aria-label="Zoom">
        {zooms.map((choice) => (
          <button key={choice.id} type="button" className="chip" aria-pressed={activeZoom === choice.id} onClick={() => changeZoom(choice.id)}>
            {choice.label}
          </button>
        ))}
      </div>
      <div className="history-stage mt-2">
        <button
          type="button"
          className="history-step"
          disabled={!previous}
          aria-label={stepControlName("Previous", activeZoom, previous ?? null)}
          onClick={() => previous && go(safeIndex - 1)}
        >
          <span aria-hidden="true">‹</span>
        </button>
        <div
          key={`${activeZoom}-${period.id}-${motion.n}`}
          className={motion.n > 0 ? "history-period history-swap" : "history-period"}
          style={{ ["--shift" as string]: motion.shift }}
        >
          <h3 className="text-lg leading-snug lg:text-xl">
            <Link href={period.href} className="underline decoration-[#f0b45a] decoration-2 underline-offset-4">{period.name}</Link>
          </h3>
          <p className="mt-0.5 text-base text-[#d7c4a3] lg:text-lg" aria-live="polite">
            {dates} · {count}
          </p>
          <ul className="history-posters" aria-label={`${period.name} posters`}>
            {period.posters.slice(0, 8).map((poster) => (
              <li key={poster.src + poster.title} className="shrink-0">
                <Link href={poster.href} aria-label={poster.title} className="block rounded-md">
                  <Thumb poster={poster} />
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <button
          type="button"
          className="history-step"
          disabled={!next}
          aria-label={stepControlName("Next", activeZoom, next ?? null)}
          onClick={() => next && go(safeIndex + 1)}
        >
          <span aria-hidden="true">›</span>
        </button>
      </div>
    </div>
  );
}
