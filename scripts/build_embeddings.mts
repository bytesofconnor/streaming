import { writeFileSync } from "node:fs";
import { pipeline } from "@huggingface/transformers";
import { getAwards, getMetadata } from "../lib/data/store.ts";
import { documentText, EMBEDDING_DIMENSIONS, EMBEDDING_MODEL, type AwardLine } from "../lib/search/document.ts";

const awards = getAwards();
const names = new Map(awards.bodies.map((body) => [body.id, body.name]));
const byFilm = new Map<string, AwardLine[]>();
for (const entry of awards.entries) {
  const list = byFilm.get(entry.filmId) || [];
  list.push({
    filmId: entry.filmId,
    bodyId: entry.bodyId,
    bodyName: names.get(entry.bodyId) || entry.bodyId,
    year: entry.year,
    category: entry.category,
    result: entry.result,
  });
  byFilm.set(entry.filmId, list);
}

const titles = getMetadata().titles;
const extractor = await pipeline("feature-extraction", EMBEDDING_MODEL, { dtype: "q8" });
const items: { filmId: string; vector: number[] }[] = [];

for (let index = 0; index < titles.length; index += 1) {
  const title = titles[index];
  const output = await extractor(documentText(title, byFilm.get(title.id) || []), { pooling: "mean", normalize: true });
  const vector = Array.from(output.data as ArrayLike<number>).map((value) => Math.round(value * 100000) / 100000);
  if (vector.length !== EMBEDDING_DIMENSIONS) {
    throw new Error(`${title.id} embedded to ${vector.length} dimensions`);
  }
  items.push({ filmId: title.id, vector });
  if ((index + 1) % 50 === 0) console.log(`embedded ${index + 1}/${titles.length}`);
}

const doc = {
  version: 1,
  model: EMBEDDING_MODEL,
  dimensions: EMBEDDING_DIMENSIONS,
  notes: [
    "One vector per verified title. A future Convex titleVectors table can store filmId and vector and serve them with ctx.vectorSearch.",
    "Queries use the same Xenova/all-MiniLM-L6-v2 model, mean-pooled and normalized, so cosine distance is the dot product.",
    "The vector is computed from the metadata document only. No field was added that the source data did not have.",
  ],
  items,
};
writeFileSync("data/search/vectors.json", JSON.stringify(doc));
console.log(`wrote ${items.length} vectors`);
