/**
 * Build data/trailers.json from Wikidata P1651, checked with YouTube oEmbed.
 * TMDB official YouTube trailers are added only when TMDB_API_KEY is set.
 * Video ids are never guessed.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { listVerified } from "../lib/title/catalog.ts";
import { rankTmdbTrailers, rankTrailerCandidates, usableOembedTitle, type TmdbVideo, type TrailerCandidate } from "../lib/trailers/select.ts";

const UA = "StreamCity/1.0 (trailer metadata; personal watch guide)";
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const TRAILER_WORD = /trailer/i;

type Work = {
  slug: string;
  kind: "film" | "show";
  qids: string[];
  imdbIds: string[];
  originalLanguageQids: string[];
  originalLanguageCodes: string[];
};

type Snak = { snaktype?: string; datavalue?: { value?: unknown } };
type Claim = { rank?: string; mainsnak?: Snak; qualifiers?: Record<string, Snak[]> };
type Entity = { missing?: string; labels?: { en?: { value?: string } }; claims?: Record<string, Claim[]> };

type RawCandidate = {
  youtubeId: string;
  languageQids: string[];
  roleQids: string[];
  names: string[];
  rank: "preferred" | "normal";
  order: number;
};

type Stored = {
  youtubeId: string;
  source: "wikidata:P1651" | "tmdb:videos";
  checkedAt: string;
  oembedTitle: string;
};

function addUnique(list: string[], value: string | null | undefined) {
  if (!value || list.includes(value)) return;
  list.push(value);
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function getJson(url: string, tries = 6): Promise<unknown> {
  let last = "request failed";
  for (let attempt = 0; attempt < tries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": UA, Accept: "application/json" },
        signal: AbortSignal.timeout(45000),
      });
      if (res.status === 429 || res.status >= 500) {
        last = `${res.status}`;
        await sleep(2000 * 2 ** attempt);
        continue;
      }
      if (!res.ok) throw new Error(`${res.status} ${url.split("?")[0]}`);
      return await res.json();
    } catch (error) {
      last = error instanceof Error ? error.message : "request failed";
      if (last === "429" || /^\d+$/.test(last)) {
        await sleep(2000 * 2 ** attempt);
        continue;
      }
      await sleep(2000 * 2 ** attempt);
    }
  }
  throw new Error(last);
}

function entityId(value: unknown): string | null {
  if (!value || typeof value !== "object") return null;
  const id = (value as { id?: unknown }).id;
  return typeof id === "string" && /^Q\d+$/.test(id) ? id : null;
}

function textValue(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (value && typeof value === "object" && typeof (value as { text?: unknown }).text === "string") {
    const text = (value as { text: string }).text.trim();
    return text || null;
  }
  return null;
}

function youtubeIdOf(value: unknown): string | null {
  const text = textValue(value);
  if (!text) return null;
  if (YOUTUBE_ID.test(text)) return text;
  try {
    const url = new URL(text);
    const host = url.hostname.replace(/^www\./, "");
    if (host === "youtu.be") {
      const id = url.pathname.split("/").filter(Boolean)[0] || "";
      return YOUTUBE_ID.test(id) ? id : null;
    }
    if (host === "youtube.com" || host === "youtube-nocookie.com") {
      const fromQuery = url.searchParams.get("v") || "";
      if (YOUTUBE_ID.test(fromQuery)) return fromQuery;
      const parts = url.pathname.split("/").filter(Boolean);
      const id = parts[0] === "embed" || parts[0] === "shorts" || parts[0] === "live" ? parts[1] || "" : "";
      return YOUTUBE_ID.test(id) ? id : null;
    }
  } catch {
    return null;
  }
  return null;
}

function readWorks(): Work[] {
  const works = new Map<string, Work>();
  const slugById = new Map<string, string>();
  for (const title of listVerified()) {
    const work: Work = {
      slug: title.slug,
      kind: title.kind,
      qids: [],
      imdbIds: [],
      originalLanguageQids: [],
      originalLanguageCodes: [],
    };
    addUnique(work.qids, title.film?.wikidataId);
    if (title.filmId.startsWith("Q")) addUnique(work.qids, title.filmId);
    addUnique(work.imdbIds, title.film?.imdbId);
    slugById.set(title.filmId, title.slug);
    if (title.film?.wikidataId) slugById.set(title.film.wikidataId, title.slug);
    for (const alias of title.aliasIds) {
      slugById.set(alias, title.slug);
      if (alias.startsWith("Q")) addUnique(work.qids, alias);
    }
    works.set(title.slug, work);
  }

  const metadata = JSON.parse(readFileSync("data/catalog/metadata.json", "utf8")) as {
    titles: {
      id: string;
      wikidataId: string | null;
      imdbId: string | null;
      type?: string;
      languages?: { qid?: string | null; code?: string | null }[];
      vsee?: { slug?: string; type?: string };
    }[];
  };
  for (const row of metadata.titles) {
    const slug = slugById.get(row.id) || (row.wikidataId ? slugById.get(row.wikidataId) : undefined) || row.vsee?.slug;
    if (!slug) continue;
    let work = works.get(slug);
    if (!work) {
      const kind = row.type === "show" || row.vsee?.type === "show" ? "show" : "film";
      work = { slug, kind, qids: [], imdbIds: [], originalLanguageQids: [], originalLanguageCodes: [] };
      works.set(slug, work);
    }
    addUnique(work.qids, row.wikidataId);
    if (row.id.startsWith("Q")) addUnique(work.qids, row.id);
    addUnique(work.imdbIds, row.imdbId);
    for (const lang of row.languages || []) {
      addUnique(work.originalLanguageQids, lang.qid);
      addUnique(work.originalLanguageCodes, lang.code);
    }
  }
  return [...works.values()].sort((a, b) => a.slug.localeCompare(b.slug));
}

async function qidForImdb(imdbId: string): Promise<string | null> {
  const url = `https://www.wikidata.org/w/api.php?${new URLSearchParams({
    action: "query",
    format: "json",
    list: "search",
    srlimit: "5",
    srsearch: `haswbstatement:P345=${imdbId}`,
  })}`;
  const data = (await getJson(url)) as { query?: { search?: { title?: string }[] } };
  const hits = (data.query?.search || []).map((hit) => hit.title || "").filter((title) => /^Q\d+$/.test(title));
  return hits.length === 1 ? hits[0] : null;
}

async function fetchEntities(qids: string[]): Promise<Map<string, Entity>> {
  const found = new Map<string, Entity>();
  const unique = [...new Set(qids.filter((qid) => /^Q\d+$/.test(qid)))];
  mkdirSync("/tmp/stream-city-trailers", { recursive: true });
  for (let index = 0; index < unique.length; index += 40) {
    const batch = unique.slice(index, index + 40);
    const cacheFile = `/tmp/stream-city-trailers/${createHash("sha256").update(batch.join("|")).digest("hex")}.json`;
    let data: { entities?: Record<string, Entity> };
    if (existsSync(cacheFile)) {
      data = JSON.parse(readFileSync(cacheFile, "utf8")) as { entities?: Record<string, Entity> };
    } else {
      const url = `https://www.wikidata.org/w/api.php?${new URLSearchParams({
        action: "wbgetentities",
        ids: batch.join("|"),
        props: "claims|labels",
        languages: "en",
        format: "json",
        maxlag: "5",
      })}`;
      data = (await getJson(url)) as { entities?: Record<string, Entity> };
      writeFileSync(cacheFile, JSON.stringify(data));
      await sleep(1000);
    }
    for (const [qid, entity] of Object.entries(data.entities || {})) {
      if (!entity.missing) found.set(qid, entity);
    }
    console.log(`  entities ${Math.min(index + 40, unique.length)}/${unique.length}`);
  }
  return found;
}

function languageQids(entity: Entity | undefined, pid: string): string[] {
  const ids: string[] = [];
  for (const claim of entity?.claims?.[pid] || []) {
    if (claim.rank === "deprecated") continue;
    addUnique(ids, entityId(claim.mainsnak?.datavalue?.value));
  }
  return ids;
}

function rawCandidates(entity: Entity | undefined, start: number): RawCandidate[] {
  const rows: RawCandidate[] = [];
  let order = start;
  for (const claim of entity?.claims?.P1651 || []) {
    if (claim.rank === "deprecated" || claim.mainsnak?.snaktype === "novalue" || claim.mainsnak?.snaktype === "somevalue") continue;
    const youtubeId = youtubeIdOf(claim.mainsnak?.datavalue?.value);
    if (!youtubeId) continue;
    const quals = claim.qualifiers || {};
    const names: string[] = [];
    for (const pid of ["P1810", "P1476"]) {
      for (const snak of quals[pid] || []) {
        const text = textValue(snak.datavalue?.value);
        if (text) names.push(text);
      }
    }
    rows.push({
      youtubeId,
      languageQids: (quals.P407 || []).map((snak) => entityId(snak.datavalue?.value)).filter((qid): qid is string => Boolean(qid)),
      roleQids: (quals.P3831 || []).map((snak) => entityId(snak.datavalue?.value)).filter((qid): qid is string => Boolean(qid)),
      names,
      rank: claim.rank === "preferred" ? "preferred" : "normal",
      order: order++,
    });
  }
  return rows;
}

const oembedCache = new Map<string, Promise<{ title: string; checkedAt: string } | null>>();

function verifiedOembed(youtubeId: string): Promise<{ title: string; checkedAt: string } | null> {
  const cached = oembedCache.get(youtubeId);
  if (cached) return cached;
  const pending = checkOembed(youtubeId);
  oembedCache.set(youtubeId, pending);
  return pending;
}

async function checkOembed(youtubeId: string): Promise<{ title: string; checkedAt: string } | null> {
  const endpoint = `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${youtubeId}`)}&format=json`;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(endpoint, {
        headers: { "User-Agent": UA, Accept: "application/json" },
        signal: AbortSignal.timeout(20000),
      });
      if (res.status === 401 || res.status === 403 || res.status === 404) return null;
      if (res.status === 429 || res.status >= 500) {
        await sleep(500 * 2 ** attempt);
        continue;
      }
      if (!res.ok) return null;
      const data = (await res.json()) as { title?: unknown };
      if (typeof data.title !== "string" || !data.title.trim()) return null;
      const title = data.title.trim();
      if (!usableOembedTitle(title)) {
        console.log(`  oembed title is not a trailer: ${youtubeId} ${title}`);
        return null;
      }
      return { title, checkedAt: new Date().toISOString() };
    } catch {
      await sleep(500 * 2 ** attempt);
    }
  }
  console.log(`  oembed gave up on ${youtubeId}`);
  return null;
}

async function firstLive(ids: string[]): Promise<Stored | null> {
  for (const youtubeId of ids) {
    const hit = await verifiedOembed(youtubeId);
    if (!hit) continue;
    return { youtubeId, source: "wikidata:P1651", checkedAt: hit.checkedAt, oembedTitle: hit.title };
  }
  return null;
}

function tmdbKey(): string {
  return (process.env.TMDB_API_KEY || "").trim();
}

async function tmdbTrailer(work: Work, key: string): Promise<Stored | null> {
  for (const imdbId of work.imdbIds) {
    if (!/^tt\d+$/.test(imdbId)) continue;
    const found = (await getJson(
      `https://api.themoviedb.org/3/find/${encodeURIComponent(imdbId)}?${new URLSearchParams({
        external_source: "imdb_id",
        api_key: key,
      })}`,
    )) as { movie_results?: { id?: number }[]; tv_results?: { id?: number }[] };
    const movieId = found.movie_results?.[0]?.id;
    const tvId = found.tv_results?.[0]?.id;
    const path = work.kind === "show" ? (tvId ? `tv/${tvId}` : movieId ? `movie/${movieId}` : "") : movieId ? `movie/${movieId}` : tvId ? `tv/${tvId}` : "";
    if (!path) continue;
    const videos = (await getJson(`https://api.themoviedb.org/3/${path}/videos?${new URLSearchParams({ api_key: key })}`)) as {
      results?: TmdbVideo[];
    };
    const ids = rankTmdbTrailers(videos.results || [], work.originalLanguageCodes);
    for (const youtubeId of ids) {
      const hit = await verifiedOembed(youtubeId);
      if (!hit) continue;
      return { youtubeId, source: "tmdb:videos", checkedAt: hit.checkedAt, oembedTitle: hit.title };
    }
  }
  return null;
}

async function pool<T>(items: T[], limit: number, run: (item: T, index: number) => Promise<void>) {
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const index = cursor++;
      await run(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
}

async function main() {
  const works = readWorks();
  const missing = works.filter((work) => work.qids.length === 0 && work.imdbIds.length > 0);
  console.log(`titles ${works.length}, looking up ${missing.length} QIDs from IMDb`);
  for (const work of missing) {
    for (const imdbId of work.imdbIds) {
      try {
        const qid = await qidForImdb(imdbId);
        if (qid) {
          addUnique(work.qids, qid);
          console.log(`  linked ${work.slug} ${qid}`);
          break;
        }
      } catch (error) {
        console.log(`  imdb lookup failed ${imdbId}: ${error instanceof Error ? error.message : "error"}`);
      }
      await sleep(80);
    }
  }

  const entities = await fetchEntities(works.flatMap((work) => work.qids));
  const rawBySlug = new Map<string, RawCandidate[]>();
  const roleQids = new Set<string>();
  for (const work of works) {
    const raw: RawCandidate[] = [];
    for (const qid of work.qids) {
      const entity = entities.get(qid);
      if (work.originalLanguageQids.length === 0) {
        for (const lang of languageQids(entity, "P364")) addUnique(work.originalLanguageQids, lang);
      }
      raw.push(...rawCandidates(entity, raw.length));
    }
    for (const row of raw) for (const role of row.roleQids) roleQids.add(role);
    rawBySlug.set(work.slug, raw);
  }

  const roleLabels = await fetchEntities([...roleQids]);
  const trailerRoles = new Set<string>(["Q622550"]);
  for (const [qid, entity] of roleLabels) {
    const label = entity.labels?.en?.value || "";
    if (TRAILER_WORD.test(label)) trailerRoles.add(qid);
  }

  const ranked = new Map<string, TrailerCandidate[]>();
  let withCandidate = 0;
  for (const work of works) {
    const candidates: TrailerCandidate[] = (rawBySlug.get(work.slug) || []).map((row) => ({
      youtubeId: row.youtubeId,
      trailer: row.roleQids.some((qid) => trailerRoles.has(qid)) || row.names.some((name) => TRAILER_WORD.test(name)),
      languageQids: row.languageQids,
      rank: row.rank,
      order: row.order,
    }));
    const ordered = rankTrailerCandidates(candidates, work.originalLanguageQids);
    if (ordered.length) withCandidate += 1;
    ranked.set(work.slug, ordered);
  }

  const chosen = new Map<string, Stored>();
  let done = 0;
  await pool(works, 6, async (work) => {
    const ids = (ranked.get(work.slug) || []).map((row) => row.youtubeId);
    const hit = ids.length ? await firstLive(ids) : null;
    if (hit) chosen.set(work.slug, hit);
    done += 1;
    if (done % 40 === 0 || done === works.length) console.log(`  oembed ${done}/${works.length} kept ${chosen.size}`);
  });

  const key = tmdbKey();
  let fromTmdb = 0;
  if (key) {
    const rest = works.filter((work) => !chosen.has(work.slug) && work.imdbIds.length > 0);
    console.log(`TMDB official trailers for ${rest.length} titles`);
    for (const work of rest) {
      try {
        const hit = await tmdbTrailer(work, key);
        if (hit) {
          chosen.set(work.slug, hit);
          fromTmdb += 1;
        }
      } catch (error) {
        console.log(`  tmdb failed ${work.slug}: ${error instanceof Error ? error.message : "error"}`);
      }
      await sleep(80);
    }
  } else {
    console.log("TMDB_API_KEY unset, skipping TMDB");
  }

  const fromWikidata = [...chosen.values()].filter((row) => row.source === "wikidata:P1651").length;
  const trailers: Record<string, Stored> = {};
  for (const slug of [...chosen.keys()].sort()) {
    const row = chosen.get(slug);
    if (row) trailers[slug] = row;
  }
  const coverage = {
    titles: works.length,
    withQid: works.filter((work) => work.qids.length > 0).length,
    withCandidate,
    verified: Object.keys(trailers).length,
    fromWikidata,
    fromTmdb,
    tmdbEnabled: Boolean(key),
  };
  const doc = {
    version: 1,
    generatedAt: new Date().toISOString(),
    notes: [
      "Keys are the public slugs on /film and /show.",
      "youtubeId comes from Wikidata P1651 on the title QID. When several statements exist, a qualifier that marks the video as a trailer ranks first, then a statement in the title's original language or English.",
      "Each kept id returned a title from YouTube oEmbed. A 401, 403, or 404 was dropped. An oEmbed title that names a full movie or a soundtrack, and does not call itself a trailer, was dropped too. oembedTitle is the title oEmbed returned.",
      "TMDB /videos official YouTube trailers are a second source, and only when TMDB_API_KEY is set.",
      "Ids are never guessed.",
    ],
    coverage,
    trailers,
  };
  writeFileSync("data/trailers.json", `${JSON.stringify(doc, null, 2)}\n`);
  console.log(JSON.stringify(coverage));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
