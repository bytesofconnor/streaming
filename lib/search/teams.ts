import { fold, hasPhrase, levenshtein } from "./text.ts";

export type League = "nba" | "nfl" | "nhl" | "mlb" | "soccer";

export type Team = {
  id: string;
  name: string;
  league: League;
  /** ESPN soccer scoreboards to check, when this is a club. */
  soccerLeague?: string[];
  /** Whole-word phrases that identify the club. */
  keys: string[];
  /** Extra spellings, including known typos, matched loosely. */
  fuzzy?: string[];
  /** Nicknames that count only next to a sport word, so "wild west" stays a movie. */
  short?: string[];
  /** Nicknames that count on their own. "heat" is the Miami Heat in this house. */
  bare?: string[];
};

const SOCCER = ["eng.1", "eng.2"];

export const TEAMS: Team[] = [
  { id: "heat", name: "Miami Heat", league: "nba", keys: ["miami heat", "the heat"], bare: ["heat"] },
  { id: "timberwolves", name: "Minnesota Timberwolves", league: "nba", keys: ["minnesota timberwolves", "timberwolves"], short: ["wolves"] },
  { id: "lakers", name: "Los Angeles Lakers", league: "nba", keys: ["lakers", "los angeles lakers"] },
  { id: "celtics", name: "Boston Celtics", league: "nba", keys: ["celtics", "boston celtics"] },
  { id: "knicks", name: "New York Knicks", league: "nba", keys: ["knicks", "new york knicks"] },
  { id: "bucks", name: "Milwaukee Bucks", league: "nba", keys: ["bucks", "milwaukee bucks"] },
  { id: "warriors", name: "Golden State Warriors", league: "nba", keys: ["warriors", "golden state warriors"] },
  { id: "bulls", name: "Chicago Bulls", league: "nba", keys: ["chicago bulls"], short: ["bulls"] },
  { id: "bears", name: "Chicago Bears", league: "nfl", keys: ["chicago bears"], short: ["bears"] },
  { id: "vikings", name: "Minnesota Vikings", league: "nfl", keys: ["minnesota vikings", "vikings"] },
  { id: "packers", name: "Green Bay Packers", league: "nfl", keys: ["packers", "green bay packers"] },
  { id: "chiefs", name: "Kansas City Chiefs", league: "nfl", keys: ["chiefs", "kansas city chiefs"] },
  { id: "cowboys", name: "Dallas Cowboys", league: "nfl", keys: ["cowboys", "dallas cowboys"] },
  { id: "eagles", name: "Philadelphia Eagles", league: "nfl", keys: ["philadelphia eagles"], short: ["eagles"] },
  { id: "49ers", name: "San Francisco 49ers", league: "nfl", keys: ["49ers", "niners", "san francisco 49ers"] },
  { id: "saints-nfl", name: "New Orleans Saints", league: "nfl", keys: ["new orleans saints"], short: ["saints"] },
  { id: "blackhawks", name: "Chicago Blackhawks", league: "nhl", keys: ["blackhawks", "chicago blackhawks"] },
  { id: "bruins", name: "Boston Bruins", league: "nhl", keys: ["bruins", "boston bruins"] },
  { id: "wild", name: "Minnesota Wild", league: "nhl", keys: ["minnesota wild"], short: ["wild"] },
  { id: "cubs", name: "Chicago Cubs", league: "mlb", keys: ["cubs", "chicago cubs"] },
  { id: "yankees", name: "New York Yankees", league: "mlb", keys: ["yankees", "new york yankees"] },
  {
    id: "southampton",
    name: "Southampton",
    league: "soccer",
    soccerLeague: SOCCER,
    keys: ["southampton", "southampton fc"],
    fuzzy: ["southhampton", "southhamton", "southamtpon"],
    short: ["saints"],
  },
  {
    id: "wolves",
    name: "Wolverhampton Wanderers",
    league: "soccer",
    soccerLeague: SOCCER,
    keys: ["wolverhampton", "wolverhampton wanderers"],
    short: ["wolves"],
  },
  { id: "liverpool", name: "Liverpool", league: "soccer", soccerLeague: ["eng.1"], keys: ["liverpool"] },
  { id: "arsenal", name: "Arsenal", league: "soccer", soccerLeague: ["eng.1"], keys: ["arsenal"] },
  { id: "chelsea", name: "Chelsea", league: "soccer", soccerLeague: ["eng.1"], keys: ["chelsea"] },
  { id: "tottenham", name: "Tottenham Hotspur", league: "soccer", soccerLeague: ["eng.1"], keys: ["tottenham", "tottenham hotspur"], short: ["spurs"] },
  { id: "man-city", name: "Manchester City", league: "soccer", soccerLeague: ["eng.1"], keys: ["manchester city", "man city"] },
  { id: "man-united", name: "Manchester United", league: "soccer", soccerLeague: ["eng.1"], keys: ["manchester united", "man united"] },
];

const SOCCER_CUE = /\b(match|football|soccer|fc|premier|championship)\b/;
const SPORT_CUE = /\b(game|match|tonight|play|vs|score|hockey|nba|nfl|nhl|mlb|football|soccer)\b/;

function fuzzyHit(text: string, alias: string): boolean {
  if (hasPhrase(text, alias)) return true;
  if (alias.length < 8 || text.length < 6) return false;
  const limit = alias.length >= 10 ? 2 : 1;
  return levenshtein(text, alias) <= limit;
}

export function soccerCue(text: string): boolean {
  return SOCCER_CUE.test(text);
}

/** The club or franchise this wording points at, if it points at one. */
export function matchTeam(text: string): Team | null {
  const folded = fold(text);
  const hits = TEAMS.filter((team) => {
    if (team.keys.some((key) => hasPhrase(folded, key))) return true;
    if ((team.fuzzy || []).some((alias) => fuzzyHit(folded, alias))) return true;
    if (team.keys.some((key) => key.length >= 8 && fuzzyHit(folded, key))) return true;
    const cue = SPORT_CUE.test(folded);
    if (cue && (team.short || []).some((word) => hasPhrase(folded, word))) return true;
    if ((team.bare || []).some((word) => hasPhrase(folded, word))) return true;
    return false;
  });
  if (hits.length === 0) return null;
  const soccer = soccerCue(folded);
  if (soccer) {
    const club = hits.find((team) => team.league === "soccer");
    if (club) return club;
  }
  if (/\bwolves\b/.test(folded) && !soccer) {
    return hits.find((team) => team.id === "timberwolves") || hits[0];
  }
  if (/\bsaints\b/.test(folded) && !soccer) {
    return hits.find((team) => team.id === "saints-nfl") || hits[0];
  }
  if (/\bwild\b/.test(folded) && !/\bminnesota wild\b/.test(folded)) {
    if (/\b(west|wilder)\b/.test(folded)) return null;
    if (!SPORT_CUE.test(folded)) return null;
  }
  return hits.sort((a, b) => {
    const aLen = Math.max(...a.keys.map((key) => key.length));
    const bLen = Math.max(...b.keys.map((key) => key.length));
    return bLen - aLen;
  })[0];
}
