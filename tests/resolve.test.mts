import assert from "node:assert/strict";
import test from "node:test";
import { resolveRequest } from "../lib/resolve.ts";

test("a blank search does not invent a channel", async () => {
  const result = await resolveRequest("  ", async () => {
    throw new Error("should not be called");
  });
  assert.equal(result.action, null);
  assert.equal(result.headline, "Nothing matched");
});

test("ESPN+ is not reported as a Heat Live number", async () => {
  const result = await resolveRequest("ESPN+", async () => {
    throw new Error("should not be called");
  });
  assert.equal(result.headline, "ESPN+");
  assert.equal(result.action, null);
  assert.match(result.detail, /not a number/i);
});

test("Heat prefers a national channel over an unnamed live event", async () => {
  const result = await resolveRequest("Heat", async (path) => {
    assert.match(path, /sports\/games\?league=nba/);
    return {
      games: [
        {
          away: "Boston Celtics",
          home: "Miami Heat",
          start: "2026-12-11T01:00:00Z",
          channels: [
            { number: 1705, name: "NBA Live event 5", slug: "nba-live-event-5" },
            { number: 809, name: "ESPN", slug: "espn" },
          ],
        },
      ],
    };
  });
  assert.equal(result.action?.kind, "tune");
  if (result.action?.kind === "tune") {
    assert.equal(result.action.channelNumber, 809);
    assert.equal(result.action.appName, "Heat Live");
  }
});

test("soccer context keeps Wolves off the Timberwolves", async () => {
  const result = await resolveRequest("Wolves football", async () => {
    throw new Error("should not be called");
  });
  assert.equal(result.headline, "Wolverhampton Wanderers");
  assert.equal(result.action, null);
});

test("wild game resolves to the Minnesota Wild on a national channel", async () => {
  const result = await resolveRequest("wild game", async (path) => {
    assert.match(path, /sports\/games\?league=nhl/);
    return {
      games: [{
        away: "Chicago Blackhawks",
        home: "Minnesota Wild",
        start: "2026-12-11T01:00:00Z",
        channels: [
          { number: 1701, name: "NHL Live event 1", slug: "nhl-live-event-1" },
          { number: 812, name: "ESPN", slug: "espn" },
        ],
      }],
    };
  });
  assert.equal(result.action?.kind, "tune");
  if (result.action?.kind === "tune") assert.equal(result.action.channelNumber, 812);
});

test("a title search names the app and the phrase", async () => {
  const result = await resolveRequest("Dune", async (path) => {
    if (path.startsWith("titles?")) {
      return { results: [{ type: "movie", slug: "dune-2021", title: "Dune", year: 2021 }] };
    }
    return {
      type: "movie",
      slug: "dune-2021",
      title: "Dune",
      year: 2021,
      overview: "A desert.",
      available_on: [{ key: "heatvod", name: "Heat VOD", quality: "1080p" }],
    };
  });
  assert.equal(result.headline, "Dune");
  assert.equal(result.action?.kind, "search");
  if (result.action?.kind === "search") {
    assert.equal(result.action.appName, "Heat VOD");
    assert.equal(result.action.phrase, "Dune");
  }
});
