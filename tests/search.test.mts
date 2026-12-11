import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import test from "node:test";
import { getMetadata } from "../lib/data/store.ts";
import { search, type SearchSources } from "../lib/search/engine.ts";

const sources: SearchSources = {
  games: async (league) => {
    if (league === "nhl") {
      return [{
        away: "Chicago Blackhawks",
        home: "Minnesota Wild",
        start: "2026-12-11T01:00:00Z",
        status: "pre",
        channels: [
          { number: 1701, name: "NHL Live event 1", slug: "nhl-live-event-1" },
          { number: 812, name: "ESPN", slug: "espn" },
        ],
      }];
    }
    if (league === "nba") {
      return [{
        away: "Boston Celtics",
        home: "Miami Heat",
        start: "2026-12-11T01:00:00Z",
        status: "in",
        channels: [
          { number: 1705, name: "NBA Live event 5", slug: "nba-live-event-5" },
          { number: 809, name: "ESPN", slug: "espn" },
        ],
      }];
    }
    if (league === "nfl") {
      return [{
        away: "Atlanta Falcons",
        home: "New Orleans Saints",
        start: "2026-12-14T18:00:00Z",
        status: "pre",
        channels: [{ number: 804, name: "FOX", slug: "fox" }],
      }];
    }
    return [];
  },
  soccer: async (team) => {
    if (team.id !== "southampton") return [];
    return [{
      home: "Southampton",
      away: "Portsmouth",
      league: "Championship",
      start: "2026-12-12T19:30:00Z",
      state: "pre",
      crest: "https://a.espncdn.com/i/teamlogos/soccer/500/376.png",
      channel: { number: 451, name: "Sky Sports Football", slug: "sky-sports-football" },
    }];
  },
  channelBySlug: async (slug) => (
    slug === "espn" ? { number: 809, name: "ESPN", slug: "espn", onNow: "NBA Basketball" } : null
  ),
  channelByNumber: async (channelNumber) => (
    channelNumber === 801 ? { number: 801, name: "ACC Network", slug: "acc-network", onNow: "College Basketball" } : null
  ),
};

const options = { semantic: false as const };

function ask(query: string) {
  return search(query, sources, options);
}

test("verified catalog is the only movie and show source", async () => {
  const ids = new Set(getMetadata().titles.filter((title) => title.verification.onVsee).map((title) => title.id));
  assert.ok(ids.size > 0);
  const result = await ask("nolan movies");
  for (const hit of result.hits) {
    if (hit.group === "movie" || hit.group === "show") assert.ok(ids.has(hit.id), hit.title);
  }
});

test("bolivia queries return films set in Bolivia", async () => {
  for (const query of ["movies that take place in bolivia", "bolivia films"]) {
    const result = await ask(query);
    assert.ok(result.hits.length >= 1, query);
    for (const hit of result.hits.slice(0, 3)) {
      assert.match(hit.reason, /Set in Bolivia/);
      assert.ok(hit.group === "movie" || hit.group === "show");
    }
  }
});

test("wild game and minnesota wild tonight return the NHL game on Heat Live", async () => {
  for (const query of ["wild game", "minnesota wild tonight"]) {
    const result = await ask(query);
    const hit = result.hits[0];
    assert.ok(hit, query);
    assert.match(`${hit.title} ${hit.reason}`, /Minnesota Wild/);
    assert.match(hit.watch, /Heat Live 812/);
    assert.equal(hit.group, "live");
  }
});

test("heat game prefers a national channel", async () => {
  const result = await ask("heat game");
  assert.match(result.hits[0]?.title || "", /Heat/);
  assert.match(result.hits[0]?.watch || "", /Heat Live 809/);
});

test("saints match and the southhampton typo return Southampton", async () => {
  for (const query of ["saints match", "southhampton"]) {
    const result = await ask(query);
    const hit = result.hits[0];
    assert.ok(hit, query);
    assert.match(`${hit.title} ${hit.reason}`, /Southampton/);
    assert.equal(hit.group, "soccer");
    assert.match(hit.watch, /Heat Live 451/);
  }
});

test("nolan movies and christopher nolan are directed by Christopher Nolan", async () => {
  for (const query of ["nolan movies", "christopher nolan"]) {
    const result = await ask(query);
    const top = result.hits.slice(0, 3);
    assert.ok(top.length >= 1, query);
    for (const hit of top) assert.match(hit.reason, /Directed by Christopher Nolan/);
  }
});

test("ww2 movies stay inside the World War II era", async () => {
  const result = await ask("ww2 movies");
  assert.ok(result.hits.length >= 1);
  for (const hit of result.hits.slice(0, 3)) assert.match(hit.reason, /World War II/);
});

test("films about the space race use the space-race era", async () => {
  const result = await ask("films about the space race");
  assert.ok(result.hits.length >= 1);
  for (const hit of result.hits.slice(0, 3)) assert.match(hit.reason, /Space Race/);
});

test("oscar best picture 2023 is Everything Everywhere All at Once", async () => {
  const result = await ask("oscar best picture 2023");
  assert.equal(result.hits[0]?.title, "Everything Everywhere All at Once");
  assert.match(result.hits[0]?.reason || "", /Oscar Best Picture, 2023/);
});

test("palme dor returns Palme d'Or winners", async () => {
  const result = await ask("palme dor");
  const top = result.hits.slice(0, 3);
  assert.ok(top.length >= 1);
  for (const hit of top) assert.match(hit.reason, /Palme d'Or/);
});

test("that space movie with matthew mcconaughey is Interstellar when it is verified", async () => {
  const verified = getMetadata().titles.some((title) => title.imdbId === "tt0816692" && title.verification.onVsee);
  const result = await ask("that space movie with matthew mcconaughey");
  if (!verified) {
    assert.ok(result.hits.every((hit) => hit.title !== "Interstellar"));
    return;
  }
  assert.equal(result.hits[0]?.title, "Interstellar");
  assert.match(result.hits[0]?.reason || "", /Matthew McConaughey/);
});

test("espn and channel 801 are Heat Live channels", async () => {
  const espn = await ask("espn");
  assert.equal(espn.hits[0]?.title, "ESPN");
  assert.match(espn.hits[0]?.watch || "", /Heat Live 809/);
  assert.equal(espn.hits[0]?.group, "channel");
  const acc = await ask("channel 801");
  assert.equal(acc.hits[0]?.title, "ACC Network");
  assert.match(acc.hits[0]?.watch || "", /Heat Live 801/);
});

test("scary movies set in japan are horror films set in Japan", async () => {
  const result = await ask("scary movies set in japan");
  assert.ok(result.hits.length >= 1);
  for (const hit of result.hits.slice(0, 3)) {
    assert.match(hit.reason, /Horror/);
    assert.match(hit.reason, /Set in Japan/);
    assert.equal(hit.group, "movie");
  }
});

test("query table", async () => {
  const queries = [
    "movies that take place in bolivia",
    "bolivia films",
    "wild game",
    "minnesota wild tonight",
    "heat game",
    "saints match",
    "southhampton",
    "nolan movies",
    "christopher nolan",
    "ww2 movies",
    "films about the space race",
    "oscar best picture 2023",
    "palme dor",
    "that space movie with matthew mcconaughey",
    "espn",
    "channel 801",
    "scary movies set in japan",
  ];
  const table = [];
  for (const query of queries) {
    const result = await ask(query);
    table.push({
      query,
      top: result.hits.slice(0, 3).map((hit) => `${hit.title}${hit.year ? ` (${hit.year})` : ""} — ${hit.reason} — ${hit.watch}`),
    });
  }
  writeFileSync("/tmp/search-top3.json", JSON.stringify(table, null, 2));
  assert.equal(table.length, queries.length);
});
