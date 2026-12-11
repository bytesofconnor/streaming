"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  axisTicks,
  buildStops,
  nearestZoom,
  yearLabel,
  yearToT,
  zoomWidth,
  type ZoomName,
} from "@/lib/timeline/scale";
import { packLanes } from "@/lib/timeline/layout";
import type { TimelineEra, TimelinePoster } from "@/lib/timeline/types";

const ZOOMS: { id: ZoomName; label: string }[] = [
  { id: "millennia", label: "Millennia" },
  { id: "centuries", label: "Centuries" },
  { id: "decades", label: "Decades" },
];

function isVertical() {
  return window.matchMedia("(max-width: 1023px)").matches;
}

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function Thumb({ poster, large = false }: { poster: TimelinePoster; large?: boolean }) {
  const frame = large ? "relative block aspect-[2/3] overflow-hidden rounded-xl bg-[#241f1a]" : "relative block h-12 w-8 overflow-hidden rounded-md bg-[#241f1a]";
  if (poster.kind === "raster") {
    return (
      <span className={frame}>
        <Image src={poster.src} alt="" fill sizes={large ? "144px" : "48px"} className="object-contain" />
      </span>
    );
  }
  return (
    <span className={frame}>
      {/* SVG and hosts outside the image allowlist stay a plain image. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={poster.src} alt="" className="h-full w-full object-contain" />
    </span>
  );
}

const NAMED_LABELS = new Set(["3000 BC", "1 AD", "1066", "1492", "1776", "1914", "1969", "Today"]);

function labelWidth(era: { name: string; count: number }) {
  const meta = `${era.count} ${era.count === 1 ? "title" : "titles"}`;
  return Math.ceil(Math.max(era.name.length * 10.4, meta.length * 9.2) + 40);
}

function mobileBlock(era: { name: string }) {
  const lines = Math.max(1, Math.ceil(era.name.length / 16)) + 1;
  return lines * 24 + 36;
}

function placeEra(era: { name: string; count: number; start: number; end: number }, stops: ReturnType<typeof buildStops>, track: number, vertical: boolean) {
  const t0 = yearToT(stops, era.start);
  const span = Math.max(0, yearToT(stops, era.end) - t0);
  const reserve = vertical ? mobileBlock(era) : labelWidth(era);
  const beside = span * track < reserve - (vertical ? 4 : 8);
  const box = beside ? (reserve + 16) / track : Math.max(span, 0.004);
  const side = beside && t0 + box > 0.985 ? "end" : "start";
  const visualStart = side === "end" ? Math.max(0, t0 + span - box) : t0;
  const visualEnd = visualStart + (beside ? box : Math.max(span, box));
  const barPx = Math.max(span * track, 10);
  return {
    visualStart,
    visualEnd,
    box,
    beside,
    side,
    bar: beside ? `${Math.max(6, Math.min(42, (barPx / (reserve + 16)) * 100))}%` : "100%",
  };
}

function placeTicks(ticks: { year: number; label: string; t: number }[], trackPx: number) {
  const chosen: { year: number; label: string; t: number; px: number }[] = [];
  for (const tick of ticks) {
    if (!NAMED_LABELS.has(tick.label)) continue;
    chosen.push({ ...tick, px: tick.t * trackPx });
  }
  for (const tick of ticks) {
    if (NAMED_LABELS.has(tick.label)) continue;
    const px = tick.t * trackPx;
    if (chosen.some((item) => Math.abs(item.px - px) < 72)) continue;
    chosen.push({ ...tick, px });
  }
  return chosen.sort((a, b) => a.t - b.t);
}

export function Timeline({
  eras,
  todayYear,
  variant,
}: {
  eras: TimelineEra[];
  todayYear: number;
  variant: "full" | "preview";
}) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const viewWidthRef = useRef(1);
  const anchorRef = useRef<{ t: number; ratio: number } | null>(null);
  const dragRef = useRef<{ x: number; y: number; left: number; top: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const [viewWidth, setViewWidth] = useState(1);
  const [expanded, setExpanded] = useState<string | null | undefined>(undefined);
  const [axisPx, setAxisPx] = useState(0);
  const hashId = useSyncExternalStore(
    (onStoreChange) => {
      window.addEventListener("hashchange", onStoreChange);
      return () => window.removeEventListener("hashchange", onStoreChange);
    },
    () => window.location.hash.replace(/^#era-/, ""),
    () => "",
  );
  const hashEra = eras.some((era) => era.id === hashId) ? hashId : null;
  const openId = expanded === undefined ? hashEra : expanded;

  const minYear = eras.reduce((min, era) => Math.min(min, era.start), todayYear);
  const maxYear = eras.reduce((max, era) => Math.max(max, era.end), todayYear);
  const stops = useMemo(() => buildStops(todayYear, minYear, maxYear), [todayYear, minYear, maxYear]);
  const decadeWidth = zoomWidth(stops, todayYear, "decades");
  const activeZoom = nearestZoom(stops, todayYear, viewWidth);
  const todayT = yearToT(stops, todayYear);
  const ticks = useMemo(() => {
    const raw = axisTicks(activeZoom, todayYear).map((tick) => ({ ...tick, t: yearToT(stops, tick.year) }));
    return placeTicks(raw, axisPx / viewWidth);
  }, [activeZoom, todayYear, stops, axisPx, viewWidth]);

  const vertical = useSyncExternalStore(
    (onStoreChange) => {
      const query = window.matchMedia("(max-width: 1023px)");
      query.addEventListener("change", onStoreChange);
      return () => query.removeEventListener("change", onStoreChange);
    },
    () => window.matchMedia("(max-width: 1023px)").matches,
    () => false,
  );
  const shown = useMemo(() => {
    const depthLimit = activeZoom === "millennia" ? 0 : activeZoom === "centuries" ? 1 : 99;
    const selected = eras.find((era) => era.id === openId);
    const visible = eras.filter((era) => {
      if (era.depth <= depthLimit) return true;
      if (!selected) return false;
      return era.id === selected.id || era.parentId === selected.id || era.id === selected.parentId;
    });
    const track = (axisPx > 0 ? axisPx : 960) / Math.max(viewWidth, 0.04);
    const placed = visible.map((era) => ({ era, place: placeEra(era, stops, track, vertical) }));
    const shaped = placed.map(({ era, place }) => ({
      ...era,
      start: place.visualStart,
      end: place.visualEnd + 12 / track,
    }));
    const assigned = packLanes(shaped);
    return placed.map(({ era, place }) => ({ ...era, ...place, lane: assigned.get(era.id) ?? 0 }));
  }, [activeZoom, axisPx, eras, openId, stops, vertical, viewWidth]);
  const order = useMemo(
    () => [...shown].sort((a, b) => a.start - b.start || a.end - b.end || a.name.localeCompare(b.name)),
    [shown],
  );
  const laneCount = shown.reduce((max, era) => Math.max(max, era.lane + 1), 0);
  const laneDepth = useMemo(() => {
    const depths: number[] = [];
    for (const era of shown) depths[era.lane] = era.depth;
    return depths;
  }, [shown]);

  function readCenter() {
    const el = viewportRef.current;
    if (!el) return yearToT(stops, todayYear);
    const vertical = isVertical();
    const size = vertical ? el.scrollHeight : el.scrollWidth;
    const view = vertical ? el.clientHeight : el.clientWidth;
    const scroll = vertical ? el.scrollTop : el.scrollLeft;
    if (size <= 0) return yearToT(stops, todayYear);
    return (scroll + view / 2) / size;
  }

  function applyAnchor() {
    const el = viewportRef.current;
    const anchor = anchorRef.current;
    if (!el || !anchor) return;
    const vertical = isVertical();
    const size = vertical ? el.scrollHeight : el.scrollWidth;
    const view = vertical ? el.clientHeight : el.clientWidth;
    const next = anchor.t * size - anchor.ratio * view;
    const max = Math.max(0, size - view);
    const value = Math.min(max, Math.max(0, next));
    if (vertical) el.scrollTop = value;
    else el.scrollLeft = value;
  }

  function zoomTo(name: ZoomName) {
    anchorRef.current = { t: readCenter(), ratio: 0.5 };
    const next = zoomWidth(stops, todayYear, name);
    viewWidthRef.current = next;
    setViewWidth(next);
  }

  function frameEra(id: string) {
    const era = eras.find((item) => item.id === id);
    if (!era) return;
    const hasInside = eras.some((item) => item.parentId === id);
    if (!hasInside && era.depth === 0) return;
    const target = zoomWidth(stops, todayYear, era.depth >= 1 ? "decades" : "centuries");
    const next = Math.min(viewWidthRef.current, target);
    if (next >= viewWidthRef.current - 0.005) return;
    anchorRef.current = { t: yearToT(stops, (era.start + era.end) / 2), ratio: 0.42 };
    viewWidthRef.current = next;
    setViewWidth(next);
  }

  function openEra(id: string) {
    if (variant !== "full") return;
    setExpanded(id);
    frameEra(id);
  }

  useLayoutEffect(() => {
    applyAnchor();
  }, [viewWidth]);

  const framedHash = useRef<string | null>(null);
  useEffect(() => {
    if (!hashEra || framedHash.current === hashEra) return;
    const era = eras.find((item) => item.id === hashEra);
    framedHash.current = hashEra;
    if (!era || era.depth === 0) return;
    frameEra(hashEra);
    // The hash is framed once. frameEra also closes over the current scale.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eras, hashEra]);

  useLayoutEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const measure = () => {
      const vertical = window.matchMedia("(max-width: 1023px)").matches;
      const next = Math.max(320, Math.round(vertical ? el.clientHeight : el.clientWidth));
      setAxisPx((current) => (Math.abs(current - next) < 2 ? current : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const centerOf = () => {
      const vertical = isVertical();
      const size = vertical ? el.scrollHeight : el.scrollWidth;
      const view = vertical ? el.clientHeight : el.clientWidth;
      const scroll = vertical ? el.scrollTop : el.scrollLeft;
      if (size <= 0) return yearToT(stops, todayYear);
      return (scroll + view / 2) / size;
    };
    const onResize = () => {
      anchorRef.current = { t: centerOf(), ratio: 0.5 };
      applyAnchor();
    };
    window.addEventListener("resize", onResize);

    const points = new Map<number, { x: number; y: number }>();
    let pinchStart = 0;
    let pinchWidth = 1;
    const distance = () => {
      const [a, b] = [...points.values()];
      if (!a || !b) return 0;
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    const onPointerDown = (event: PointerEvent) => {
      points.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (points.size === 2) {
        pinchStart = distance();
        pinchWidth = viewWidthRef.current;
      }
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!points.has(event.pointerId)) return;
      points.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (points.size === 2 && pinchStart > 8) {
        event.preventDefault();
        const next = Math.min(1, Math.max(decadeWidth, pinchWidth * (pinchStart / Math.max(distance(), 1))));
        anchorRef.current = { t: centerOf(), ratio: 0.5 };
        viewWidthRef.current = next;
        setViewWidth(next);
      }
    };
    const onPointerEnd = (event: PointerEvent) => {
      points.delete(event.pointerId);
    };
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey) return;
      event.preventDefault();
      const rect = el.getBoundingClientRect();
      const ratio = isVertical()
        ? (event.clientY - rect.top) / Math.max(rect.height, 1)
        : (event.clientX - rect.left) / Math.max(rect.width, 1);
      const size = isVertical() ? el.scrollHeight : el.scrollWidth;
      const scroll = isVertical() ? el.scrollTop : el.scrollLeft;
      const view = isVertical() ? el.clientHeight : el.clientWidth;
      const t = size > 0 ? (scroll + ratio * view) / size : yearToT(stops, todayYear);
      const next = Math.min(1, Math.max(decadeWidth, viewWidthRef.current * Math.exp(event.deltaY * 0.0016)));
      anchorRef.current = { t, ratio };
      viewWidthRef.current = next;
      setViewWidth(next);
    };
    el.addEventListener("pointerdown", onPointerDown);
    el.addEventListener("pointermove", onPointerMove, { passive: false });
    el.addEventListener("pointerup", onPointerEnd);
    el.addEventListener("pointercancel", onPointerEnd);
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      window.removeEventListener("resize", onResize);
      el.removeEventListener("pointerdown", onPointerDown);
      el.removeEventListener("pointermove", onPointerMove);
      el.removeEventListener("pointerup", onPointerEnd);
      el.removeEventListener("pointercancel", onPointerEnd);
      el.removeEventListener("wheel", onWheel);
    };
  }, [decadeWidth, stops, todayYear]);

  useEffect(() => {
    if (variant !== "full" || !hashEra) return;
    const frame = requestAnimationFrame(() => reveal(hashEra));
    return () => cancelAnimationFrame(frame);
  }, [hashEra, variant]);

  function move(era: TimelineEra, key: string) {
    if (key === "ArrowRight" || key === "ArrowLeft") {
      const index = order.findIndex((item) => item.id === era.id);
      const next = order[index + (key === "ArrowRight" ? 1 : -1)];
      if (!next) return;
      focusEra(next.id);
      return;
    }
    if (key === "ArrowDown" || key === "ArrowUp") {
      const lane = era.lane + (key === "ArrowDown" ? 1 : -1);
      const mid = (era.start + era.end) / 2;
      const candidates = shown.filter((item) => item.lane === lane);
      if (candidates.length === 0) return;
      const overlapping = candidates.filter((item) => item.start <= mid && mid <= item.end);
      const pool = overlapping.length > 0 ? overlapping : candidates;
      const next = pool.reduce((best, item) => {
        const bestDistance = Math.abs((best.start + best.end) / 2 - mid);
        const distance = Math.abs((item.start + item.end) / 2 - mid);
        return distance < bestDistance ? item : best;
      });
      focusEra(next.id);
    }
  }

  function reveal(id: string) {
    const node = document.getElementById(`era-${id}`);
    const viewport = viewportRef.current;
    if (!node || !viewport) return;
    if (node !== document.activeElement) node.focus({ preventScroll: true });
    const nodeRect = node.getBoundingClientRect();
    const viewRect = viewport.getBoundingClientRect();
    const margin = 16;
    let left = viewport.scrollLeft;
    let top = viewport.scrollTop;
    if (nodeRect.left < viewRect.left + margin) left -= viewRect.left + margin - nodeRect.left;
    else if (nodeRect.right > viewRect.right - margin) left += nodeRect.right - (viewRect.right - margin);
    const topMargin = isVertical() ? margin : 56;
    if (nodeRect.top < viewRect.top + topMargin) top -= viewRect.top + topMargin - nodeRect.top;
    else if (nodeRect.bottom > viewRect.bottom - margin) top += nodeRect.bottom - (viewRect.bottom - margin);
    viewport.scrollTo({ left, top, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }

  function focusEra(id: string) {
    openEra(id);
    requestAnimationFrame(() => reveal(id));
  }

  function onKeyDown(era: TimelineEra, event: React.KeyboardEvent) {
    if (!["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp"].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    move(era, event.key);
  }

  if (eras.length === 0) {
    return <p className="mt-6 text-lg text-[#d7c4a3]">No eras with titles yet.</p>;
  }

  const lanes = Array.from({ length: laneCount }, (_, lane) => shown.filter((era) => era.lane === lane));

  return (
    <section aria-label={variant === "preview" ? "History timeline preview" : "History timeline"} className="mt-6" data-timeline>
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Timeline zoom" className="flex flex-wrap gap-2">
          {ZOOMS.map((zoom) => (
            <button
              key={zoom.id}
              type="button"
              aria-pressed={activeZoom === zoom.id}
              onClick={() => zoomTo(zoom.id)}
              className="chip"
            >
              {zoom.label}
            </button>
          ))}
        </div>
        <p className="text-lg text-[#d7c4a3]">Zoom in for the periods inside each era. Left and right move between eras.</p>
      </div>
      <div
        ref={viewportRef}
        className={`timeline-viewport mt-3 cursor-grab ${variant === "preview" ? "preview" : "full"}`}
        style={{ ["--zoom" as string]: viewWidth }}
        onPointerDown={(event) => {
          if (event.pointerType !== "mouse" || event.button !== 0) return;
          const el = viewportRef.current;
          if (!el) return;
          dragRef.current = { x: event.clientX, y: event.clientY, left: el.scrollLeft, top: el.scrollTop, moved: false };
        }}
        onPointerMove={(event) => {
          const drag = dragRef.current;
          const el = viewportRef.current;
          if (!drag || !el) return;
          const dx = event.clientX - drag.x;
          const dy = event.clientY - drag.y;
          if (Math.abs(dx) + Math.abs(dy) > 5) drag.moved = true;
          el.scrollLeft = drag.left - dx;
          el.scrollTop = drag.top - dy;
        }}
        onPointerUp={() => {
          suppressClick.current = Boolean(dragRef.current?.moved);
          dragRef.current = null;
        }}
        onClickCapture={(event) => {
          if (!suppressClick.current) return;
          event.preventDefault();
          event.stopPropagation();
          suppressClick.current = false;
        }}
      >
        <div className="timeline-track" style={{ ["--zoom" as string]: viewWidth }}>
          <div className="today-line" style={{ ["--t" as string]: todayT }} />
          <div className="timeline-axis" aria-hidden="true">
            {ticks.map((tick) => (
              <span
                key={`${tick.year}-${tick.label}`}
                className={`tick ${tick.label === "Today" ? "font-semibold text-[#f0b45a]" : ""}`}
                data-edge={tick.t < 0.03 ? "start" : tick.t > 0.97 ? "end" : undefined}
                style={{ ["--t" as string]: tick.t }}
              >
                {tick.label}
              </span>
            ))}
          </div>
          <div className="timeline-lanes">
            {lanes.map((laneEras, lane) => {
              const open = laneEras.find((era) => era.id === openId);
              const previousDepth = lane > 0 ? laneDepth[lane - 1] : laneDepth[lane];
              return (
                <div
                  key={lane}
                  className={`timeline-lane ${laneDepth[lane] !== previousDepth ? "lane-gap" : ""}`}
                  onBlur={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                      setExpanded((current) => (current && laneEras.some((era) => era.id === current) ? null : current));
                    }
                  }}
                >
                  <div className="lane-bars">
                  {laneEras.map((era) => {
                    const beside = era.beside;
                    const side = era.side;
                    const style = {
                      ["--t0" as string]: era.visualStart,
                      ["--box" as string]: era.box,
                      ["--bar" as string]: era.bar,
                    };
                    const titles = `${era.count} ${era.count === 1 ? "title" : "titles"}`;
                    const body = (
                      <>
                        {beside ? <span className="era-bar" /> : null}
                        <span className="era-copy">
                          <span className="era-name">{era.name}</span>
                          <span className="sr-only">
                            , {yearLabel(era.start, todayYear)} to {yearLabel(era.end, todayYear)},{" "}
                          </span>
                          <span className="era-count">{titles}</span>
                        </span>
                      </>
                    );
                    if (variant === "preview") {
                      return (
                        <Link
                          key={era.id}
                          id={`era-${era.id}`}
                          href={`/history#era-${era.id}`}
                          className="era-hit"
                          data-depth={Math.min(era.depth, 2)}
                          data-fit={beside ? "beside" : "inside"}
                          data-side={side}
                          style={style}
                          onKeyDown={(event) => onKeyDown(era, event)}
                        >
                          {body}
                        </Link>
                      );
                    }
                    return (
                      <button
                        key={era.id}
                        id={`era-${era.id}`}
                        type="button"
                        aria-expanded={openId === era.id}
                        aria-controls={openId === era.id ? `era-panel-${era.id}` : undefined}
                        className="era-hit"
                        data-depth={Math.min(era.depth, 2)}
                        data-fit={beside ? "beside" : "inside"}
                        data-side={side}
                        style={style}
                        onFocus={() => setExpanded(era.id)}
                        onClick={() => openEra(era.id)}
                        onKeyDown={(event) => onKeyDown(era, event)}
                      >
                        {body}
                      </button>
                    );
                  })}
                  </div>
                  {variant === "full" && open ? (
                    <div id={`era-panel-${open.id}`} className="era-panel" style={{ ["--t0" as string]: yearToT(stops, open.start) }}>
                      <div className="flex flex-wrap items-baseline justify-between gap-3">
                        <div className="min-w-0">
                          <h2 className="section-title wrap">{open.name}</h2>
                          <p className="mt-1 text-base text-[#d7c4a3] lg:text-lg">
                            {yearLabel(open.start, todayYear)} – {yearLabel(open.end, todayYear)} · {open.count}{" "}
                            {open.count === 1 ? "title" : "titles"}
                          </p>
                        </div>
                        <Link href={`/history/${open.id}`} className="chip">
                          Open era
                        </Link>
                      </div>
                      {open.posters.length > 0 ? (
                        <ul className="mt-3 flex gap-3 overflow-x-auto py-2">
                          {open.posters.map((poster) => (
                            <li key={poster.src} className="w-28 shrink-0 sm:w-36">
                              <Link href={poster.href} className="block rounded-xl">
                                <Thumb poster={poster} large />
                                <span className="wrap mt-2 block text-base leading-snug lg:text-lg">{poster.title}</span>
                              </Link>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
