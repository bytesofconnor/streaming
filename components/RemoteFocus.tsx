"use client";

import { useEffect } from "react";

function editable(node: Element | null) {
  if (!(node instanceof HTMLElement)) return false;
  const tag = node.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || node.isContentEditable;
}

function focusables() {
  return [...document.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])")].filter((node) => {
    if (node.getAttribute("aria-hidden") === "true") return false;
    const style = getComputedStyle(node);
    if (style.visibility === "hidden" || style.display === "none") return false;
    const rect = node.getBoundingClientRect();
    return rect.width >= 8 && rect.height >= 8;
  });
}

export function RemoteFocus() {
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "ArrowUp" && event.key !== "ArrowDown" && event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      const current = document.activeElement;
      if (editable(current) && (event.key === "ArrowLeft" || event.key === "ArrowRight")) return;
      if (current instanceof HTMLElement && current.closest(".era-hit, .poster-rail, .tl-scroll, .era-sheet, .era-jump")) return;
      const items = focusables();
      if (items.length === 0) return;
      if (!(current instanceof HTMLElement) || !items.includes(current)) {
        event.preventDefault();
        items[0]?.focus();
        return;
      }
      const from = current.getBoundingClientRect();
      const cx = from.left + from.width / 2;
      const cy = from.top + from.height / 2;
      let best: HTMLElement | null = null;
      let bestScore = Number.POSITIVE_INFINITY;
      for (const node of items) {
        if (node === current) continue;
        const rect = node.getBoundingClientRect();
        const dx = rect.left + rect.width / 2 - cx;
        const dy = rect.top + rect.height / 2 - cy;
        if (event.key === "ArrowLeft" && dx >= -8) continue;
        if (event.key === "ArrowRight" && dx <= 8) continue;
        if (event.key === "ArrowUp" && dy >= -8) continue;
        if (event.key === "ArrowDown" && dy <= 8) continue;
        const primary = event.key === "ArrowLeft" || event.key === "ArrowRight" ? Math.abs(dx) : Math.abs(dy);
        const secondary = event.key === "ArrowLeft" || event.key === "ArrowRight" ? Math.abs(dy) : Math.abs(dx);
        if (secondary > primary * 1.35 + 48) continue;
        const score = primary + secondary * 2.2;
        if (score < bestScore) {
          bestScore = score;
          best = node;
        }
      }
      if (!best) return;
      event.preventDefault();
      best.focus({ preventScroll: true });
      best.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return null;
}
