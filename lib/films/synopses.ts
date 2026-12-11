import fs from "fs";
import path from "path";

export type SynopsisRecord = {
  qid: string;
  title: string;
  extract: string;
  url: string;
  source: "wikipedia-rest-summary";
  capturedAt: string;
};

export type SynopsesDoc = {
  version: number;
  generatedAt: string;
  notes: string[];
  source: string;
  coverage: {
    requested: number;
    withSitelink: number;
    withExtract: number;
  };
  byQid: Record<string, SynopsisRecord>;
};

const empty = (): SynopsesDoc => ({
  version: 1,
  generatedAt: "",
  notes: [],
  source: "https://en.wikipedia.org/api/rest_v1/page/summary/",
  coverage: { requested: 0, withSitelink: 0, withExtract: 0 },
  byQid: {},
});

let cache: SynopsesDoc | null = null;

export function getSynopses(): SynopsesDoc {
  if (cache) return cache;
  const file = path.join(process.cwd(), "data", "synopses", "synopses.json");
  if (!fs.existsSync(file)) {
    cache = empty();
    return cache;
  }
  cache = JSON.parse(fs.readFileSync(file, "utf8")) as SynopsesDoc;
  return cache;
}

/** The first sentences of a copied extract. Words are not rewritten. */
export function synopsisSentences(extract: string, limit = 3): string {
  const text = extract.replace(/\s+/g, " ").trim();
  if (!text) return "";
  const parts = text.split(/(?<=[.!?])\s+/).filter(Boolean);
  return parts.slice(0, limit).join(" ");
}
