import assert from "node:assert/strict";
import test from "node:test";
import { trailerSearchUrl } from "../lib/trailers.ts";
import { rankTmdbTrailers, rankTrailerCandidates, usableOembedTitle } from "../lib/trailers/select.ts";

const original = ["Q9176"];

test("a trailer qualifier outranks an English video that is not marked as one", () => {
  const ranked = rankTrailerCandidates(
    [
      { youtubeId: "aaaaaaaaaaa", trailer: false, languageQids: ["Q1860"], rank: "preferred", order: 0 },
      { youtubeId: "bbbbbbbbbbb", trailer: true, languageQids: ["Q9176"], rank: "normal", order: 1 },
    ],
    original,
  );
  assert.equal(ranked[0]?.youtubeId, "bbbbbbbbbbb");
});

test("original language and English both outrank a third language", () => {
  const ranked = rankTrailerCandidates(
    [
      { youtubeId: "ccccccccccc", trailer: false, languageQids: ["Q150"], rank: "normal", order: 0 },
      { youtubeId: "ddddddddddd", trailer: false, languageQids: ["Q1860"], rank: "normal", order: 1 },
      { youtubeId: "eeeeeeeeeee", trailer: false, languageQids: ["Q9176"], rank: "normal", order: 2 },
    ],
    original,
  );
  assert.deepEqual(
    ranked.map((row) => row.youtubeId),
    ["ddddddddddd", "eeeeeeeeeee", "ccccccccccc"],
  );
});

test("the same video keeps the statement that ranks higher", () => {
  const ranked = rankTrailerCandidates(
    [
      { youtubeId: "fffffffffff", trailer: false, languageQids: ["Q1860"], rank: "normal", order: 0 },
      { youtubeId: "fffffffffff", trailer: true, languageQids: ["Q1860"], rank: "normal", order: 1 },
    ],
    original,
  );
  assert.equal(ranked.length, 1);
  assert.equal(ranked[0]?.trailer, true);
});

test("malformed ids are dropped", () => {
  const ranked = rankTrailerCandidates(
    [{ youtubeId: "not-an-id", trailer: true, languageQids: ["Q1860"], rank: "preferred", order: 0 }],
    original,
  );
  assert.equal(ranked.length, 0);
});

test("TMDB keeps official YouTube trailers and prefers the original language or English", () => {
  const ranked = rankTmdbTrailers(
    [
      { key: "aaaaaaaaaaa", site: "YouTube", type: "Trailer", official: false, iso_639_1: "en" },
      { key: "bbbbbbbbbbb", site: "YouTube", type: "Clip", official: true, iso_639_1: "en" },
      { key: "ccccccccccc", site: "Vimeo", type: "Trailer", official: true, iso_639_1: "en" },
      { key: "ddddddddddd", site: "YouTube", type: "Trailer", official: true, iso_639_1: "fr" },
      { key: "eeeeeeeeeee", site: "YouTube", type: "Trailer", official: true, iso_639_1: "ko" },
      { key: "short", site: "YouTube", type: "Trailer", official: true, iso_639_1: "en" },
    ],
    ["ko"],
  );
  assert.deepEqual(ranked, ["eeeeeeeeeee", "ddddddddddd"]);
});

test("oEmbed titles that admit a full movie or a song are rejected", () => {
  assert.equal(usableOembedTitle("The Hand of God | Official Trailer | Netflix"), true);
  assert.equal(usableOembedTitle("Dune: Part Two"), true);
  assert.equal(usableOembedTitle("Julius Caesar | Epic Action Movie | Full Movie (Multi Subs)"), false);
  assert.equal(usableOembedTitle("Летят журавли (FullHD, драма, реж. Михаил Калатозов, 1957 г.)"), false);
  assert.equal(usableOembedTitle("Kukushka - Polina Gagarina - OST Battle for Sevastopol"), false);
  assert.equal(usableOembedTitle("Full Movie Trailer"), true);
});

test("the missing-trailer link is a YouTube search", () => {
  assert.equal(
    trailerSearchUrl("The Boys", 2019),
    "https://www.youtube.com/results?search_query=The%20Boys%202019%20trailer",
  );
});
