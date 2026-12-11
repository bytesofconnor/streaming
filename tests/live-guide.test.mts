import assert from "node:assert/strict";
import test from "node:test";
import { curateLive, formatWindow, homeHighlights, parseGame, progressPercent } from "../lib/live-guide.ts";
import type { LiveRow } from "../lib/vsee.ts";

function row(partial: {
  number: number;
  name: string;
  slug: string;
  category?: string;
  now?: string;
  next?: string;
  start?: string;
  end?: string;
  nextStart?: string;
  nextEnd?: string;
  catalog?: { type: string; slug: string } | null;
}): LiveRow {
  const start = partial.start || "2026-12-11T00:00:00Z";
  const end = partial.end || "2026-12-11T02:00:00Z";
  return {
    channel: { number: partial.number, name: partial.name, slug: partial.slug, category: partial.category },
    on_now: partial.now ? { title: partial.now, start, end, catalog_title: partial.catalog } : { title: "", start, end },
    next: partial.next
      ? { title: partial.next, start: partial.nextStart || "2026-12-11T02:00:00Z", end: partial.nextEnd || "2026-12-11T04:00:00Z" }
      : null,
  };
}

test("a live game keeps the league and both teams", () => {
  const game = parseGame("College Basketball - Maryland-Eastern Shore at Virginia Tech");
  assert.deepEqual(game, {
    league: "College Basketball",
    teams: ["Maryland-Eastern Shore", "Virginia Tech"],
    versus: "at",
  });
  const tournament = parseGame("Women's College Volleyball - NCAA Tournament: Kansas at Pittsburgh");
  assert.equal(tournament?.league, "Women's College Volleyball");
  assert.deepEqual(tournament?.teams, ["Kansas", "Pittsburgh"]);
  const nfl = parseGame("Live NFL Vikings @ Patriots");
  assert.equal(nfl?.league, "NFL");
  assert.deepEqual(nfl?.teams, ["Vikings", "Patriots"]);
});

test("worth watching hides filler and keeps games, movies, and news", () => {
  const guide = curateLive(
    [
      row({ number: 822, name: "NBA TV", slug: "nba", category: "Sports", now: "NBA Basketball - New Orleans Pelicans at Brooklyn Nets", next: "NBA Basketball - Detroit Pistons at Philadelphia 76ers" }),
      row({ number: 880, name: "NESN+", slug: "nesn-plus", category: "Sports", now: "NHL Hockey - Unobstructed Views - Bruins Alt-Cast: Boston Bruins at Tampa Bay Lightning" }),
      row({ number: 871, name: "Marquee", slug: "marquee", category: "Sports", now: "Cubs Classics - 1998: Astros at Cubs" }),
      row({ number: 212, name: "Cinemax Classics", slug: "cinemax-classics", category: "Movies", now: "Movie - Batman Forever" }),
      row({ number: 9, name: "Shop", slug: "shop", category: "Entertainment", now: "Paid Programming" }),
      row({ number: 10, name: "Empty", slug: "empty", category: "Entertainment", now: "On now" }),
      row({ number: 85, name: "HBO East", slug: "hbo", category: "Movies", now: "Movie - Oppenheimer", next: "Movie - Scream", catalog: { type: "movie", slug: "oppenheimer-2023" } }),
      row({ number: 31, name: "Cinemax East", slug: "cinemax", category: "Movies", now: "Movie - Us" }),
      row({ number: 209, name: "Cinemax Hits", slug: "cinemax-hits", category: "Movies", now: "Movie - Us" }),
      row({ number: 89, name: "HBO Drama", slug: "hbo-drama", category: "Movies", now: "The Wire - The Pager" }),
      row({ number: 37, name: "CNN", slug: "cnn", category: "News", now: "Anderson Cooper 360", next: "The Source With Kaitlan Collins" }),
      row({ number: 35, name: "CNBC", slug: "cnbc", category: "News", now: "Shark Tank" }),
      row({ number: 1409, name: "Sky Sports News", slug: "ssn", category: "UK", now: "Sky Sports News" }),
      row({ number: 801, name: "ACC Network", slug: "acc", category: "Sports", now: "College Basketball - Loyola-Chicago at Howard", next: "College Football - ACC Championship: Wake Forest vs. Miami" }),
    ],
    "2026-12-11T01:00:00Z",
  );
  assert.equal(guide.heroes[0]?.teams?.[0], "New Orleans Pelicans");
  assert.equal(guide.heroes.some((pick) => pick.title.includes("Alt-Cast")), false);
  assert.equal(guide.games.some((pick) => /classics/i.test(pick.title)), false);
  assert.equal([...guide.heroes, ...guide.games, ...guide.movies].some((pick) => pick.title === "Batman Forever"), false);
  assert.equal([...guide.heroes, ...guide.movies].some((pick) => pick.channel.slug === "shop"), false);
  const oppenheimer = guide.movies.find((pick) => pick.title === "Oppenheimer") || guide.heroes.find((pick) => pick.title === "Oppenheimer");
  assert.ok(oppenheimer);
  assert.equal(oppenheimer?.catalog?.slug, "oppenheimer-2023");
  assert.equal(oppenheimer?.nextTitle, "Scream");
  const us = guide.movies.filter((pick) => pick.title === "Us");
  assert.equal(us.length, 1);
  assert.equal(us[0]?.channel.number, 31);
  assert.equal(guide.movies.some((pick) => pick.title.includes("The Wire")), false);
  assert.equal(guide.news.some((pick) => pick.title === "Anderson Cooper 360"), true);
  assert.equal(guide.news.some((pick) => pick.title === "Shark Tank"), false);
  assert.equal(guide.news.some((pick) => pick.channel.slug === "ssn"), false);
  const championship = [...guide.heroes, ...guide.games].find((pick) => pick.league === "College Football");
  assert.equal(championship?.phase, "next");
  assert.deepEqual(championship?.teams, ["Wake Forest", "Miami"]);
  const home = homeHighlights(guide);
  assert.ok(home.length >= 3);
  assert.equal(home[0]?.kind, "game");
  assert.ok(home.some((pick) => pick.kind === "movie"));
  assert.ok(home.some((pick) => pick.kind === "news"));
});

test("times and progress use the guide clock", () => {
  assert.equal(formatWindow("2026-12-11T00:00:00Z", "2026-12-11T02:00:00Z"), "6 PM–8 PM CT");
  assert.equal(progressPercent("2026-12-11T00:00:00Z", "2026-12-11T02:00:00Z", "2026-12-11T01:00:00Z"), 50);
  assert.equal(progressPercent("2026-12-11T00:00:00Z", "2026-12-11T02:00:00Z", "2026-12-11T03:00:00Z"), null);
});
