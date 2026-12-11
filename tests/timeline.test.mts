import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { bandFor } from "../lib/timeline/bands.ts";
import { decadesMostlyEmpty, decadeLabel, neighborPeriod, periodsFor, stepControlName, yearOnPeriod } from "../lib/timeline/periods.ts";
import { placeBar } from "../lib/timeline/place.ts";
import { parseYear, parseZoom, timelineHref } from "../lib/timeline/query.ts";
import type { TimelineEra } from "../lib/timeline/types.ts";

const root = new URL("..", import.meta.url);

function read(rel: string) {
  return JSON.parse(readFileSync(new URL(rel, root), "utf8"));
}

const graph = read("data/graph/graph.json");
const bounds = read("data/timeline/bounds.json");

test("every era has reviewed timeline bounds", () => {
  assert.equal(bounds.version, 1);
  assert.ok(Array.isArray(bounds.eras));
  const rows = new Map<string, { id: string; start: number; end: number; parent: string | null }>();
  for (const row of bounds.eras) {
    assert.equal(typeof row.id, "string");
    assert.ok(row.id.length > 0, "bounds row is missing an id");
    assert.equal(typeof row.start, "number");
    assert.equal(typeof row.end, "number");
    assert.ok(Number.isFinite(row.start) && Number.isFinite(row.end), `${row.id} has a non-finite year`);
    assert.ok(row.start < row.end, `${row.id} ends before it starts`);
    assert.ok(row.parent === null || typeof row.parent === "string", `${row.id} parent must be an id or null`);
    assert.ok(!rows.has(row.id), `duplicate bounds for ${row.id}`);
    rows.set(row.id, row);
  }
  for (const era of graph.eras) {
    assert.ok(rows.has(era.id), `${era.id} is missing from data/timeline/bounds.json`);
  }
  for (const row of bounds.eras) {
    if (row.parent !== null) {
      assert.ok(rows.has(row.parent), `${row.id} parent ${row.parent} has no bounds`);
    }
  }
});

test("eras inherit their root band", () => {
  const parent = new Map<string, string | null>(bounds.eras.map((row: { id: string; parent: string | null }) => [row.id, row.parent]));
  const of = (id: string) => parent.get(id) ?? null;
  assert.equal(bandFor("crusades", of), "europe");
  assert.equal(bandFor("ww2", of), "modern");
  assert.equal(bandFor("holocaust", of), "modern");
  assert.equal(bandFor("feudal-japan", of), "asia");
  assert.equal(bandFor("napoleonic", of), "wars");
  assert.equal(bandFor("american-revolution", of), "americas");
  assert.equal(bandFor("not-a-real-era", of), "more");
});

test("short bars stay inside the track", () => {
  const long = placeBar(0.4, 0.7, 80, 1000);
  assert.equal(long.beside, false);
  assert.ok(long.t0 >= 0 && long.t0 + long.span <= 1);
  const start = placeBar(0.01, 0.02, 220, 800);
  assert.equal(start.beside, true);
  assert.equal(start.side, "start");
  assert.ok(start.t0 >= 0 && start.t0 + start.span <= 1);
  const end = placeBar(0.97, 0.99, 220, 800);
  assert.equal(end.beside, true);
  assert.equal(end.side, "end");
  assert.ok(end.t0 >= 0 && end.t0 + end.span <= 1);
});

test("timeline links keep millennia as the default zoom", () => {
  assert.equal(parseZoom(undefined), "millennia");
  assert.equal(parseZoom("decades"), "decades");
  assert.equal(parseZoom("nope"), "millennia");
  assert.equal(parseYear(undefined, 2026), 2026);
  assert.equal(parseYear("1492", 2026), 1492);
  assert.equal(parseYear("nope", 2026), 2026);
  assert.equal(timelineHref({}), "/history");
  assert.equal(timelineHref({ zoom: "centuries", at: 1776, era: "feudal-japan" }), "/history?zoom=centuries&at=1776&era=feudal-japan");
});

function era(partial: Pick<TimelineEra, "id" | "name" | "start" | "end" | "depth" | "count"> & Partial<TimelineEra>): TimelineEra {
  return {
    parentId: null,
    lane: 0,
    band: "more",
    posters: [],
    ...partial,
  };
}

test("zoom stops only include periods that have titles", () => {
  const rows = [
    era({ id: "medieval", name: "Medieval Europe", start: 500, end: 1500, depth: 0, count: 10 }),
    era({ id: "empty-child", name: "Empty", start: 800, end: 900, depth: 1, count: 0, parentId: "medieval" }),
    era({ id: "vikings", name: "Vikings", start: 793, end: 1066, depth: 1, count: 4, parentId: "medieval" }),
    era({ id: "civil-war", name: "American Civil War", start: 1861, end: 1865, depth: 0, count: 8 }),
    era({ id: "ww2", name: "World War II", start: 1939, end: 1945, depth: 1, count: 12, parentId: "twentieth" }),
    era({ id: "twentieth", name: "20th century", start: 1901, end: 2000, depth: 0, count: 40 }),
  ];
  assert.deepEqual(periodsFor(rows, "millennia").map((period) => period.id), ["medieval", "civil-war", "twentieth"]);
  assert.deepEqual(periodsFor(rows, "centuries").map((period) => period.id), ["vikings", "civil-war", "ww2"]);
  assert.deepEqual(periodsFor(rows, "decades").map((period) => period.id), ["civil-war", "ww2"]);
  for (const period of periodsFor(rows, "decades")) assert.ok(period.count > 0);
  assert.equal(decadeLabel(1593), "1590s");
  assert.equal(decadeLabel(-221), "230s BC");
  assert.equal(periodsFor(rows, "decades")[0]?.stepLabel, "1860s");
  assert.equal(stepControlName("Previous", "decades", { stepLabel: "1590s" }), "Previous decade: 1590s");
  assert.equal(stepControlName("Next", "decades", null), "Next decade");
  assert.equal(yearOnPeriod(periodsFor(rows, "decades"), 1600), (1861 + 1865) / 2);
  assert.equal(decadesMostlyEmpty(rows, 2026), true);
  const dense = [
    era({ id: "a", name: "A", start: 1900, end: 1920, depth: 0, count: 2 }),
    era({ id: "b", name: "B", start: 1910, end: 1930, depth: 0, count: 2 }),
  ];
  assert.equal(decadesMostlyEmpty(dense, 1930), false);
  const decades = periodsFor(rows, "decades");
  assert.equal(neighborPeriod(decades, 1600, 1550, 1650, 1)?.id, "civil-war");
  assert.equal(neighborPeriod(decades, 1863, 1860, 1870, 1)?.id, "ww2");
  assert.equal(neighborPeriod(decades, 1863, 1860, 1870, -1), null);
});
