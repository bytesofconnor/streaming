"use client";

import Link from "next/link";
import { type PointerEvent as ReactPointerEvent, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { EraList } from "@/components/history/EraList";
import { Swimlane, type PlacedEra } from "@/components/history/Swimlane";
import { Thumb } from "@/components/history/Thumb";
import { BANDS } from "@/lib/timeline/bands";
import { packLanes } from "@/lib/timeline/layout";
import { neighborPeriod, periodIndexNear, periodsFor, stepControlName, yearOnPeriod } from "@/lib/timeline/periods";
import { placeBar } from "@/lib/timeline/place";
import {
  axisTicks,
  buildStops,
  depthLimit,
  nearestZoom,
  tToYear,
  yearLabel,
  yearToT,
  zoomWidth,
  type ZoomName,
} from "@/lib/timeline/scale";
import type { TimelineEra } from "@/lib/timeline/types";

const ZOOMS: { id: ZoomName; label: string }[] = [
  { id: "millennia", label: "Millennia" },
  { id: "centuries", label: "Centuries" },
  { id: "decades", label: "Decades" },
];

const GUTTER = 200;

function useNarrow() {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia("(max-width: 1023px)");
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia("(max-width: 1023px)").matches,
    () => false,
  );
}

function countLabel(count: number) {
  return `${count} ${count === 1 ? "title" : "titles"}`;
}

function labelPx(era: TimelineEra, todayYear: number) {
  const meta = `${yearLabel(era.start, todayYear)} – ${yearLabel(era.end, todayYear)} · ${countLabel(era.count)}`;
  return Math.max(era.name.length * 11, meta.length * 9.2) + 48;
}

function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function Timeline({
  eras,
  todayYear,
  variant,
  initialZoom = "millennia",
  initialAt = null,
  initialEra = null,
}: {
  eras: TimelineEra[];
  todayYear: number;
  variant: "full" | "preview";
  initialZoom?: ZoomName;
  initialAt?: number | null;
  initialEra?: string | null;
}) {
  const narrow = useNarrow();
  const stops = useMemo(() => {
    const years = eras.flatMap((era) => [era.start, era.end]);
    const min = Math.min(...years, -10000);
    const max = Math.max(...years, todayYear + 1);
    return buildStops(todayYear, min, max);
  }, [eras, todayYear]);
  const known = eras.some((era) => era.id === initialEra) ? initialEra : null;
  const [viewWidth, setViewWidth] = useState(() => zoomWidth(stops, todayYear, initialZoom));
  const [openId, setOpenId] = useState<string | null>(variant === "full" ? known : null);
  const [band, setBand] = useState("all");
  const [query, setQuery] = useState("");
  const [activeMatch, setActiveMatch] = useState(0);
  const [hot, setHot] = useState<{ id: string; top: number; left: number; maxHeight: number } | null>(null);
  const [axisPx, setAxisPx] = useState(1200);
  const [edges, setEdges] = useState({ left: false, right: false });
  const [windowFrame, setWindowFrame] = useState({ start: 0, end: 1 });
  const [viewing, setViewing] = useState("the whole timeline");
  const [swap, setSwap] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);
  const booted = useRef(false);
  const anchorRef = useRef<{ t: number; ratio: number } | null>(null);
  const viewWidthRef = useRef(viewWidth);
  const openRef = useRef(openId);
  const hoverTimer = useRef<number>(0);
  const scrollTimer = useRef<number>(0);
  const drag = useRef({ active: false, x: 0, left: 0, moved: false, vx: 0, stamp: 0 });
  const suppressClick = useRef(false);
  const narrowRef = useRef(narrow);
  const zoom = nearestZoom(stops, todayYear, viewWidth);

  const visible = useMemo(() => {
    const limit = depthLimit(zoom);
    const open = eras.find((era) => era.id === openId);
    const keep = new Set<string>();
    if (open) {
      keep.add(open.id);
      if (open.parentId) keep.add(open.parentId);
      for (const era of eras) if (era.parentId === open.id) keep.add(era.id);
    }
    return eras.filter((era) => {
      if (band !== "all" && era.band !== band && !keep.has(era.id)) return false;
      return era.depth <= limit || keep.has(era.id);
    });
  }, [eras, zoom, openId, band]);

  const track = Math.max(480, axisPx / Math.max(viewWidth, 0.04) - GUTTER);
  const placed = useMemo(() => {
    return visible.map((era) => ({
      ...era,
      ...placeBar(yearToT(stops, era.start), yearToT(stops, era.end), labelPx(era, todayYear), track),
    }));
  }, [visible, stops, todayYear, track]);

  const swimGroups = useMemo(() => {
    return BANDS.flatMap((item) => {
      const members = placed.filter((era) => era.band === item.id);
      if (members.length === 0) return [];
      const lanes = packLanes(
        members.map((era) => ({
          id: era.id,
          depth: era.depth,
          start: era.t0 * 1000,
          end: (era.t0 + era.span) * 1000,
        })),
      );
      const rows = new Map<number, PlacedEra[]>();
      for (const era of members) {
        const lane = lanes.get(era.id) ?? 0;
        const list = rows.get(lane) ?? [];
        list.push(era);
        rows.set(lane, list);
      }
      return [{
        id: item.id,
        label: item.label,
        lanes: [...rows.entries()]
          .sort((a, b) => a[0] - b[0])
          .map(([, list]) => list.sort((a, b) => a.t0 - b.t0)),
      }];
    });
  }, [placed]);

  const listGroups = useMemo(() => {
    return BANDS.flatMap((item) => {
      const members = visible.filter((era) => era.band === item.id).sort((a, b) => a.start - b.start || a.name.localeCompare(b.name));
      return members.length ? [{ id: item.id, label: item.label, eras: members }] : [];
    });
  }, [visible]);

  const ticks = useMemo(
    () => axisTicks(zoom, todayYear).map((tick) => ({ ...tick, t: yearToT(stops, tick.year) })),
    [zoom, todayYear, stops],
  );
  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return [];
    return eras.filter((era) => era.name.toLowerCase().includes(needle)).slice(0, 8);
  }, [eras, query]);
  const hotEra = eras.find((era) => era.id === hot?.id);
  const hotChildren = hotEra ? eras.filter((era) => era.parentId === hotEra.id) : [];

  function timeWidth() {
    const el = scroller.current;
    if (!el) return 1;
    return Math.max(1, el.scrollWidth - GUTTER);
  }

  function readT(ratio: number) {
    const el = scroller.current;
    if (!el) return 0;
    const view = Math.max(1, el.clientWidth - GUTTER);
    return Math.max(0, Math.min(1, (el.scrollLeft + ratio * view) / timeWidth()));
  }

  function applyAnchor() {
    const el = scroller.current;
    const anchor = anchorRef.current;
    if (!el || !anchor) return;
    const view = Math.max(1, el.clientWidth - GUTTER);
    const left = Math.max(0, anchor.t * timeWidth() - anchor.ratio * view);
    const previous = el.style.scrollBehavior;
    el.style.scrollBehavior = "auto";
    el.scrollLeft = left;
    el.style.scrollBehavior = previous;
  }

  function revealBar(id: string) {
    const el = scroller.current;
    const bar = document.getElementById(`era-bar-${id}`);
    if (!el || !bar) return;
    const box = el.getBoundingClientRect();
    const rect = bar.getBoundingClientRect();
    if (rect.top >= box.top + 48 && rect.bottom <= box.bottom - 12) return;
    const top = rect.top - box.top + el.scrollTop;
    el.scrollTop = Math.max(0, top - 56);
  }

  function syncFrame() {
    const el = scroller.current;
    if (!el) return;
    const time = timeWidth();
    const view = Math.max(1, el.clientWidth - GUTTER);
    const start = Math.max(0, Math.min(1, el.scrollLeft / time));
    const end = Math.max(start, Math.min(1, (el.scrollLeft + view) / time));
    setEdges({
      left: el.scrollLeft > 8,
      right: el.scrollLeft + el.clientWidth < el.scrollWidth - 8,
    });
    setWindowFrame((prev) => (Math.abs(prev.start - start) < 0.002 && Math.abs(prev.end - end) < 0.002 ? prev : { start, end }));
    const startYear = Math.round(tToYear(stops, start));
    const endYear = Math.round(tToYear(stops, end));
    setViewing(`${yearLabel(startYear, todayYear)} – ${yearLabel(endYear, todayYear)}`);
  }

  function writeUrl(era: string | null, mode: "push" | "replace") {
    if (variant !== "full") return;
    const name = nearestZoom(stops, todayYear, viewWidthRef.current);
    const at = Math.round(tToYear(stops, readT(0.5)));
    const url = new URL(window.location.href);
    if (name === "millennia") url.searchParams.delete("zoom");
    else url.searchParams.set("zoom", name);
    url.searchParams.set("at", String(at));
    if (era) url.searchParams.set("era", era);
    else url.searchParams.delete("era");
    const next = `${url.pathname}${url.search}${url.hash}`;
    const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (next === current) return;
    const method = mode === "push" ? "pushState" : "replaceState";
    window.history[method](null, "", next);
  }

  function revealRow(node: HTMLElement) {
    const rootStyle = getComputedStyle(document.documentElement);
    const root = Number.parseFloat(rootStyle.fontSize) || 16;
    const px = (value: string) => {
      if (value.endsWith("rem")) return Number.parseFloat(value) * root;
      return Number.parseFloat(value) || 0;
    };
    // html scroll-padding clears the site header. The row's scroll-margin clears the band bar.
    const clearance = px(rootStyle.scrollPaddingTop) + px(getComputedStyle(node).scrollMarginTop);
    const top = node.getBoundingClientRect().top;
    if (top >= clearance && top <= window.innerHeight - 160) return;
    const next = window.scrollY + top - clearance;
    window.scrollTo({ top: Math.max(0, next), behavior: reducedMotion() ? "auto" : "smooth" });
  }

  function focusHeader(id: string) {
    window.requestAnimationFrame(() => {
      const node = document.getElementById(`era-row-${id}`);
      if (!node) return;
      revealRow(node);
      node.focus({ preventScroll: true });
    });
  }

  function ensureZoom(era: TimelineEra) {
    const want: ZoomName = era.depth >= 2 ? "decades" : era.depth === 1 ? "centuries" : "millennia";
    const order: ZoomName[] = ["millennia", "centuries", "decades"];
    const current = nearestZoom(stops, todayYear, viewWidthRef.current);
    const next = order.indexOf(want) > order.indexOf(current) ? want : current;
    anchorRef.current = { t: yearToT(stops, (era.start + era.end) / 2), ratio: 0.35 };
    if (next !== current) {
      const width = zoomWidth(stops, todayYear, next);
      viewWidthRef.current = width;
      setViewWidth(width);
    }
  }

  function toggle(id: string) {
    const next = openRef.current === id ? null : id;
    const era = eras.find((item) => item.id === id);
    if (next && era) ensureZoom(era);
    setOpenId(next);
    setHot(null);
    writeUrl(next, "push");
    if (variant !== "full") return;
    if (narrowRef.current) {
      if (!next) focusHeader(id);
      return;
    }
    focusHeader(next ?? id);
  }

  function setZoom(name: ZoomName) {
    const around = Math.round(tToYear(stops, readT(0.5)));
    const year = name === "millennia" ? around : yearOnPeriod(periodsFor(eras, name), around);
    anchorRef.current = { t: yearToT(stops, year), ratio: 0.5 };
    const width = zoomWidth(stops, todayYear, name);
    viewWidthRef.current = width;
    setViewWidth(width);
    setSwap((current) => current + 1);
    writeUrl(openRef.current, "replace");
  }

  function scrollToPeriod(period: { id: string; start: number; end: number }) {
    const el = scroller.current;
    if (!el) return;
    const t = yearToT(stops, (period.start + period.end) / 2);
    anchorRef.current = { t, ratio: 0.5 };
    const view = Math.max(1, el.clientWidth - GUTTER);
    const left = Math.max(0, t * timeWidth() - 0.5 * view);
    const start = el.scrollLeft;
    revealBar(period.id);
    setSwap((current) => current + 1);
    if (reducedMotion() || Math.abs(left - start) < 2) {
      el.style.scrollBehavior = "auto";
      el.scrollLeft = left;
      revealBar(period.id);
      syncFrame();
      return;
    }
    requestAnimationFrame((started) => {
      const frame = (now: number) => {
        const progress = Math.min(1, (now - started) / 180);
        const eased = 1 - (1 - progress) ** 3;
        el.scrollLeft = start + (left - start) * eased;
        if (progress < 1) requestAnimationFrame(frame);
        else {
          revealBar(period.id);
          syncFrame();
        }
      };
      frame(started);
    });
  }

  function nudge(delta: number) {
    anchorRef.current = { t: Math.max(0, Math.min(1, readT(0.5) + delta)), ratio: 0.5 };
    applyAnchor();
    syncFrame();
  }

  function showHot(id: string | null, element: HTMLElement | null) {
    window.clearTimeout(hoverTimer.current);
    if (!id || !element) {
      hoverTimer.current = window.setTimeout(() => setHot(null), 140);
      return;
    }
    const coarse = window.matchMedia("(hover: none)").matches;
    if (coarse && !element.matches(":focus")) return;
    const delay = element.matches(":focus") ? 0 : 250;
    hoverTimer.current = window.setTimeout(() => {
      const rect = element.getBoundingClientRect();
      const cardHeight = Math.min(420, window.innerHeight - 24);
      const below = rect.bottom + 12;
      let top = below + cardHeight > window.innerHeight - 8 ? Math.max(8, rect.top - cardHeight - 12) : below;
      top = Math.max(8, Math.min(top, window.innerHeight - cardHeight - 8));
      setHot({
        id,
        top,
        left: Math.max(8, Math.min(rect.left, window.innerWidth - 440)),
        maxHeight: window.innerHeight - top - 12,
      });
    }, delay);
  }

  function move(scope: "lane" | "list", id: string, key: string) {
    const order = scope === "lane"
      ? [...visible].sort((a, b) => yearToT(stops, a.start) - yearToT(stops, b.start) || a.lane - b.lane).map((era) => era.id)
      : listGroups.flatMap((group) => {
          const tops = group.eras.filter((era) => !group.eras.some((parent) => parent.id === era.parentId));
          return tops.flatMap((era) => [era.id, ...group.eras.filter((child) => child.parentId === era.id).map((child) => child.id)]);
        });
    const index = order.indexOf(id);
    if (index < 0) return;
    const forward = key === "ArrowRight" || key === "ArrowDown";
    const next = order[index + (forward ? 1 : -1)];
    if (!next) return;
    document.getElementById(scope === "lane" ? `era-bar-${next}` : `era-row-${next}`)?.focus();
  }

  function choose(era: TimelineEra) {
    setQuery("");
    setBand("all");
    ensureZoom(era);
    setOpenId(era.id);
    writeUrl(era.id, "push");
    if (!narrowRef.current) focusHeader(era.id);
  }

  useEffect(() => {
    viewWidthRef.current = viewWidth;
    openRef.current = openId;
    narrowRef.current = narrow;
  }, [viewWidth, openId, narrow]);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const measure = () => setAxisPx(el.clientWidth || 1200);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [narrow]);

  useLayoutEffect(() => {
    if (!booted.current && variant === "full" && !anchorRef.current) {
      const era = known ? eras.find((item) => item.id === known) : null;
      if (era) anchorRef.current = { t: yearToT(stops, (era.start + era.end) / 2), ratio: 0.35 };
      else if (initialAt != null) anchorRef.current = { t: yearToT(stops, yearOnPeriod(periodsFor(eras, initialZoom), initialAt)), ratio: 0.5 };
      else if (initialZoom !== "millennia") anchorRef.current = { t: yearToT(stops, yearOnPeriod(periodsFor(eras, initialZoom), todayYear)), ratio: 0.5 };
    }
    booted.current = true;
    applyAnchor();
    const name = nearestZoom(stops, todayYear, viewWidth);
    if (name !== "millennia" && anchorRef.current) {
      const year = Math.round(tToYear(stops, anchorRef.current.t));
      const periods = periodsFor(eras, name);
      const period = periods.find((item) => year >= item.start && year <= item.end) ?? periods[periodIndexNear(periods, year)];
      if (period) revealBar(period.id);
    }
    syncFrame();
    // Zoom and band layout change the scroll width. The helpers read the scroller ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewWidth, swimGroups.length]);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const onScroll = () => {
      syncFrame();
      window.clearTimeout(scrollTimer.current);
      scrollTimer.current = window.setTimeout(() => writeUrl(openRef.current, "replace"), 400);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  });

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey) {
        event.preventDefault();
        const rect = el.getBoundingClientRect();
        const ratio = (event.clientX - rect.left - GUTTER) / Math.max(1, el.clientWidth - GUTTER);
        const clamped = Math.max(0.05, Math.min(0.95, ratio));
        const next = Math.min(1, Math.max(zoomWidth(stops, todayYear, "decades"), viewWidthRef.current * (event.deltaY > 0 ? 1.12 : 0.88)));
        anchorRef.current = { t: readT(clamped), ratio: clamped };
        viewWidthRef.current = next;
        setViewWidth(next);
        return;
      }
      const horizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY) || event.shiftKey;
      if (!horizontal) return;
      event.preventDefault();
      el.scrollLeft += event.shiftKey && event.deltaX === 0 ? event.deltaY : event.deltaX;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  });

  useEffect(() => {
    if (variant !== "full") return;
    const boot = window.requestAnimationFrame(() => {
      if (known) {
        const era = eras.find((item) => item.id === known);
        if (era) anchorRef.current = { t: yearToT(stops, (era.start + era.end) / 2), ratio: 0.35 };
      } else if (initialAt != null) {
        anchorRef.current = { t: yearToT(stops, yearOnPeriod(periodsFor(eras, initialZoom), initialAt)), ratio: 0.5 };
      } else if (initialZoom !== "millennia") {
        anchorRef.current = { t: yearToT(stops, yearOnPeriod(periodsFor(eras, initialZoom), todayYear)), ratio: 0.5 };
      }
      applyAnchor();
      const hash = window.location.hash.replace(/^#era-/, "");
      if (!known && hash && eras.some((era) => era.id === hash)) {
        setOpenId(hash);
        writeUrl(hash, "replace");
      }
    });
    function onPop() {
      const params = new URLSearchParams(window.location.search);
      const name = params.get("zoom");
      const nextZoom = name === "centuries" || name === "decades" || name === "millennia" ? name : "millennia";
      const width = zoomWidth(stops, todayYear, nextZoom);
      viewWidthRef.current = width;
      setViewWidth(width);
      const era = params.get("era");
      setOpenId(era && eras.some((item) => item.id === era) ? era : null);
      const at = Number(params.get("at"));
      anchorRef.current = { t: yearToT(stops, Number.isFinite(at) ? at : todayYear), ratio: 0.5 };
      window.requestAnimationFrame(applyAnchor);
    }
    window.addEventListener("popstate", onPop);
    return () => {
      window.cancelAnimationFrame(boot);
      window.removeEventListener("popstate", onPop);
    };
    // The first visit restores the URL once. Later Back and Forward use popstate.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!openId || variant !== "full" || narrow) return;
    const node = document.getElementById(`era-row-${openId}`);
    if (node) revealRow(node);
  }, [openId, narrow, variant]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (!openRef.current && !hot) return;
      const id = openRef.current;
      if (id) {
        setOpenId(null);
        writeUrl(null, "push");
        focusHeader(id);
      }
      setHot(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    const el = scroller.current;
    if (!el) return;
    drag.current = { active: true, x: event.clientX, left: el.scrollLeft, moved: false, vx: 0, stamp: performance.now() };
    el.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const el = scroller.current;
    if (!el || !drag.current.active) return;
    const dx = event.clientX - drag.current.x;
    if (Math.abs(dx) > 6) drag.current.moved = true;
    const now = performance.now();
    const dt = Math.max(1, now - drag.current.stamp);
    drag.current.vx = (dx - (drag.current.left - el.scrollLeft)) / dt;
    drag.current.stamp = now;
    el.scrollLeft = drag.current.left - dx;
  }

  function onPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    const el = scroller.current;
    if (drag.current.moved) suppressClick.current = true;
    const velocity = drag.current.vx;
    drag.current.active = false;
    el?.releasePointerCapture(event.pointerId);
    if (!el || reducedMotion() || Math.abs(velocity) < 0.05) return;
    let last = performance.now();
    let vx = -velocity * 16;
    const step = (now: number) => {
      if (drag.current.active) return;
      const dt = now - last;
      last = now;
      el.scrollLeft += vx * dt;
      vx *= 0.92;
      if (Math.abs(vx) > 0.02) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  const previewGroups = BANDS.flatMap((item) => {
    const members = eras.filter((era) => era.band === item.id && era.depth === 0);
    return members.length ? [{ id: item.id, label: item.label, eras: members }] : [];
  });

  const frameStartYear = Math.round(tToYear(stops, windowFrame.start));
  const frameEndYear = Math.round(tToYear(stops, windowFrame.end));
  const frameMidYear = Math.round(tToYear(stops, (windowFrame.start + windowFrame.end) / 2));
  const zoomPeriods = periodsFor(eras, zoom);
  const allInView = zoomPeriods.length > 0 && zoomPeriods.every((period) => {
    const mid = (period.start + period.end) / 2;
    return mid >= frameStartYear && mid <= frameEndYear;
  });
  const previousPeriod = allInView ? null : neighborPeriod(zoomPeriods, frameMidYear, frameStartYear, frameEndYear, -1);
  const nextPeriod = allInView ? null : neighborPeriod(zoomPeriods, frameMidYear, frameStartYear, frameEndYear, 1);

  return (
    <section className="mt-6 min-w-0 max-w-full" aria-label="History timeline">
      <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Zoom">
          {ZOOMS.map((item) => (
            <button key={item.id} type="button" className="chip" aria-pressed={zoom === item.id} onClick={() => setZoom(item.id)}>
              {item.label}
            </button>
          ))}
        </div>
        {variant === "full" ? <p className="min-w-0 text-base text-[#d7c4a3] lg:text-lg" aria-live="polite">Now viewing {viewing}</p> : null}
      </div>
      {variant === "full" ? (
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Regions">
          <button type="button" className="chip" aria-pressed={band === "all"} onClick={() => setBand("all")}>All regions</button>
          {BANDS.map((item) => (
            <button key={item.id} type="button" className="chip" aria-pressed={band === item.id} onClick={() => setBand(item.id)}>
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
      {variant === "full" ? (
        <div className="era-jump relative mt-3 max-w-xl">
          <label className="block text-base lg:text-lg" htmlFor="era-jump">
            Find an era
          </label>
          <input
            id="era-jump"
            className="mt-1 w-full rounded-xl border border-[#8a7d6c] bg-[#191714] px-3 py-2 text-base lg:text-lg"
            role="combobox"
            aria-expanded={matches.length > 0}
            aria-controls={matches.length > 0 ? "era-jump-list" : undefined}
            aria-autocomplete="list"
            value={query}
            placeholder="Search eras"
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveMatch(0);
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setActiveMatch((index) => Math.min(matches.length - 1, index + 1));
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                setActiveMatch((index) => Math.max(0, index - 1));
              } else if (event.key === "Enter" && matches[activeMatch]) {
                event.preventDefault();
                choose(matches[activeMatch]);
              } else if (event.key === "Escape" && query) {
                event.stopPropagation();
                setQuery("");
              }
            }}
          />
          {matches.length > 0 ? (
            <ul id="era-jump-list" role="listbox" className="absolute z-20 mt-1 w-full rounded-xl border border-[#8a7d6c] bg-[#191714] p-1">
              {matches.map((era, index) => (
                <li key={era.id}>
                  <button type="button" role="option" aria-selected={index === activeMatch} className={`w-full rounded-lg px-3 py-2 text-left text-base lg:text-lg ${index === activeMatch ? "bg-[#f0b45a] text-[#1a140c]" : ""}`} onClick={() => choose(era)}>
                    {era.name}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <div className="relative mt-4 hidden lg:block">
        <div
          ref={scroller}
          className="tl-scroll"
          data-preview={variant === "preview" ? "true" : "false"}
          tabIndex={0}
          aria-label="Timeline"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onClickCapture={(event) => {
            if (!suppressClick.current) return;
            event.preventDefault();
            event.stopPropagation();
            suppressClick.current = false;
          }}
          onKeyDown={(event) => {
            if (event.target !== event.currentTarget) return;
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
            event.preventDefault();
            const direction = event.key === "ArrowRight" ? 1 : -1;
            const target = direction > 0 ? nextPeriod : previousPeriod;
            if (target) scrollToPeriod(target);
          }}
        >
          <div key={swap > 0 ? swap : "base"} className={swap > 0 ? "history-fade" : undefined}>
            <Swimlane
              groups={swimGroups}
              ticks={ticks}
              todayT={yearToT(stops, todayYear)}
              todayYear={todayYear}
              viewWidth={viewWidth}
              openId={openId}
              hotId={hot?.id ?? null}
              preview={variant === "preview"}
              onToggle={toggle}
              onHot={showHot}
              onKey={(id, key) => move("lane", id, key)}
            />
          </div>
        </div>
        {edges.left ? <span className="tl-fade tl-fade-left" aria-hidden="true" /> : null}
        {edges.right ? <span className="tl-fade tl-fade-right" aria-hidden="true" /> : null}
        <button type="button" className="tl-arrow tl-arrow-left" disabled={!previousPeriod} aria-label={stepControlName("Previous", zoom, previousPeriod)} onClick={() => previousPeriod && scrollToPeriod(previousPeriod)}>
          <span aria-hidden="true">‹</span>
        </button>
        <button type="button" className="tl-arrow tl-arrow-right" disabled={!nextPeriod} aria-label={stepControlName("Next", zoom, nextPeriod)} onClick={() => nextPeriod && scrollToPeriod(nextPeriod)}>
          <span aria-hidden="true">›</span>
        </button>
      </div>

      {variant === "full" ? (
        <div
          className="tl-map mt-3 hidden lg:block"
          role="slider"
          tabIndex={0}
          aria-label="Timeline overview"
          aria-valuemin={Math.round(tToYear(stops, 0))}
          aria-valuemax={Math.round(tToYear(stops, 1))}
          aria-valuenow={Math.round(tToYear(stops, (windowFrame.start + windowFrame.end) / 2))}
          aria-valuetext={`Now viewing ${viewing}`}
          onKeyDown={(event) => {
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
            event.preventDefault();
            event.stopPropagation();
            nudge(event.key === "ArrowRight" ? 0.06 : -0.06);
          }}
          onPointerDown={(event) => {
            const target = event.currentTarget;
            const place = (clientX: number) => {
              const rect = target.getBoundingClientRect();
              const t = (clientX - rect.left) / Math.max(1, rect.width);
              anchorRef.current = { t: Math.max(0, Math.min(1, t)), ratio: 0.5 };
              applyAnchor();
              syncFrame();
            };
            place(event.clientX);
            target.setPointerCapture(event.pointerId);
            const onMove = (move: PointerEvent) => place(move.clientX);
            const onUp = () => {
              target.removeEventListener("pointermove", onMove);
              target.removeEventListener("pointerup", onUp);
            };
            target.addEventListener("pointermove", onMove);
            target.addEventListener("pointerup", onUp);
          }}
        >
          {placed.map((era) => (
            <span key={era.id} className="tl-map-bar" style={{ left: `${era.t0 * 100}%`, width: `${Math.max(era.span * 100, 0.6)}%` }} />
          ))}
          <span className="tl-window" style={{ left: `${windowFrame.start * 100}%`, width: `${Math.max((windowFrame.end - windowFrame.start) * 100, 2)}%` }} />
        </div>
      ) : null}

      {variant === "preview" ? (
        <div className="mt-4 space-y-5 lg:hidden">
          {previewGroups.map((group) => (
            <section key={group.id} aria-labelledby={`preview-${group.id}`}>
              <h2 id={`preview-${group.id}`} className="band-sticky">{group.label}</h2>
              <ul className="band-rows">
                {group.eras.map((era) => (
                  <li key={era.id}>
                    <Link href={`/history?era=${era.id}`} className="era-row">
                      <span className="min-w-0 flex-1 px-3 py-3">
                        <span className="block text-lg">{era.name}</span>
                        <span className="mt-1 block text-base text-[#d7c4a3]">{yearLabel(era.start, todayYear)} – {yearLabel(era.end, todayYear)} · {countLabel(era.count)}</span>
                      </span>
                      <span className="flex shrink-0 gap-2 pr-3">
                        {era.posters.slice(0, 2).map((poster) => <Thumb key={poster.src} poster={poster} />)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <EraList
          groups={listGroups}
          todayYear={todayYear}
          openId={openId}
          sheet={narrow}
          onToggle={toggle}
          onKey={(id, key) => move("list", id, key)}
        />
      )}

      {hot && hotEra ? (
        <div
          className="era-hover"
          style={{ top: hot.top, left: hot.left, maxHeight: hot.maxHeight }}
          role="region"
          aria-label={`${hotEra.name} preview`}
          onMouseEnter={() => window.clearTimeout(hoverTimer.current)}
          onMouseLeave={() => showHot(null, null)}
        >
          <p className="section-title">{hotEra.name}</p>
          <p className="mt-1 text-base text-[#d7c4a3]">
            {yearLabel(hotEra.start, todayYear)} – {yearLabel(hotEra.end, todayYear)} · {countLabel(hotEra.count)} verified
          </p>
          {hotEra.posters.length > 0 ? (
            <ul className="mt-3 space-y-2">
              {hotEra.posters.slice(0, 3).map((poster) => (
                <li key={poster.src + poster.title} className="flex items-center gap-3">
                  <Thumb poster={poster} />
                  <span className="min-w-0 text-base leading-snug">{poster.title}</span>
                </li>
              ))}
            </ul>
          ) : null}
          {hotChildren.length > 0 ? (
            <p className="mt-3 text-base">Periods inside: {hotChildren.map((child) => child.name).join(", ")}</p>
          ) : null}
          <Link href={variant === "preview" ? `/history?era=${hotEra.id}` : `/history/${hotEra.id}`} className="chip mt-3">
            Open era
          </Link>
        </div>
      ) : null}
    </section>
  );
}
