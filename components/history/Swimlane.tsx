"use client";

import Link from "next/link";
import { yearLabel } from "@/lib/timeline/scale";
import type { TimelineEra } from "@/lib/timeline/types";
import type { BarPlace } from "@/lib/timeline/place";
import { Thumb } from "./Thumb";

export type PlacedEra = TimelineEra & BarPlace;

function countLabel(count: number) {
  return `${count} ${count === 1 ? "title" : "titles"}`;
}

export function Swimlane({
  groups,
  ticks,
  todayT,
  todayYear,
  viewWidth,
  openId,
  hotId,
  preview,
  onToggle,
  onHot,
  onKey,
}: {
  groups: { id: string; label: string; lanes: PlacedEra[][] }[];
  ticks: { year: number; label: string; t: number }[];
  todayT: number;
  todayYear: number;
  viewWidth: number;
  openId: string | null;
  hotId: string | null;
  preview: boolean;
  onToggle: (id: string) => void;
  onHot: (id: string | null, element: HTMLElement | null) => void;
  onKey: (id: string, key: string) => void;
}) {
  const related = new Set<string>();
  if (hotId) {
    related.add(hotId);
    for (const group of groups) {
      for (const lane of group.lanes) {
        for (const era of lane) {
          if (era.id === hotId || era.parentId === hotId) related.add(era.id);
          if (era.id === hotId && era.parentId) related.add(era.parentId);
        }
      }
    }
  }
  return (
    <div className="tl-canvas" style={{ ["--zoom" as string]: viewWidth }} data-quiet={hotId ? "true" : "false"}>
      <div className="tl-axis">
        <div className="tl-gutter" aria-hidden="true" />
        <div className="tl-time">
          {ticks.map((tick) => (
            <span
              key={`${tick.year}-${tick.label}`}
              className={`tl-tick ${tick.label === "Today" ? "tl-today" : ""}`}
              data-edge={tick.t < 0.04 ? "start" : tick.t > 0.96 ? "end" : undefined}
              style={{ ["--t" as string]: tick.t }}
            >
              {tick.label}
            </span>
          ))}
        </div>
      </div>
      {groups.map((group) => (
        <div key={group.id} className="tl-band">
          <div className="tl-gutter">
            <span className="tl-band-name">{group.label}</span>
          </div>
          <div className="tl-time">
            <span className="tl-today-line" style={{ ["--t" as string]: todayT }} aria-hidden="true" />
            {group.lanes.map((lane, index) => (
              <div key={`${group.id}-${index}`} className="tl-lane">
                {lane.map((era) => {
                  const titles = countLabel(era.count);
                  const dates = `${yearLabel(era.start, todayYear)} – ${yearLabel(era.end, todayYear)}`;
                  const body = (
                    <>
                      {era.beside ? <span className="tl-stem" /> : null}
                      <span className="era-copy">
                        <span className="era-name">{era.name}</span>
                        <span className="era-count">{dates} · {titles}</span>
                      </span>
                      {!era.beside && era.span > 0.12 && era.posters.length > 0 ? (
                        <span className="tl-mini" aria-hidden="true">
                          {era.posters.slice(0, 3).map((poster) => <Thumb key={poster.src} poster={poster} />)}
                        </span>
                      ) : null}
                    </>
                  );
                  const style = {
                    ["--t0" as string]: era.t0,
                    ["--box" as string]: era.span,
                    ["--bar" as string]: era.bar,
                  };
                  const hot = hotId === era.id || openId === era.id;
                  if (preview) {
                    return (
                      <Link
                        key={era.id}
                        id={`era-bar-${era.id}`}
                        href={`/history?era=${era.id}`}
                        className="era-hit"
                        data-fit={era.beside ? "beside" : "inside"}
                        data-side={era.side}
                        data-depth={Math.min(era.depth, 2)}
                        data-hot={hot ? "true" : "false"}
                        data-related={related.size === 0 || related.has(era.id) ? "true" : "false"}
                        style={style}
                        onMouseEnter={(event) => onHot(era.id, event.currentTarget)}
                        onMouseLeave={() => onHot(null, null)}
                        onFocus={(event) => onHot(era.id, event.currentTarget)}
                        onBlur={() => onHot(null, null)}
                      >
                        {body}
                      </Link>
                    );
                  }
                  return (
                    <button
                      key={era.id}
                      id={`era-bar-${era.id}`}
                      type="button"
                      className="era-hit"
                      aria-expanded={openId === era.id}
                      aria-controls={openId === era.id ? `era-panel-${era.id}` : undefined}
                      data-fit={era.beside ? "beside" : "inside"}
                      data-side={era.side}
                      data-depth={Math.min(era.depth, 2)}
                      data-hot={hot ? "true" : "false"}
                      data-related={related.size === 0 || related.has(era.id) ? "true" : "false"}
                      style={style}
                      onMouseEnter={(event) => onHot(era.id, event.currentTarget)}
                      onMouseLeave={() => onHot(null, null)}
                      onFocus={(event) => onHot(era.id, event.currentTarget)}
                      onBlur={() => onHot(null, null)}
                      onClick={() => onToggle(era.id)}
                      onKeyDown={(event) => {
                        if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) return;
                        event.preventDefault();
                        event.stopPropagation();
                        onKey(era.id, event.key);
                      }}
                    >
                      {body}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
