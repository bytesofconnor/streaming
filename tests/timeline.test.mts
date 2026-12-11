import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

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
