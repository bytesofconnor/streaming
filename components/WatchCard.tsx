"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type FocusEvent, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import { fromVseePoster } from "@/lib/artwork/urls";
import type { Artwork, TitleRatings } from "@/lib/data/types";
import type { FilmPreview } from "@/lib/films/preview";
import { PosterArt } from "./Artwork";
import { QualityBadge } from "./QualityBadge";
import { RatingChips } from "./RatingChips";

const HOVER_DELAY = 250;
const LONG_PRESS = 500;

function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function finePointer() {
  return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}

function placePreview(rect: DOMRect) {
  const margin = 12;
  const width = Math.min(420, window.innerWidth - margin * 2);
  const height = 360;
  const candidates = [
    { top: Math.max(margin, rect.top), left: rect.right + margin },
    { top: Math.max(margin, rect.top), left: rect.left - width - margin },
    { top: rect.bottom + margin, left: Math.max(margin, Math.min(rect.left, window.innerWidth - width - margin)) },
  ];
  for (const spot of candidates) {
    const fits = spot.left >= margin && spot.top >= margin && spot.left + width <= window.innerWidth - margin && spot.top + 120 <= window.innerHeight;
    const covers = spot.left < rect.right && spot.left + width > rect.left && spot.top < rect.bottom && spot.top + height > rect.top;
    if (fits && !covers) return { ...spot, width };
  }
  return {
    top: Math.max(margin, window.innerHeight - height - margin),
    left: Math.max(margin, window.innerWidth - width - margin),
    width,
  };
}

function PreviewBody({ title, preview, rating }: { title: string; preview: FilmPreview; rating?: TitleRatings | null }) {
  return (
    <div className="space-y-3 text-base leading-snug">
      {preview.synopsis ? (
        <p>
          {preview.synopsis.text}{" "}
          <a href={preview.synopsis.url} className="inline-flex min-h-11 items-center text-[#f0b45a] underline decoration-2 underline-offset-4">
            {preview.synopsis.source}
          </a>
        </p>
      ) : null}
      {preview.acclaim ? <p>{preview.acclaim}</p> : null}
      <RatingChips rating={rating} votes />
      {preview.runtime || preview.genres?.length ? (
        <p className="text-[#d7c4a3]">{[preview.runtime, preview.genres?.join(", ")].filter(Boolean).join(" · ")}</p>
      ) : null}
      {preview.directors?.length ? (
        <p>
          {preview.directors.map((person, index) => (
            <span key={`${person.name}-${index}`}>
              {index > 0 ? ", " : ""}
              {person.href ? (
                <Link href={person.href} className="inline-flex min-h-11 items-center underline decoration-[#f0b45a] underline-offset-4">
                  {person.name}
                </Link>
              ) : (
                person.name
              )}
            </span>
          ))}
        </p>
      ) : null}
      {preview.trailer ? (
        <p>
          <a href={preview.trailer.href} className="inline-flex min-h-11 items-center text-[#f0b45a] underline decoration-2 underline-offset-4">
            Trailer
          </a>
          <span className="sr-only"> {preview.trailer.title}</span>
        </p>
      ) : null}
      {preview.watch || preview.quality ? (
        <p className="text-[#d7c4a3]">{[preview.watch ? `Watch on ${preview.watch}` : "", preview.quality ? `Quality: ${preview.quality}` : ""].filter(Boolean).join(" · ")}</p>
      ) : null}
      {!preview.synopsis && !preview.acclaim ? <p className="text-[#d7c4a3]">No synopsis is on file for {title}.</p> : null}
    </div>
  );
}

export function WatchCard({
  href,
  title,
  poster,
  artwork,
  backdrop,
  lines,
  rating,
  quality,
  preview,
  layout = "row",
}: {
  href: string;
  title: string;
  poster?: string | null;
  artwork?: Artwork | null;
  backdrop?: Artwork | null;
  lines?: string[];
  rating?: TitleRatings | null;
  quality?: string | null;
  preview?: FilmPreview | null;
  layout?: "row" | "rail";
}) {
  const art = artwork || fromVseePoster(poster);
  const reactId = useId();
  const previewId = `${reactId}-preview`;
  const sheetId = `${reactId}-sheet`;
  const titleId = `${reactId}-title`;
  const cardRef = useRef<HTMLElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const detailsRef = useRef<HTMLButtonElement>(null);
  const openTimer = useRef<number | null>(null);
  const closeTimer = useRef<number | null>(null);
  const pressTimer = useRef<number | null>(null);
  const suppressClick = useRef(false);
  const [hover, setHover] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [box, setBox] = useState<{ top: number; left: number; width: number } | null>(null);
  const showDetails = Boolean(
    preview && (preview.synopsis || preview.acclaim || preview.runtime || preview.genres?.length || preview.directors?.length || preview.trailer || preview.watch),
  );

  function clearTimers() {
    if (openTimer.current) window.clearTimeout(openTimer.current);
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    if (pressTimer.current) window.clearTimeout(pressTimer.current);
  }

  useEffect(() => clearTimers, []);

  useEffect(() => {
    if (!hover && !sheet) return;
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setHover(false);
      setSheet(false);
      detailsRef.current?.focus();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hover, sheet]);

  useEffect(() => {
    if (sheet) closeRef.current?.focus();
  }, [sheet]);

  function openHover() {
    const rect = cardRef.current?.getBoundingClientRect();
    if (!rect) return;
    setBox(placePreview(rect));
    setHover(true);
  }

  function scheduleHover() {
    if (!showDetails || !finePointer()) return;
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    if (openTimer.current) window.clearTimeout(openTimer.current);
    const delay = reducedMotion() ? 0 : HOVER_DELAY;
    openTimer.current = window.setTimeout(openHover, delay);
  }

  function scheduleClose() {
    if (openTimer.current) window.clearTimeout(openTimer.current);
    closeTimer.current = window.setTimeout(() => setHover(false), 120);
  }

  function onPointerDown(event: ReactPointerEvent) {
    if (event.pointerType !== "touch" || !showDetails) return;
    pressTimer.current = window.setTimeout(() => {
      suppressClick.current = true;
      setSheet(true);
    }, LONG_PRESS);
  }

  function onPointerUp() {
    if (pressTimer.current) window.clearTimeout(pressTimer.current);
  }

  function onFocus(event: FocusEvent<HTMLAnchorElement>) {
    if (!showDetails || !event.currentTarget.matches(":focus-visible")) return;
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    if (openTimer.current) window.clearTimeout(openTimer.current);
    openTimer.current = window.setTimeout(openHover, reducedMotion() ? 0 : 80);
  }

  function onBlur(event: FocusEvent) {
    const next = event.relatedTarget as Node | null;
    if (panelRef.current?.contains(next) || cardRef.current?.contains(next)) return;
    scheduleClose();
  }

  const copy = (
    <>
      <p className="text-base font-bold leading-snug">{title}</p>
      {(lines || []).filter(Boolean).map((line) => (
        <p key={line} className="text-base leading-snug text-[#f6f1e7]">
          {line}
        </p>
      ))}
      <div className="flex flex-wrap items-center gap-1.5">
        <RatingChips rating={rating} />
        <QualityBadge quality={quality} />
      </div>
    </>
  );
  const panel = hover && box && showDetails && preview ? (
    <div
      ref={panelRef}
      id={previewId}
      data-testid="film-preview"
      role="region"
      aria-label={`${title} preview`}
      style={{ position: "fixed", top: box.top, left: box.left, width: box.width, zIndex: 40 }}
      className="preview-pop max-h-[70vh] overflow-auto rounded-3xl border border-[#8a7d6c] bg-[#0e0d0b] p-4 shadow-2xl"
      onPointerEnter={() => {
        if (closeTimer.current) window.clearTimeout(closeTimer.current);
      }}
      onPointerLeave={scheduleClose}
    >
      <p className="mb-2 text-xl font-bold leading-tight">{title}</p>
      <PreviewBody title={title} preview={preview} rating={rating} />
    </div>
  ) : null;

  const sheetNode = sheet && preview ? (
    <div className="fixed inset-0 z-50 bg-[#0e0d0b]/70" onClick={() => setSheet(false)}>
      <div
        id={sheetId}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="absolute inset-x-0 bottom-0 max-h-[80vh] overflow-auto rounded-t-3xl border border-[#8a7d6c] bg-[#0e0d0b] p-4"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2 id={titleId} className="text-xl font-bold leading-tight">{title}</h2>
          <button ref={closeRef} type="button" className="inline-flex min-h-11 items-center px-3 text-base" onClick={() => { setSheet(false); detailsRef.current?.focus(); }}>
            Close
          </button>
        </div>
        <PreviewBody title={title} preview={preview} rating={rating} />
      </div>
    </div>
  ) : null;

  const details = showDetails ? (
    <button
      ref={detailsRef}
      type="button"
      className="film-details inline-flex min-h-11 shrink-0 items-center self-start rounded-full border border-[#8a7d6c] px-3 text-base text-[#f6f1e7]"
      aria-expanded={sheet}
      aria-controls={sheetId}
      onClick={(event) => {
        if (!suppressClick.current) {
          setSheet((open) => !open);
          return;
        }
        suppressClick.current = false;
        event.preventDefault();
      }}
    >
      Details
      <span className="sr-only"> for {title}</span>
    </button>
  ) : null;

  const linkClass = layout === "rail" ? "flex w-full flex-col gap-2" : "flex min-w-0 flex-1 gap-3";

  return (
    <article
      ref={cardRef}
      className={
        layout === "rail"
          ? "card-link flex w-64 shrink-0 flex-col gap-2 rounded-xl border border-transparent sm:w-72"
          : "card-link flex gap-3 rounded-2xl border border-[#2e2a24] bg-[#191714] p-3"
      }
      onPointerEnter={(event) => {
        if (event.pointerType === "touch") return;
        scheduleHover();
      }}
      onPointerLeave={scheduleClose}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <Link
        href={href}
        aria-describedby={hover ? previewId : undefined}
        className={linkClass}
        onFocus={onFocus}
        onBlur={onBlur}
        onClick={(event) => {
          if (!suppressClick.current) return;
          suppressClick.current = false;
          event.preventDefault();
        }}
      >
        <span className={layout === "rail" ? "block overflow-hidden rounded-xl" : "w-32 shrink-0 overflow-hidden rounded-xl sm:w-40"}>
          <PosterArt artwork={art} backdrop={backdrop} title={title} sizes={layout === "rail" ? "256px" : "160px"} zoom />
        </span>
        <span className="flex min-w-0 flex-col gap-1">{copy}</span>
      </Link>
      {details}
      {panel && typeof document !== "undefined" ? createPortal(panel, document.body) : null}
      {sheetNode && typeof document !== "undefined" ? createPortal(sheetNode, document.body) : null}
    </article>
  );
}
