import { existsSync, readFileSync } from "node:fs";

const metaPath = "data/catalog/metadata.json";
const vectorPath = "data/search/vectors.json";
if (!existsSync(metaPath) || !existsSync(vectorPath)) {
  console.error("Missing search index. Run python3 scripts/build_metadata.py and npm run build:index.");
  process.exit(1);
}
const meta = JSON.parse(readFileSync(metaPath, "utf8"));
const vectors = JSON.parse(readFileSync(vectorPath, "utf8"));
if (vectors.model !== "Xenova/all-MiniLM-L6-v2" || vectors.dimensions !== 384) {
  console.error("Search vectors were built with an unexpected model.");
  process.exit(1);
}
if (!Array.isArray(vectors.items) || vectors.items.length !== meta.titles.length) {
  console.error(`Search vectors (${vectors.items?.length ?? 0}) do not match ${meta.titles?.length ?? 0} titles.`);
  process.exit(1);
}
