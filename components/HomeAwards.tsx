"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { Row } from "@/components/Poster";
import { WatchCard } from "@/components/WatchCard";
import type { FilmPreview } from "@/lib/films/preview";
import { replaceShallow } from "@/lib/nav/shallow";
import { mixPreview, yearPreview, type AwardCardModel } from "@/lib/awards/present";
import type { TitleRatings } from "@/lib/data/types";

export type HomeAwardCard = AwardCardModel & {
  posterUrl: string | null;
  href: string;
  quality: string | null;
  rating: TitleRatings | null;
  prizeLabel: string;
  ceremonyLabel: string;
  preview?: FilmPreview | null;
};

type Option = { id: string; label: string };

export function HomeAwards({
  cards,
  showPredictions,
  children,
}: {
  cards: HomeAwardCard[];
  showPredictions: boolean;
  children?: ReactNode;
}) {
  const params = useSearchParams();
  const [selected, setSelected] = useState(params.get("awards") || "mix");
  const [hold, setHold] = useState(0);
  const contentRef = useRef<HTMLDivElement>(null);
  const years = [...new Set(cards.map((card) => card.ceremonyYear))].sort((a, b) => b - a);
  const options: Option[] = [
    { id: "mix", label: "Mix" },
    ...years.map((year) => ({ id: String(year), label: String(year) })),
  ];
  if (showPredictions) {
    options.push({ id: "predictions", label: "2027 Oscar predictions" });
  }
  const active = options.some((option) => option.id === selected) ? selected : "mix";
  const year = /^\d{4}$/.test(active) ? Number(active) : null;
  const shown = year ? yearPreview(cards, year) : active === "predictions" ? [] : mixPreview(cards);
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    function onPop() {
      setSelected(new URLSearchParams(window.location.search).get("awards") || "mix");
    }
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useLayoutEffect(() => {
    const next = contentRef.current?.offsetHeight ?? 0;
    setHold((current) => (next && next !== current ? next : current));
  }, [active]);

  function choose(id: string) {
    const apply = () => {
      setSelected(id);
      const next = new URLSearchParams(window.location.search);
      if (id === "mix") next.delete("awards");
      else next.set("awards", id);
      const text = next.toString();
      replaceShallow(text ? `/?${text}` : "/");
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

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const index = options.findIndex((option) => option.id === active);
    let next = index;
    if (event.key === "ArrowRight") next = (index + 1) % options.length;
    else if (event.key === "ArrowLeft") next = (index - 1 + options.length) % options.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = options.length - 1;
    else return;
    event.preventDefault();
    const option = options[next];
    choose(option.id);
    buttons.current[next]?.focus();
  }

  return (
    <section className="mt-7" data-testid="home-awards">
      <div
        role="radiogroup"
        aria-label="Award years"
        className="flex gap-2 overflow-x-auto pb-2"
        onKeyDown={onKeyDown}
      >
        {options.map((option, index) => {
          const pressed = option.id === active;
          return (
            <button
              key={option.id}
              ref={(node) => {
                buttons.current[index] = node;
              }}
              type="button"
              role="radio"
              aria-checked={pressed}
              tabIndex={pressed ? 0 : -1}
              onClick={() => choose(option.id)}
              className={`filter-chip inline-flex min-h-11 shrink-0 items-center rounded-full px-4 text-base font-semibold ${
                pressed ? "bg-[#f0b45a] text-[#1a140c]" : "border border-[#f6f1e7] text-[#f6f1e7]"
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
      <div className="result-card" style={{ minHeight: hold || undefined, viewTransitionName: "home-awards" }}>
        <div ref={contentRef}>
        {active === "predictions" && showPredictions ? (
          children
        ) : (
          <Row title={year ? `${year} award winners` : "Awards"} href={year ? `/awards?year=${year}` : "/awards"}>
            {shown.map((card) => {
              const full = card as HomeAwardCard;
              return (
                <WatchCard
                  key={full.key}
                  layout="rail"
                  href={full.href}
                  title={full.title}
                  poster={full.posterUrl}
                  lines={[full.prizeLabel, full.ceremonyLabel].filter(Boolean)}
                  rating={full.rating}
                  quality={full.quality}
                  preview={full.preview}
                />
              );
            })}
          </Row>
        )}
        </div>
      </div>
    </section>
  );
}
