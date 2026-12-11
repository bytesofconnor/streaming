import assert from "node:assert/strict";
import test from "node:test";
import {
  addChicagoDays,
  chicagoDateKey,
  compareKickoff,
  groupByDay,
  guideAhead,
  howToWatch,
  isStableCarrier,
  kickoffLabel,
  leagueFilterCopy,
  matchCarrierFeed,
  matchChannel,
  parseKickoff,
  parseLeagueFilter,
  selectHomeSoccer,
  teamInTitle,
  type ChannelListing,
  type ScheduledMatch,
} from "../lib/soccer-match.ts";

const NOW = new Date("2026-12-11T00:50:00Z");

function match(partial: Partial<ScheduledMatch> & Pick<ScheduledMatch, "id" | "start">): ScheduledMatch {
  return {
    state: "pre",
    pinned: false,
    leagueId: "eng.1",
    league: "Premier League",
    channel: null,
    ...partial,
  };
}

const usa: ChannelListing = {
  number: 174,
  name: "USA Network East",
  slug: "usa-network-east",
  title: "Premier League Soccer - Liverpool vs. Leeds United",
  start: "2026-12-12T15:00:00Z",
};

test("Chicago dates follow the calendar, not a 24-hour shift", () => {
  assert.equal(chicagoDateKey(new Date("2026-12-12T15:00:00Z")), "2026-12-12");
  assert.equal(chicagoDateKey(new Date("2026-12-11T05:30:00Z")), "2026-12-10");
  assert.equal(addChicagoDays("2026-03-07", 1), "2026-03-08");
  assert.equal(addChicagoDays("2026-11-01", 1), "2026-11-02");
  assert.equal(addChicagoDays("2026-12-10", 2), "2026-12-12");
});

test("ESPN kickoff strings without a zone are rejected", () => {
  assert.equal(parseKickoff("2026-12-12T15:00"), null);
  assert.equal(parseKickoff(""), null);
  assert.equal(parseKickoff(1710000000000), null);
  assert.equal(parseKickoff("2026-12-12T15:00:00Z"), "2026-12-12T15:00:00.000Z");
  assert.match(kickoffLabel("2026-12-12T15:00:00Z"), /Sat/);
  assert.match(kickoffLabel("2026-12-12T15:00:00Z"), /Dec 12/);
  assert.match(kickoffLabel("2026-12-12T15:00:00Z"), /9:00/);
});

test("home soccer is today's verified matches in Chicago", () => {
  const today = match({
    id: "today",
    start: "2026-12-10T23:00:00Z",
    leagueId: "uefa.europa",
    league: "Europa League",
    channel: { number: 938, name: "TNT (BT) Sports 3", slug: "tnt-bt-sports-3" },
  });
  const saturday = match({
    id: "saturday",
    start: "2026-12-12T15:00:00Z",
    pinned: true,
    leagueId: "eng.2",
    league: "Championship",
    channel: { number: 174, name: "USA Network East", slug: "usa-network-east" },
  });
  const unverified = match({ id: "open", start: "2026-12-10T21:00:00Z" });
  const finished = match({
    id: "done",
    start: "2026-12-10T17:45:00Z",
    state: "post",
    channel: { number: 938, name: "TNT (BT) Sports 3", slug: "tnt-bt-sports-3" },
  });
  const tonight = selectHomeSoccer([saturday, unverified, finished, today], NOW);
  assert.equal(tonight.kind, "tonight");
  if (tonight.kind === "tonight") {
    assert.deepEqual(tonight.games.map((game) => game.id), ["today"]);
    assert.equal(tonight.date, "2026-12-10");
  }
});

test("an empty Chicago night names the next verified match", () => {
  const saturday = match({
    id: "leeds",
    start: "2026-12-12T15:00:00Z",
    channel: { number: 174, name: "USA Network East", slug: "usa-network-east" },
  });
  const later = match({
    id: "later",
    start: "2026-12-12T17:30:00Z",
    channel: { number: 401, name: "NBC 5 Chicago WMAQ", slug: "nbc-5-chicago-wmaq" },
  });
  const home = selectHomeSoccer([later, saturday, match({ id: "none", start: "2026-12-11T20:00:00Z" })], NOW);
  assert.equal(home.kind, "none");
  if (home.kind === "none") assert.equal(home.next?.id, "leeds");
});

test("days follow kickoff, with Southampton pinned only on a tie", () => {
  const friday = match({
    id: "wrexham",
    start: "2026-12-11T20:00:00Z",
    leagueId: "eng.2",
    league: "Championship",
    channel: { number: 1405, name: "Sky Sports Football", slug: "sky-sports-football" },
  });
  const saturday = match({
    id: "saints",
    start: "2026-12-12T15:00:00Z",
    pinned: true,
    leagueId: "eng.2",
    league: "Championship",
    channel: { number: 1405, name: "Sky Sports Football", slug: "sky-sports-football" },
  });
  const sameTime = match({
    id: "other",
    start: "2026-12-12T15:00:00Z",
    channel: { number: 174, name: "USA Network East", slug: "usa-network-east" },
  });
  const groups = groupByDay([saturday, sameTime, friday, match({ id: "hidden", start: "2026-12-11T18:00:00Z" })]);
  assert.deepEqual(groups.map((group) => group.key), ["2026-12-11", "2026-12-12"]);
  assert.equal(groups[0].games[0].id, "wrexham");
  assert.deepEqual(groups[1].games.map((game) => game.id), ["saints", "other"]);
  assert.ok(compareKickoff(saturday, friday) > 0);
});

test("Leeds v Liverpool on USA Network is channel 174, and a broadcaster name alone is not", () => {
  const telemundo: ChannelListing = {
    number: 1291,
    name: "Telemundo East",
    slug: "telemundo-east",
    title: "Fútbol Premier League - Liverpool vs. Leeds United",
    start: "2026-12-12T14:55:00Z",
  };
  const duplicate: ChannelListing = {
    ...usa,
    name: "USA Network East-2",
    slug: "usa-network-east-2",
  };
  const pick = matchChannel(
    { home: "Liverpool", away: "Leeds United", kickoff: "2026-12-12T15:00:00Z", broadcasters: ["USA Net", "Tele"] },
    [telemundo, duplicate, usa],
  );
  assert.equal(pick?.number, 174);
  assert.equal(pick?.name, "USA Network East");
  assert.equal(
    matchChannel(
      { home: "Liverpool", away: "Leeds United", kickoff: "2026-12-12T15:00:00Z", broadcasters: ["USA Net"] },
      [],
    ),
    null,
  );
});

test("Peacock does not invent a Heat Live channel", () => {
  const sky: ChannelListing = {
    number: 1405,
    name: "Sky Sports Football",
    slug: "sky-sports-football",
    title: "EFL 26/27: Southampton v Burnley",
    start: "2026-12-12T15:00:00Z",
  };
  assert.equal(
    matchChannel(
      { home: "Fulham", away: "Brentford", kickoff: "2026-12-12T15:00:00Z", broadcasters: ["Peacock"] },
      [sky, usa],
    ),
    null,
  );
});

test("old replays and late same-season reruns are not the live channel", () => {
  const listings: ChannelListing[] = [
    {
      number: 1405,
      name: "Sky Sports Football",
      slug: "sky-sports-football",
      title: "EFL P/O 06-07: Derby v Southampton",
      start: "2026-12-12T15:00:00Z",
    },
    {
      number: 1405,
      name: "Sky Sports Football",
      slug: "sky-sports-football",
      title: "EFL 26/27: Cardiff v Southampton",
      start: "2026-12-12T23:15:00Z",
    },
    {
      number: 2201,
      name: "SuperSport Action",
      slug: "supersport-action",
      title: "PL 26/27: Ipswich @ Newcastle",
      start: "2026-12-12T16:55:00Z",
    },
  ];
  assert.equal(
    matchChannel(
      { home: "Cardiff City", away: "Southampton", kickoff: "2026-12-12T15:00:00Z", broadcasters: [] },
      listings,
    ),
    null,
  );
  assert.equal(
    matchChannel(
      { home: "Ipswich Town", away: "Newcastle United", kickoff: "2026-12-12T15:00:00Z", broadcasters: ["Peacock"] },
      listings,
    ),
    null,
  );
});

test("short guide names match the clubs, and Manchester City is not Manchester United", () => {
  assert.equal(teamInTitle("Manchester City", "Live SNF: Man City v Chelsea"), true);
  assert.equal(teamInTitle("Manchester United", "Live SNF: Man City v Chelsea"), false);
  assert.equal(teamInTitle("West Bromwich Albion", "Live EFL: Stoke City v West Brom"), true);
  assert.equal(teamInTitle("Nottingham Forest", "Live PL:Sunderland v Nott'm Forest"), true);
  assert.equal(teamInTitle("Hamburg SV", "Bundesliga Soccer - Hamburger SV vs. FC Schalke 04"), true);
  assert.equal(teamInTitle("Schalke 04", "Bundesliga Soccer - Hamburger SV vs. FC Schalke 04"), true);
  assert.equal(teamInTitle("Ipswich Town", "PL 26/27: Ipswich @ Newcastle"), true);
  const sky: ChannelListing = {
    number: 1407,
    name: "Sky Sports Main Events",
    slug: "sky-sports-main-events",
    title: "Live SNF: Man City v Chelsea",
    start: "2026-12-12T17:00:00Z",
  };
  const nbc: ChannelListing = {
    number: 401,
    name: "NBC 5 Chicago WMAQ",
    slug: "nbc-5-chicago-wmaq",
    title: "Premier League Soccer - Manchester City vs. Chelsea",
    start: "2026-12-12T17:30:00Z",
  };
  const pick = matchChannel(
    { home: "Manchester City", away: "Chelsea", kickoff: "2026-12-12T17:30:00Z", broadcasters: ["NBC", "Tele"] },
    [sky, nbc],
  );
  assert.equal(pick?.number, 401);
  assert.equal(pick?.name, "NBC 5 Chicago WMAQ");
  const stoke = matchChannel(
    { home: "Stoke City", away: "West Bromwich Albion", kickoff: "2026-12-12T12:30:00Z", broadcasters: ["Paramount+"] },
    [{
      number: 1405,
      name: "Sky Sports Football",
      slug: "sky-sports-football",
      title: "Live EFL: Stoke City v West Brom",
      start: "2026-12-12T11:30:00Z",
    }],
  );
  assert.equal(stoke?.number, 1405);
  assert.equal(stoke?.name, "Sky Sports Football");
});

test("a women's listing does not fill a men's fixture", () => {
  assert.equal(
    matchChannel(
      { home: "Brighton & Hove Albion", away: "Manchester United", kickoff: "2026-12-13T12:00:00Z", broadcasters: ["CBSSN"] },
      [{
        number: 808,
        name: "CBS Sports Network",
        slug: "cbs-sports-network",
        title: "FA Women's Super League - Manchester United vs. Brighton & Hove Albion",
        start: "2026-12-13T12:00:00Z",
      }],
    ),
    null,
  );
});

test("a Paramount+ tag is listed without inventing a channel number", () => {
  const lines = howToWatch(["Paramount+"], null, false);
  assert.deepEqual(lines, ["Paramount+ (US broadcaster) · no Heat Live channel confirmed yet"]);
  assert.equal(isStableCarrier("Paramount+ with Showtime (East)"), false);
  assert.equal(isStableCarrier("Paramount Network East"), false);
  assert.equal(isStableCarrier("Paramount+ 01"), true);
  const showtime = matchCarrierFeed(
    { home: "Cardiff City", away: "Southampton", kickoff: "2026-12-12T15:00:00Z", broadcasters: ["Paramount+"] },
    [{
      number: 2748,
      name: "Paramount+ with Showtime (East)",
      slug: "paramount-plus-with-showtime-east",
      title: "Yellowjackets",
      start: "2026-12-12T15:00:00Z",
    }, {
      number: 808,
      name: "CBS Sports Network",
      slug: "cbs-sports-network",
      title: "College Football - Navy vs. Army",
      start: "2026-12-12T15:00:00Z",
    }],
  );
  assert.equal(showtime, null);
  const feed = matchCarrierFeed(
    { home: "Cardiff City", away: "Southampton", kickoff: "2026-12-12T15:00:00Z", broadcasters: ["Paramount+"] },
    [{
      number: 880,
      name: "Paramount+ 01",
      slug: "paramount-plus-01",
      title: "EFL Championship",
      start: "2026-12-12T14:55:00Z",
    }],
  );
  assert.equal(feed?.number, 880);
  assert.equal(feed?.name, "Paramount+ 01");
  assert.match(feed?.evidence || "", /EFL Championship/);
  assert.match(feed?.evidence || "", /5 minutes from kickoff/);
  const confirmed = howToWatch(["Paramount+"], { number: 880, name: "Paramount+ 01" }, false);
  assert.deepEqual(confirmed, ["Paramount+ (US broadcaster) · Heat Live 880 Paramount+ 01"]);
});

test("Southampton is listed and pinned when no guide and no broadcaster exist", () => {
  const saints = match({
    id: "saints",
    start: "2026-12-12T15:00:00Z",
    pinned: true,
    leagueId: "eng.2",
    league: "Championship",
    watch: howToWatch([], null, true),
  });
  assert.deepEqual(saints.watch, ["No US broadcaster listed yet"]);
  const groups = groupByDay([
    saints,
    match({ id: "hidden", start: "2026-12-12T12:30:00Z", leagueId: "eng.2", league: "Championship" }),
  ]);
  assert.deepEqual(groups[0].games.map((game) => game.id), ["saints"]);
  const home = selectHomeSoccer([saints], new Date("2026-12-12T15:30:00Z"));
  assert.equal(home.kind, "tonight");
  if (home.kind === "tonight") assert.deepEqual(home.games.map((game) => game.id), ["saints"]);
  assert.equal(guideAhead(new Date("2026-12-11T01:00:00Z"), "2026-12-12T15:00:00Z"), 2190);
});

test("a league with fixtures and no verified channel says so", () => {
  assert.equal(parseLeagueFilter(undefined), "all");
  assert.equal(parseLeagueFilter("live"), "live");
  assert.equal(parseLeagueFilter("eng.2"), "eng.2");
  assert.equal(parseLeagueFilter("nope"), "unknown");
  const copy = leagueFilterCopy({
    filter: "eng.2",
    leagueName: "Championship",
    upcoming: 11,
    verified: 0,
    listed: 0,
    live: 0,
    verifiedLive: 0,
    broadcasters: ["Paramount+"],
  });
  assert.match(copy || "", /Championship has 11 upcoming matches/);
  assert.match(copy || "", /None are on a Heat Live channel yet/);
  assert.match(copy || "", /Paramount\+/);
  assert.equal(
    leagueFilterCopy({ filter: "live", upcoming: 0, verified: 0, listed: 0, live: 0, verifiedLive: 0, broadcasters: [] }),
    "Nothing is live right now.",
  );
  assert.equal(
    leagueFilterCopy({ filter: "eng.2", leagueName: "Championship", upcoming: 11, verified: 0, listed: 6, live: 0, verifiedLive: 0, broadcasters: ["Paramount+"] }),
    null,
  );
});
