import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { decadeChoices, filterBrowse, titleCount, type BrowseCard } from "../lib/awards/browse.ts";
import { ceremonyStamp, collapseCards, prizeLine, type PresentEntry, type PresentFilm } from "../lib/awards/present.ts";

function card(partial: Partial<BrowseCard> & Pick<BrowseCard, "filmId" | "bodyId" | "bodyRegion" | "ceremonyYear">): BrowseCard {
  return {
    key: partial.key || `${partial.filmId}-${partial.bodyId}-${partial.ceremonyYear}`,
    title: partial.title || partial.filmId,
    filmYear: partial.filmYear ?? 2024,
    bodyName: partial.bodyName || partial.bodyId,
    heading: partial.heading || String(partial.ceremonyYear),
    prizeLabel: partial.prizeLabel || `${partial.bodyName || partial.bodyId} · 1 win`,
    ceremonyLabel: partial.ceremonyLabel || `${partial.filmYear ?? 2024} · ${partial.bodyName || partial.bodyId}`,
    categories: partial.categories || [{ category: "Best Picture", result: "winner" }],
    posterUrl: partial.posterUrl ?? "https://example.test/poster.jpg",
    href: partial.href || "/awards",
    quality: partial.quality ?? "1080p",
    imdbId: partial.imdbId ?? null,
    cannesOscar: partial.cannesOscar ?? false,
    ...partial,
  };
}

test("a ceremony region is wider than one body, and year combines with it", () => {
  const cards = [
    card({ filmId: "oscar", bodyId: "oscars", bodyRegion: "hollywood", ceremonyYear: 2026, title: "Oscar film" }),
    card({ filmId: "globe", bodyId: "globes", bodyRegion: "hollywood", ceremonyYear: 2025, title: "Globe film" }),
    card({ filmId: "palme", bodyId: "cannes", bodyRegion: "europe", ceremonyYear: 2026, title: "Palme film" }),
  ];
  assert.equal(titleCount(filterBrowse(cards, { region: "hollywood" })), 2);
  assert.equal(titleCount(filterBrowse(cards, { body: "oscars" })), 1);
  assert.equal(filterBrowse(cards, { region: "europe", body: "oscars" }).length, 0);
  assert.deepEqual(filterBrowse(cards, { region: "europe", year: 2026 }).map((item) => item.filmId), ["palme"]);
  assert.deepEqual(decadeChoices([2026, 2022]), []);
  assert.deepEqual(decadeChoices([2010, 2024]).map((item) => item.label), ["2020s", "2010s"]);
});

test("on-box Hollywood ceremonies are not the same list as the Oscars", () => {
  const root = new URL("..", import.meta.url);
  const awards = JSON.parse(readFileSync(new URL("data/awards/awards.json", root), "utf8"));
  const matches = JSON.parse(readFileSync(new URL("data/catalog/matches.json", root), "utf8"));
  const onVsee = new Set(
    (matches.matches as { filmId: string; checked: boolean; onVsee: boolean; poster?: string | null }[])
      .filter((row) => row.checked && row.onVsee)
      .map((row) => row.filmId),
  );
  const posters = new Map(
    (matches.matches as { filmId: string; poster?: string | null; artwork?: { poster?: { url?: string } | null } }[])
      .map((row) => [row.filmId, row.artwork?.poster?.url || row.poster || null]),
  );
  const regions = new Map((awards.bodies as { id: string; region: string }[]).map((body) => [body.id, body.region]));
  const filmMap = new Map<string, PresentFilm>((awards.films as PresentFilm[]).map((film) => [film.id, film]));
  const entries = (awards.entries as PresentEntry[]).filter((entry) => onVsee.has(entry.filmId));
  const cards: BrowseCard[] = collapseCards(entries, filmMap).map((card) => ({
    key: card.key,
    filmId: card.filmId,
    title: card.title,
    filmYear: card.filmYear,
    ceremonyYear: card.ceremonyYear,
    bodyId: card.bodyId,
    bodyName: card.bodyName,
    bodyRegion: regions.get(card.bodyId) || "",
    heading: card.heading,
    prizeLabel: prizeLine(card.bodyName, card.categories),
    ceremonyLabel: ceremonyStamp(card.filmYear, card.bodyName, card.ceremonyYear, []),
    categories: card.categories,
    posterUrl: posters.get(card.filmId) || null,
    href: "/awards",
    quality: null,
    imdbId: null,
    cannesOscar: false,
  }));
  const hollywood = titleCount(filterBrowse(cards, { region: "hollywood", result: "winner" }));
  const oscars = titleCount(filterBrowse(cards, { body: "oscars", result: "winner" }));
  assert.ok(hollywood > oscars);
  assert.ok(filterBrowse(cards, { year: 2026, result: "winner" }).every((card) => card.ceremonyYear === 2026));
  assert.ok(cards.every((card) => card.posterUrl));
});
