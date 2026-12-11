import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  awardSections,
  awardSummary,
  ceremonyHeading,
  ceremonyStamp,
  collapseCards,
  festivalRails,
  filterCards,
  mixPreview,
  oneCardPerFilm,
  ordinalFromSource,
  prizeLine,
  type PresentEntry,
  type PresentFilm,
} from "../lib/awards/present.ts";

const films = new Map<string, PresentFilm>([
  ["palme", { id: "palme", title: "Anora", year: 2024 }],
  ["rabiye", { id: "rabiye", title: "Rabiye Kurnaz vs. George W. Bush", year: 2022 }],
]);

function entry(partial: Partial<PresentEntry> & Pick<PresentEntry, "filmId" | "bodyId" | "year" | "category">): PresentEntry {
  return {
    result: "winner",
    source: "https://example.test/award",
    ...partial,
  };
}

test("a film with two prizes in one edition is one card, and another body stays its own card", () => {
  const entries = [
    entry({ filmId: "rabiye", bodyId: "berlin", year: 2022, category: "Silver Bear for Best Leading Performance", source: "https://en.wikipedia.org/wiki/72nd_Berlin_International_Film_Festival" }),
    entry({ filmId: "rabiye", bodyId: "berlin", year: 2022, category: "Silver Bear for Best Screenplay", source: "https://en.wikipedia.org/wiki/72nd_Berlin_International_Film_Festival" }),
    entry({ filmId: "palme", bodyId: "cannes", year: 2024, category: "Palme d'Or", source: "https://en.wikipedia.org/wiki/2024_Cannes_Film_Festival" }),
    entry({ filmId: "palme", bodyId: "oscars", year: 2025, category: "Best Picture", source: "https://en.wikipedia.org/wiki/97th_Academy_Awards" }),
  ];
  const cards = collapseCards(entries, films);
  const berlin = cards.filter((card) => card.filmId === "rabiye" && card.bodyId === "berlin");
  assert.equal(berlin.length, 1);
  assert.deepEqual(
    berlin[0].categories.map((item) => item.category).sort(),
    ["Silver Bear for Best Leading Performance", "Silver Bear for Best Screenplay"],
  );
  assert.equal(berlin[0].filmYear, 2022);
  assert.equal(berlin[0].ceremonyYear, 2022);

  const mixed = filterCards(cards, { result: "winner" });
  const palmeCards = mixed.filter((card) => card.filmId === "palme");
  assert.deepEqual(palmeCards.map((card) => card.bodyId).sort(), ["cannes", "oscars"]);
  assert.ok(palmeCards.every((card) => card.bodyName));

  const cannesOnly = filterCards(cards, { bodyId: "cannes", result: "winner" });
  assert.equal(cannesOnly.length, 1);
  assert.equal(cannesOnly[0].bodyId, "cannes");
  const oscarsOnly = filterCards(cards, { bodyId: "oscars", result: "winner" });
  assert.equal(oscarsOnly.length, 1);
  assert.equal(oscarsOnly[0].categories[0].category, "Best Picture");

  assert.equal(
    awardSummary(entries),
    "Berlin Silver Bear for Best Leading Performance 2022 · Berlin Silver Bear for Best Screenplay 2022 · Palme d'Or 2024 · Oscar Best Picture 2025",
  );
});

test("ceremony headers use the edition number from the source and list the newest year first", () => {
  assert.equal(ordinalFromSource("https://en.wikipedia.org/wiki/76th_Berlin_International_Film_Festival"), "76th");
  assert.equal(ordinalFromSource("https://en.wikipedia.org/wiki/2026_Cannes_Film_Festival"), null);
  assert.equal(
    ceremonyHeading("berlin", 2026, ["https://en.wikipedia.org/wiki/76th_Berlin_International_Film_Festival"]),
    "Berlin 2026 · 76th Berlinale",
  );
  const entries = [
    entry({ filmId: "rabiye", bodyId: "berlin", year: 2022, category: "Golden Bear", source: "https://en.wikipedia.org/wiki/72nd_Berlin_International_Film_Festival" }),
    entry({ filmId: "palme", bodyId: "berlin", year: 2026, category: "Golden Bear", source: "https://en.wikipedia.org/wiki/76th_Berlin_International_Film_Festival" }),
  ];
  const sections = awardSections(filterCards(collapseCards(entries, films), { bodyId: "berlin", result: "winner" }));
  assert.deepEqual(sections.map((section) => section.year), [2026, 2022]);
  assert.equal(sections[0].heading, "Berlin 2026 · 76th Berlinale");
});

test("home festival rows are separate, newest first, and a body with no titles is hidden", () => {
  const entries = [
    entry({ filmId: "palme", bodyId: "cannes", year: 2022, category: "Palme d'Or" }),
    entry({ filmId: "palme", bodyId: "cannes", year: 2026, category: "Best Director" }),
    entry({ filmId: "rabiye", bodyId: "oscars", year: 2024, category: "Best Picture" }),
  ];
  const rails = festivalRails(collapseCards(entries, films));
  assert.deepEqual(rails.map((rail) => rail.id), ["oscars", "cannes"]);
  assert.equal(rails[1].label, "Cannes · Palme d'Or 2022–2026");
  assert.deepEqual(rails[1].cards.map((card) => card.ceremonyYear), [2026, 2022]);
});

function onBoxCards() {
  const root = new URL("..", import.meta.url);
  const awards = JSON.parse(readFileSync(new URL("data/awards/awards.json", root), "utf8"));
  const matches = JSON.parse(readFileSync(new URL("data/catalog/matches.json", root), "utf8"));
  const onVsee = new Set(
    (matches.matches as { filmId: string; checked: boolean; onVsee: boolean }[])
      .filter((row) => row.checked && row.onVsee)
      .map((row) => row.filmId),
  );
  const filmMap = new Map<string, PresentFilm>(
    (awards.films as PresentFilm[]).map((film) => [film.id, film]),
  );
  const entries = (awards.entries as PresentEntry[]).filter((entry) => onVsee.has(entry.filmId));
  return collapseCards(entries, filmMap);
}

test("the home mix leads with the newest ceremony and lists each film once", () => {
  const cards = onBoxCards();
  const mixed = mixPreview(cards, 12);
  const newest = Math.max(...cards.map((card) => card.ceremonyYear));
  assert.equal(mixed.length, 12);
  assert.equal(new Set(mixed.map((card) => card.filmId)).size, mixed.length);
  assert.equal(mixed[0].ceremonyYear, newest);
  assert.ok(new Set(mixed.map((card) => card.ceremonyYear)).size > 1);
  assert.equal(oneCardPerFilm(cards).filter((card) => card.title === "CODA").length, 1);
  assert.notEqual(mixed[0].title, "CODA");
  assert.notEqual(mixed[0].filmYear, 2021);
});

test("CODA's Oscar wins collapse, and CODA still appears under every body that awarded it", () => {
  const root = new URL("..", import.meta.url);
  const awards = JSON.parse(readFileSync(new URL("data/awards/awards.json", root), "utf8"));
  const matches = JSON.parse(readFileSync(new URL("data/catalog/matches.json", root), "utf8"));
  const onVsee = new Set(
    (matches.matches as { filmId: string; checked: boolean; onVsee: boolean }[])
      .filter((row) => row.checked && row.onVsee)
      .map((row) => row.filmId),
  );
  const filmMap = new Map<string, PresentFilm>(
    (awards.films as PresentFilm[]).map((film) => [film.id, film]),
  );
  const coda = (awards.films as { id: string; title: string }[]).find((film) => film.title === "CODA");
  assert.ok(coda);
  const entries = (awards.entries as PresentEntry[]).filter((entry) => onVsee.has(entry.filmId));
  const cards = collapseCards(entries, filmMap);
  const oscar = cards.find((card) => card.filmId === coda.id && card.bodyId === "oscars" && card.ceremonyYear === 2022);
  assert.ok(oscar);
  assert.ok(oscar.categories.length >= 2);
  const bodies = new Set(cards.filter((card) => card.filmId === coda.id).map((card) => card.bodyId));
  assert.ok(bodies.has("oscars"));
  assert.ok(bodies.has("bafta"));
  assert.equal(filterCards(cards, { bodyId: "bafta", result: "all" }).some((card) => card.filmId === coda.id), true);
  const summary = awardSummary(entries.filter((entry) => entry.filmId === coda.id));
  assert.match(summary, /Oscar Best Picture 2022/);
  assert.match(summary, /BAFTA/);
});

test("a card line counts prizes and puts the ceremony beside the film year", () => {
  const categories = [
    { category: "Best Picture", result: "nominee" as const },
    { category: "Best Director", result: "nominee" as const },
    { category: "Best Actress", result: "nominee" as const },
  ];
  assert.equal(prizeLine("Oscars", categories), "Oscars · 3 nominations");
  assert.equal(prizeLine("Oscars", [{ category: "Best Picture", result: "winner" }, { category: "Best Director", result: "winner" }]), "Oscars · 2 wins");
  assert.equal(
    ceremonyStamp(2025, "Oscars", 2026, ["https://en.wikipedia.org/wiki/98th_Academy_Awards"]),
    "2025 · 98th Oscars",
  );
});
