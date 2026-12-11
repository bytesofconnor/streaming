import assert from "node:assert/strict";
import test from "node:test";
import { crestFor, formatClock, matchEvent, parseBoard, parseCrests, scoreAnnouncement, type ScoreEvent } from "../lib/scores-model.ts";
import { namesMatch, sportRank } from "../lib/team-match.ts";

test("nicknames match ESPN team names, including Chivas", () => {
  assert.equal(namesMatch("Vikings", "Minnesota Vikings"), true);
  assert.equal(namesMatch("Patriots", "New England Patriots"), true);
  assert.equal(namesMatch("Chivas de Guadalajara", "Guadalajara"), true);
  assert.equal(namesMatch("Cruz Azul", "Cruz Azul"), true);
  assert.equal(namesMatch("Real Madrid", "Atletico Madrid"), false);
  assert.equal(namesMatch("Manchester City", "Manchester United"), false);
});

test("sport order is soccer, NHL, NBA, NFL, F1, UFC, then the rest", () => {
  assert.ok(sportRank("Soccer", "Liga MX") < sportRank("NHL", "NHL Hockey"));
  assert.ok(sportRank("NHL", "NHL Hockey") < sportRank("NBA", "NBA Basketball"));
  assert.ok(sportRank("NBA", "NBA Basketball") < sportRank("NFL", "NFL Football"));
  assert.ok(sportRank("NFL", "NFL Football") < sportRank(null, "Formula 1 Grand Prix"));
  assert.ok(sportRank(null, "Formula 1") < sportRank(null, "UFC 335"));
  assert.ok(sportRank(null, "UFC 335") < sportRank("College Football", "Wake Forest vs Miami"));
});

test("clocks follow each sport and upcoming games do not invent a 0", () => {
  assert.equal(formatClock("nhl", "in", 2, "12:41", "12:41 - 2nd"), "2nd · 12:41");
  assert.equal(formatClock("soccer", "in", 2, "67'", "67'"), "67'");
  assert.equal(formatClock("nba", "in", 3, "4:10", "4:10 - 3rd"), "Q3 4:10");
  assert.equal(formatClock("nfl", "in", 3, "3:03", "3:03 - 3rd"), "3rd · 3:03");
  assert.equal(formatClock("nhl", "in", 2, "0:00", "End of 2nd"), "End of 2nd");
  assert.equal(formatClock("ncaawv", "in", 3, "0:00", "3rd Set"), "3rd Set");
  assert.equal(formatClock("f1", "in", 34, "", "Lap 34 of 57"), "Lap 34/57");
  assert.equal(formatClock("nfl", "post", 4, "0:00", "Final"), "Final");
  const pre = parseBoard("nfl", {
    events: [{
      id: "1",
      date: "2026-12-13T18:00Z",
      name: "Chiefs at Bengals",
      competitions: [{
        status: { period: 0, displayClock: "0:00", type: { state: "pre", shortDetail: "Sun 1:00" } },
        competitors: [
          { homeAway: "away", score: "0", team: { displayName: "Kansas City Chiefs", shortDisplayName: "Chiefs", abbreviation: "KC" } },
          { homeAway: "home", score: 0, team: { displayName: "Cincinnati Bengals", shortDisplayName: "Bengals", abbreviation: "CIN" } },
        ],
      }],
    }],
  });
  assert.equal(pre[0]?.away?.score, undefined);
  assert.equal(pre[0]?.home?.score, undefined);
  const live = parseBoard("soccer", {
    events: [{
      id: "liga",
      date: "2026-12-11T02:00Z",
      name: "Guadalajara at Cruz Azul",
      competitions: [{
        status: { period: 2, displayClock: "51'", type: { state: "in", shortDetail: "51'" } },
        competitors: [
          { homeAway: "away", score: "1", team: { displayName: "Guadalajara", shortDisplayName: "Guadalajara", abbreviation: "GDL", logo: "https://a.espncdn.com/i/teamlogos/soccer/500/gdl.png" } },
          { homeAway: "home", score: 0, team: { displayName: "Cruz Azul", shortDisplayName: "Cruz Azul", abbreviation: "CAZ", logo: "http://a.espncdn.com/i/teamlogos/soccer/500/caz.png" } },
        ],
      }],
    }],
  });
  assert.equal(live[0]?.away?.score, "1");
  assert.equal(live[0]?.home?.score, "0");
  assert.equal(live[0]?.clock, "51'");
  assert.equal(live[0]?.home?.logo, "https://a.espncdn.com/i/teamlogos/soccer/500/caz.png");
  const matched = matchEvent(live, { teams: ["Chivas de Guadalajara", "Cruz Azul"], title: "Fútbol Mexicano - Cruz Azul vs. Chivas de Guadalajara", league: "Liga MX" });
  assert.equal(matched?.id, "liga");
});

test("a score refresh announces once", () => {
  const before: ScoreEvent[] = [{
    id: "nfl",
    sport: "nfl",
    label: "Vikings at Patriots",
    state: "in",
    start: "2026-12-11T01:15Z",
    clock: "3rd · 8:00",
    away: { name: "Minnesota Vikings", shortName: "Vikings", abbreviation: "MIN", score: "7" },
    home: { name: "New England Patriots", shortName: "Patriots", abbreviation: "NE", score: "3" },
  }];
  const after: ScoreEvent[] = [{
    ...before[0],
    clock: "3rd · 7:12",
    away: { ...before[0].away!, score: "10" },
  }, {
    id: "nba",
    sport: "nba",
    label: "Nuggets at Warriors",
    state: "in",
    start: "2026-12-11T03:00Z",
    clock: "Q1 4:10",
    away: { name: "Denver Nuggets", shortName: "Nuggets", abbreviation: "DEN", score: "12" },
    home: { name: "Golden State Warriors", shortName: "Warriors", abbreviation: "GS", score: "10" },
  }];
  const line = scoreAnnouncement(before, after);
  assert.match(line, /Minnesota Vikings 10/);
  assert.equal(line.includes("more score"), false);
  assert.equal(scoreAnnouncement([], after), "");
  assert.equal(scoreAnnouncement(after, after), "");
});

test("national teams use the ESPN crest", () => {
  const crests = parseCrests({
    sports: [{
      leagues: [{
        teams: [
          { team: { displayName: "Brazil", shortDisplayName: "Brazil", abbreviation: "BRA", logos: [{ href: "https://a.espncdn.com/i/teamlogos/countries/500/bra.png", rel: ["full", "default"] }] } },
          { team: { displayName: "Morocco", shortDisplayName: "Morocco", abbreviation: "MAR", logos: [{ href: "http://a.espncdn.com/i/teamlogos/countries/500/mar.png" }] } },
        ],
      }],
    }],
  });
  assert.equal(crestFor("Brazil", crests), "https://a.espncdn.com/i/teamlogos/countries/500/bra.png");
  assert.equal(crestFor("Morocco", crests), "https://a.espncdn.com/i/teamlogos/countries/500/mar.png");
  assert.equal(crestFor("Cruz Azul", crests), undefined);
});
