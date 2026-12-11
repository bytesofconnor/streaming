"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { PosterArt } from "@/components/Artwork";
import { rasterUrl } from "@/lib/artwork/urls";
import type { TitleCardModel } from "@/lib/title/view";

const OPEN_DELAY = 300;

function allowPreview() {
  return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}

function placePreview(rect: DOMRect) {
  const margin = 12;
  const width = Math.min(420, window.innerWidth - margin * 2);
  const height = 340;
  const within = (top: number, left: number) =>
    left >= margin && top >= margin && left + width <= window.innerWidth - margin && top + height <= window.innerHeight - margin;
  const hitsCard = (top: number, left: number) =>
    left < rect.right && left + width > rect.left && top < rect.bottom && top + height > rect.top;
  const candidates = [
    { top: Math.max(margin, Math.min(rect.top, window.innerHeight - height - margin)), left: rect.right + margin },
    { top: Math.max(margin, Math.min(rect.top, window.innerHeight - height - margin)), left: rect.left - width - margin },
    {
      top: rect.bottom + margin,
      left: Math.min(Math.max(margin, rect.left), window.innerWidth - width - margin),
    },
    {
      top: rect.top - height - margin,
      left: Math.min(Math.max(margin, rect.left), window.innerWidth - width - margin),
    },
  ];
  for (const spot of candidates) {
    if (within(spot.top, spot.left) && !hitsCard(spot.top, spot.left)) return { ...spot, width };
  }
  return {
    top: Math.max(margin, Math.min(rect.bottom + margin, window.innerHeight - height - margin)),
    left: Math.max(margin, window.innerWidth - width - margin),
    width,
  };
}

function Preview({ card }: { card: TitleCardModel }) {
  const ratings = [
    card.imdb != null ? `IMDb ${card.imdb}${card.imdbVotes ? ` · ${card.imdbVotes.toLocaleString("en-US")} votes` : ""}` : "",
    card.rottenTomatoes != null ? `Rotten Tomatoes ${card.rottenTomatoes}` : "",
    card.metacritic != null ? `Metacritic ${card.metacritic}` : "",
  ].filter(Boolean);
  return (
    <div data-testid="title-preview" role="region" aria-label={`${card.title} preview`} className="overflow-hidden rounded-3xl border border-[#d7c4a3] bg-[#0e0d0b] shadow-2xl">
      {rasterUrl(card.backdrop?.url) ? (
        <div className="relative h-28 overflow-hidden bg-[#241f1a]">
          <Image src={rasterUrl(card.backdrop?.url) || ""} alt="" fill sizes="420px" className="object-cover" />
        </div>
      ) : null}
      <div className="bg-[#0e0d0b] p-4">
        <p className="font-[family-name:var(--font-fraunces)] text-2xl leading-tight">
          {card.title}
          {card.year ? <span className="text-[#d7c4a3]"> {card.year}</span> : null}
        </p>
        {card.quality ? <p className="mt-2 inline-block rounded-full bg-[#241f1a] px-3 py-1 text-base">{card.quality}</p> : null}
        {ratings.length ? <p className="mt-2 text-base text-[#d7c4a3]">{ratings.join(" · ")}</p> : null}
        {card.directors.length ? (
          <p className="mt-2 text-base">
            {card.directors.map((person, index) => (
              <span key={`${person.name}-${index}`}>
                {index > 0 ? ", " : ""}
                {person.href ? (
                  <Link href={person.href} className="underline decoration-[#f0b45a] underline-offset-4">
                    {person.name}
                  </Link>
                ) : (
                  person.name
                )}
              </span>
            ))}
          </p>
        ) : null}
        {card.cast.length ? <p className="mt-2 text-base text-[#d7c4a3]">{card.cast.map((person) => person.name).join(", ")}</p> : null}
        {card.genres.length ? <p className="mt-2 text-base">{card.genres.join(", ")}</p> : null}
        {card.setIn.length ? <p className="mt-2 text-base">Set in {card.setIn.join(", ")}</p> : null}
        {card.awards ? <p className="mt-2 text-base">{card.awards}</p> : null}
        {card.watch ? <p className="mt-3 text-base text-[#f0b45a]">{card.watch}</p> : null}
      </div>
    </div>
  );
}

export function TitleCard({
  card,
  layout = "rail",
}: {
  card: TitleCardModel;
  layout?: "rail" | "grid" | "mini";
}) {
  const anchor = useRef<HTMLAnchorElement>(null);
  const openTimer = useRef<number | null>(null);
  const closeTimer = useRef<number | null>(null);
  const [open, setOpen] = useState(false);
  const [box, setBox] = useState<{ top: number; left: number; width: number } | null>(null);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    return () => {
      if (openTimer.current) window.clearTimeout(openTimer.current);
      if (closeTimer.current) window.clearTimeout(closeTimer.current);
    };
  }, []);

  function scheduleOpen() {
    if (!allowPreview()) return;
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    if (openTimer.current) window.clearTimeout(openTimer.current);
    openTimer.current = window.setTimeout(() => {
      const rect = anchor.current?.getBoundingClientRect();
      if (!rect) return;
      setBox(placePreview(rect));
      setOpen(true);
    }, OPEN_DELAY);
  }

  function scheduleClose() {
    if (openTimer.current) window.clearTimeout(openTimer.current);
    closeTimer.current = window.setTimeout(() => setOpen(false), 120);
  }

  const width = layout === "mini" ? "w-16 shrink-0" : layout === "grid" ? "w-full" : "w-36 shrink-0 sm:w-44 lg:w-52 xl:w-60";
  const director = card.directors[0];

  return (
    <div className={`${width} motion-safe:transition motion-safe:duration-200 motion-safe:hover:-translate-y-1 motion-safe:hover:scale-[1.03] motion-safe:focus-within:-translate-y-1 motion-safe:focus-within:scale-[1.03]`}>
      <Link
        ref={anchor}
        href={card.path}
        data-testid="title-card"
        aria-label={layout === "mini" ? card.title : undefined}
        onPointerEnter={(event) => {
          if (event.pointerType === "touch") return;
          scheduleOpen();
        }}
        onPointerLeave={scheduleClose}
        onFocus={scheduleOpen}
        onBlur={scheduleClose}
        className="block rounded-xl"
      >
        <PosterArt artwork={card.poster} backdrop={card.backdrop} title={card.title} sizes={layout === "mini" ? "64px" : "180px"} />
        {layout === "mini" ? null : (
          <>
            <p className="mt-2 text-base leading-snug">{card.title}</p>
            {card.year || card.quality ? (
              <p className="text-base text-[#d7c4a3]">{[card.year, card.quality].filter(Boolean).join(" · ")}</p>
            ) : null}
          </>
        )}
      </Link>
      {layout !== "mini" && director?.href ? (
        <Link href={director.href} className="mt-1 inline-block text-base underline decoration-[#f0b45a] underline-offset-4">
          {director.name}
        </Link>
      ) : null}
      {open && box && typeof document !== "undefined"
        ? createPortal(
            <div
              style={{ position: "fixed", top: box.top, left: box.left, width: box.width, zIndex: 40 }}
              onPointerEnter={() => {
                if (closeTimer.current) window.clearTimeout(closeTimer.current);
              }}
              onPointerLeave={scheduleClose}
            >
              <Preview card={card} />
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
