import assert from "node:assert/strict";
import test from "node:test";
import { listVerified, lookupTitle } from "../lib/title/catalog.ts";
import { qualityLabel, watchPhrase } from "../lib/title/format.ts";
import { slugify, titleSlug as slugTitle } from "../lib/title/slug.ts";

test("title slugs keep the year and drop apostrophes", () => {
  assert.equal(slugTitle("CODA", 2021), "coda-2021");
  assert.equal(slugTitle("Don't Look Up", 2021), "dont-look-up-2021");
  assert.equal(slugTitle("TÁR", 2022), "tar-2022");
  assert.equal(slugTitle("Ali & Ava", 2021), "ali-and-ava-2021");
  assert.equal(slugTitle("C'mon C'mon", 2021), "cmon-cmon-2021");
  assert.equal(slugify("Bong Joon-ho"), "bong-joon-ho");
});

test("verified titles use one canonical slug and redirect from the id", () => {
  const titles = listVerified();
  assert.ok(titles.length > 100);
  const slugs = new Set(titles.map((title) => title.slug));
  assert.equal(slugs.size, titles.length);
  const coda = titles.find((title) => title.film?.imdbId === "tt10366460");
  assert.ok(coda);
  assert.equal(coda.slug, "coda-2021");
  assert.equal(coda.path, "/film/coda-2021");
  const bySlug = lookupTitle("coda-2021");
  assert.equal(bySlug?.canonical, true);
  const byId = lookupTitle(coda.filmId);
  assert.equal(byId?.canonical, false);
  assert.equal(byId?.title.path, "/film/coda-2021");
  if (coda.film?.imdbId) {
    const byImdb = lookupTitle(coda.film.imdbId);
    assert.equal(byImdb?.title.filmId, coda.filmId);
    assert.equal(byImdb?.canonical, false);
  }
});

test("duplicate catalog rows collapse and distinct films keep distinct slugs", () => {
  const titles = listVerified();
  const summer = titles.filter((title) => title.slug.startsWith("summer-of-soul"));
  assert.equal(summer.length, 1);
  const dreams = titles.filter((title) => title.film?.imdbId === "tt31710990");
  const sexLove = titles.filter((title) => title.film?.imdbId === "tt30810787");
  assert.equal(dreams.length, 1);
  assert.equal(sexLove.length, 1);
  assert.equal(dreams[0].slug, "dreams-2025");
  assert.equal(sexLove[0].slug, "dreams-sex-love-2024");
  assert.notEqual(dreams[0].filmId, sexLove[0].filmId);
});

test("quality labels and the remote phrase stay literal", () => {
  assert.equal(qualityLabel("1080p"), "1080p");
  assert.equal(qualityLabel("4K"), "4K");
  assert.equal(qualityLabel("CAM"), "CAM");
  assert.equal(qualityLabel("HD"), "HD");
  assert.equal(watchPhrase("CODA", 2021), "CODA 2021");
  assert.equal(slugTitle("CODA", null), "coda");
});
