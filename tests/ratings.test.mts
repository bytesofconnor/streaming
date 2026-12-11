import assert from "node:assert/strict";
import test from "node:test";
import { imdbLabel, metacriticLabel, ratingBits, rtLabel, voteLabel } from "../lib/ratings/format.ts";
import type { TitleRatings } from "../lib/data/types.ts";

test("Rotten Tomatoes is rendered as a percent and a missing score is omitted", () => {
  assert.equal(rtLabel(94), "RT 94%");
  assert.equal(rtLabel(0), "RT 0%");
  assert.equal(rtLabel(null), null);
  assert.equal(rtLabel(undefined), null);
  assert.equal(rtLabel(7.9), null);
  assert.equal(rtLabel(101), null);
  assert.equal(metacriticLabel(72), "MC 72");
  assert.equal(metacriticLabel(72.5), null);
});

test("IMDb shows one decimal and the vote count, and a card with no scores has no bits", () => {
  assert.equal(imdbLabel(8), "IMDb 8.0");
  assert.equal(voteLabel(1109088), "1,109,088 votes");
  assert.equal(voteLabel(0), null);
  const full: TitleRatings = {
    imdbId: "tt10366460",
    imdb: { value: 8, votes: 1500, source: "imdb-dataset", sourceUrl: "https://datasets.imdbws.com/title.ratings.tsv.gz", capturedAt: "2026-12-11" },
    rottenTomatoes: { value: 94, source: "wikidata", sourceUrl: "https://www.wikidata.org/wiki/Q104686893", capturedAt: "2026-12-11", reviewedAt: "2022-11-29" },
    metacritic: { value: 72, source: "wikidata", sourceUrl: "https://www.wikidata.org/wiki/Q104686893", capturedAt: "2026-12-11", reviewedAt: "2025-08-30" },
  };
  assert.deepEqual(ratingBits(full).map((bit) => bit.text), ["IMDb 8.0", "1,500 votes", "RT 94%", "MC 72"]);
  assert.deepEqual(ratingBits(undefined), []);
  assert.deepEqual(ratingBits({ imdbId: "tt0" }), []);
});
