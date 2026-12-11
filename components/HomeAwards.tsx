"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { Row } from "@/components/Poster";
import { WatchCard } from "@/components/WatchCard";
import { categoryLine, mixPreview, yearPreview, type AwardCardModel } from "@/lib/awards/present";
import type { TitleRatings } from "@/lib/data/types";

export type HomeAwardCard = AwardCardModel & {
  posterUrl: string | null;
  href: string;
  quality: string | null;
  rating: TitleRatings | null;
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
  const router = useRouter();
  const selected = params.get("awards") || "mix";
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

  function choose(id: string) {
    const next = new URLSearchParams(params.toString());
    if (id === "mix") next.delete("awards");
    else next.set("awards", id);
    const text = next.toString();
    router.replace(text ? `/?${text}` : "/", { scroll: false });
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
              className={`inline-flex min-h-11 shrink-0 items-center rounded-full px-4 text-base font-semibold ${
                pressed ? "bg-[#f0b45a] text-[#1a140c]" : "border border-[#f6f1e7] text-[#f6f1e7]"
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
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
                lines={[
                  `${full.bodyName}`,
                  full.filmYear ? `Release year ${full.filmYear}` : "",
                  `Ceremony ${full.ceremonyYear}`,
                  categoryLine(full.categories),
                ].filter(Boolean)}
                rating={full.rating}
                quality={full.quality}
              />
            );
          })}
        </Row>
      )}
    </section>
  );
}
