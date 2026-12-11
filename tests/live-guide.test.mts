import assert from "node:assert/strict";
import test from "node:test";
import { curateLive, formatWindow, homeHighlights, listingRole, minutesLeft, orderByCoverage, parseGame, progressPercent } from "../lib/live-guide.ts";
import type { ScoreEvent } from "../lib/scores-model.ts";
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
  assert.equal(minutesLeft("2026-12-11T00:00:00Z", "2026-12-11T02:00:00Z", "2026-12-11T01:25:00Z"), 35);
  assert.equal(minutesLeft("2026-12-11T00:00:00Z", "2026-12-11T02:00:00Z", "2026-12-11T03:00:00Z"), null);
});

test("the same game on several channels is one card, US English first", () => {
  const guide = curateLive(
    [
      row({ number: 1407, name: "Sky Sports Main Events", slug: "sky", category: "UK", now: "NFL Football - Minnesota Vikings at New England Patriots" }),
      row({ number: 895, name: "TSN 1", slug: "tsn", category: "Sports", now: "NFL Football - Minnesota Vikings at New England Patriots" }),
      row({ number: 447, name: "ABC 5 Boston WCVB", slug: "wcvb", category: "Local", now: "NFL Football - Minnesota Vikings at New England Patriots" }),
      row({ number: 822, name: "NBA TV", slug: "nba", category: "Sports", now: "NBA Basketball - New Orleans Pelicans at Brooklyn Nets" }),
    ],
    "2026-12-11T01:00:00Z",
  );
  const picks = [...guide.heroes, ...guide.games];
  const vikings = picks.filter((pick) => pick.teams?.some((team) => /vikings/i.test(team)));
  assert.equal(vikings.length, 1);
  assert.equal(vikings[0]?.channel.number, 447);
  assert.equal(vikings[0]?.alsoOn.some((channel) => channel.number === 1407), true);
  const nfl = picks.findIndex((pick) => /vikings/i.test(pick.title));
  const nba = picks.findIndex((pick) => /pelicans/i.test(pick.title));
  assert.ok(nba !== -1 && nfl !== -1 && nba < nfl);
});

test("a sports listing with no live ESPN event is a replay and ranks below a real game", () => {
  const channel = { number: 859, name: "Fox Soccer Plus", slug: "fox-soccer" };
  const replay = {
    kind: "game" as const,
    title: "FIFA World Cup 2026 - Brazil vs Morocco",
    league: "FIFA World Cup 2026",
    teams: ["Brazil", "Morocco"] as [string, string],
    phase: "now" as const,
    channel,
  };
  const classic = {
    ...replay,
    title: "Cubs Classics - 1998: Houston Astros at Chicago Cubs",
    league: "MLB",
    teams: ["Houston Astros", "Chicago Cubs"] as [string, string],
    channel: { number: 871, name: "Marquee", slug: "marquee" },
  };
  const live: ScoreEvent = {
    id: "nfl",
    sport: "nfl",
    label: "Vikings at Patriots",
    state: "in",
    start: "2026-12-11T01:15Z",
    clock: "4th · 5:03",
    away: { name: "Minnesota Vikings", shortName: "Vikings", abbreviation: "MIN", score: "10" },
    home: { name: "New England Patriots", shortName: "Patriots", abbreviation: "NE", score: "9" },
  };
  assert.equal(listingRole(replay, null), "pending");
  assert.equal(listingRole(replay, [live]), "replay");
  assert.equal(listingRole({ kind: "news", title: "2026 FIFA U-17 World Cup", league: "Event", teams: null, phase: "now", channel: { name: "Fox Sports 2" } }, [live]), "replay");
  assert.equal(listingRole(classic, [live]), "classic");
  assert.equal(listingRole({ ...replay, title: "NFL Football - Minnesota Vikings at New England Patriots", league: "NFL", teams: ["Minnesota Vikings", "New England Patriots"] }, [live]), "live");
  const movie = { kind: "movie" as const, title: "Creed", league: null, teams: null, phase: "now" as const, channel: { name: "HBO" } };
  const ordered = orderByCoverage([replay, movie, { ...replay, title: "NFL Football - Minnesota Vikings at New England Patriots", league: "NFL", teams: ["Minnesota Vikings", "New England Patriots"] as [string, string] }], [live]);
  assert.match(ordered[0]?.title || "", /Vikings/);
  assert.equal(ordered.at(-1)?.title, replay.title);
});
