import assert from "node:assert/strict";
import test from "node:test";
import { addMonths, currentReleases, inReleaseWindow, releasedLabel } from "../lib/releases/select.ts";
import type { ReleaseRecord } from "../lib/data/types.ts";

const TODAY = "2026-12-11";

function row(partial: Partial<ReleaseRecord>): ReleaseRecord {
  return {
    type: "movie",
    slug: partial.slug || "example",
    title: partial.title || "Example",
    imdbId: partial.imdbId ?? "tt1",
    poster: null,
    quality: partial.quality ?? "1080p",
    releaseDate: partial.releaseDate || "2026-01-01",
    precision: partial.precision || "day",
    source: partial.source || "wikidata-p577",
    capturedAt: "2026-12-11",
    usRelease: partial.usRelease ?? true,
  };
}

test("twelve months back clamps a leap day onto the last real day", () => {
  assert.equal(addMonths("2028-02-29", -12), "2027-02-28");
  assert.equal(addMonths("2026-12-11", -12), "2025-12-11");
});

test("a full release date is labeled and only the last 12 months qualify", () => {
  assert.equal(releasedLabel("2025-11-21", "day"), "Released Nov 21, 2025");
  assert.equal(releasedLabel("2026-11", "month"), "Released Nov 2026");
  assert.equal(inReleaseWindow("2025-12-11", "day", TODAY), true);
  assert.equal(inReleaseWindow("2025-12-10", "day", TODAY), false);
  assert.equal(inReleaseWindow("2026-12-12", "day", TODAY), false);
  assert.equal(inReleaseWindow("2026-11", "month", TODAY), true);
  assert.equal(inReleaseWindow("2026-12", "month", TODAY), false);
  assert.equal(inReleaseWindow("2025-12", "month", TODAY), false);
});

test("new releases sort newest first and drop dates outside the window", () => {
  const titles = currentReleases([
    row({ slug: "old", title: "Old", releaseDate: "2024-01-02" }),
    row({ slug: "nov", title: "November", releaseDate: "2026-11-02" }),
    row({ slug: "dec", title: "December", releaseDate: "2026-12-09" }),
    row({ slug: "future", title: "Future", releaseDate: "2026-12-20" }),
  ], TODAY);
  assert.deepEqual(titles.map((title) => title.slug), ["dec", "nov"]);
});
