"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { TimelinePoster } from "@/lib/timeline/types";
import { Thumb } from "./Thumb";

export function PosterRail({ posters, label }: { posters: TimelinePoster[]; label: string }) {
  const rail = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    const sync = () => {
      setEdges({
        left: el.scrollLeft > 8,
        right: el.scrollLeft + el.clientWidth < el.scrollWidth - 8,
      });
    };
    sync();
    el.addEventListener("scroll", sync, { passive: true });
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    return () => {
      el.removeEventListener("scroll", sync);
      observer.disconnect();
    };
  }, [posters]);

  function scrollBy(direction: number) {
    const el = rail.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: direction * Math.max(160, el.clientWidth * 0.75), behavior: reduced ? "auto" : "smooth" });
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    event.stopPropagation();
    scrollBy(event.key === "ArrowRight" ? 1 : -1);
  }

  if (posters.length === 0) return null;

  return (
    <div className="relative mt-4">
      <ul
        ref={rail}
        className="poster-rail flex gap-3 overflow-x-auto scroll-px-4 px-1 pb-2"
        aria-label={label}
        onKeyDown={onKeyDown}
      >
        {posters.map((poster) => (
          <li key={poster.src + poster.title} className="w-[72%] shrink-0 snap-start sm:w-40">
            <Link href={poster.href} className="block rounded-xl">
              <Thumb poster={poster} large />
              <span className="mt-2 line-clamp-2 min-h-[2.6rem] text-base leading-snug lg:text-lg" title={poster.title}>{poster.title}</span>
            </Link>
          </li>
        ))}
      </ul>
      {edges.left ? <span className="pointer-events-none absolute inset-y-0 left-0 w-12 bg-gradient-to-r from-[#191714] to-transparent" aria-hidden="true" /> : null}
      {edges.right ? <span className="pointer-events-none absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-[#191714] to-transparent" aria-hidden="true" /> : null}
      {edges.left ? (
        <button type="button" className="poster-arrow left-1" onClick={() => scrollBy(-1)} aria-label="Show earlier posters">
          <span aria-hidden="true">‹</span>
        </button>
      ) : null}
      {edges.right ? (
        <button type="button" className="poster-arrow right-1" onClick={() => scrollBy(1)} aria-label="Show later posters">
          <span aria-hidden="true">›</span>
        </button>
      ) : null}
    </div>
  );
}
