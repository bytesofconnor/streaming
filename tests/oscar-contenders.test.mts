import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  oscarAsOfLine,
  oscarCategoryGroups,
  oscarContenderRail,
  oscarContenderRailModel,
  oscarGuideTitle,
} from "../lib/awards/oscar-contenders.ts";

const doc = JSON.parse(readFileSync(new URL("../data/awards/oscar-contenders.json", import.meta.url), "utf8"));

test("the picture rail keeps only on-box posters and leads with the top prediction", () => {
  const rail = oscarContenderRailModel();
  assert.equal(rail.status, "contenders");
  assert.equal(rail.seeAllHref, "/awards/oscars-2027");
  assert.equal(oscarGuideTitle(rail.status), "2027 Oscar predictions");
  assert.match(oscarAsOfLine(rail.status, rail.asOf), /December 11, 2026/);
  assert.ok(rail.items.length > 0);
  assert.equal(rail.items[0]?.title, "The Odyssey");
  const onBox = new Set(
    doc.films
      .filter((film: { vsee: { onVsee?: boolean; poster?: string; slug?: string } }) => film.vsee.onVsee && String(film.vsee.poster || "").startsWith("https://"))
      .map((film: { vsee: { slug?: string } }) => film.vsee.slug),
  );
  for (const item of rail.items) {
    assert.ok(onBox.has(item.slug), item.title);
    assert.match(item.poster, /^https:\/\//);
    assert.match(item.href, /^\/film\//);
    assert.equal(new Set(item.signals).size, item.signals.length);
    assert.ok(item.signals.length >= 1 && item.signals.length <= 3);
  }
  assert.equal(rail.items.some((item) => item.slug === "mouse-2025"), false);
  assert.equal(oscarContenderRail("not-a-category").items.length, 0);
});

test("category groups drop empty categories and off-box titles", () => {
  const groups = oscarCategoryGroups();
  const picture = groups.find((group) => group.id === "picture");
  assert.ok(picture);
  assert.equal(picture.films.length, oscarContenderRailModel().items.length);
  assert.equal(groups.some((group) => group.films.length === 0), false);
  const slugs = groups.flatMap((group) => group.films.map((film) => film.slug));
  assert.equal(slugs.includes("mouse-2025"), false);
  for (const group of groups) {
    for (const film of group.films) {
      assert.match(film.poster, /^https:\/\//);
      assert.ok(film.sources.length >= 1);
      for (const source of film.sources) assert.match(source.href, /^https:\/\//);
    }
  }
});
