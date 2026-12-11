"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { scoreAnnouncement, type ScoreCrest, type ScoreEvent, type ScorePayload } from "@/lib/scores-model";

type ScoreBoard = { events: ScoreEvent[]; crests: ScoreCrest[] };

const ScoreContext = createContext<ScoreBoard | null>(null);

export function useScoreEvents() {
  return useContext(ScoreContext)?.events ?? null;
}

export function useScoreCrests() {
  return useContext(ScoreContext)?.crests ?? [];
}

const REFRESH_MS = 45_000;

export function ScoreRefresh({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [board, setBoard] = useState<ScoreBoard | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const eventsRef = useRef<ScoreEvent[] | null>(null);

  useEffect(() => {
    eventsRef.current = board?.events ?? null;
  }, [board]);

  useEffect(() => {
    let timer = 0;
    let stopped = false;
    const visible = new Set<Element>();

    const liveOnScreen = () => visible.size > 0;

    const pull = async () => {
      try {
        const response = await fetch("/api/scores");
        if (!response.ok || stopped) return;
        const payload = (await response.json()) as ScorePayload;
        if (!payload.ok || !Array.isArray(payload.events) || stopped) return;
        const previous = eventsRef.current;
        if (previous) {
          const line = scoreAnnouncement(previous, payload.events);
          if (line) setAnnouncement(line);
        }
        const next = { events: payload.events, crests: Array.isArray(payload.crests) ? payload.crests : [] };
        eventsRef.current = next.events;
        setBoard(next);
      } catch {
        // Keep the schedule and any scores already on the card.
      }
    };

    const arm = () => {
      if (timer) window.clearInterval(timer);
      timer = 0;
      if (document.visibilityState !== "visible" || !liveOnScreen()) return;
      timer = window.setInterval(() => {
        if (document.visibilityState === "visible" && liveOnScreen()) void pull();
      }, REFRESH_MS);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.add(entry.target);
          else visible.delete(entry.target);
        }
        arm();
      },
      { threshold: 0.2 },
    );

    const watch = () => {
      const nodes = root.current?.querySelectorAll("[data-live-card='true']") || [];
      observer.disconnect();
      visible.clear();
      nodes.forEach((node) => observer.observe(node));
      arm();
    };

    const onVisible = () => {
      if (document.visibilityState === "visible" && liveOnScreen()) void pull();
      arm();
    };

    void pull();
    const mutations = new MutationObserver(watch);
    if (root.current) mutations.observe(root.current, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-live-card"] });
    watch();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      if (timer) window.clearInterval(timer);
      observer.disconnect();
      mutations.disconnect();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return (
    <ScoreContext.Provider value={board}>
      <div ref={root}>
        <p className="sr-only" aria-live="polite">
          {announcement}
        </p>
        {children}
      </div>
    </ScoreContext.Provider>
  );
}
