/**
 * Drop AI country labels whose quote is not in the Wikipedia snapshot,
 * does not name the country (or a resolved city), or fights a sourced value.
 *
 *   node --experimental-strip-types scripts/validate_country_labels.mts
 */
import { readFileSync, writeFileSync } from "node:fs";
import { labelProblem, type AiLabel } from "../lib/countries.ts";

const root = new URL("..", import.meta.url);

function read(rel: string) {
  return JSON.parse(readFileSync(new URL(rel, root), "utf8"));
}

const sourced = read("data/countries/sourced.json") as {
  titles: { id: string; madeIn: unknown[]; setIn: unknown[] }[];
};
const snapshots = read("data/countries/snapshots.json") as {
  pages: Record<string, { text?: string; url?: string; revisionId?: number }>;
};
const placesDoc = read("data/countries/places.json") as {
  countries: Record<string, { name: string; aliases: string[] }>;
  places: Record<string, { iso2: string; name: string }>;
};
const labelsDoc = read("data/countries/ai-labels.json") as {
  version: number;
  generatedAt?: string;
  notes?: string[];
  labels: AiLabel[];
  dropped?: { titleId: string; field: string; reason: string; evidenceQuote?: string }[];
  sample?: unknown;
};

const byId = new Map(sourced.titles.map((title) => [title.id, title]));
const kept: AiLabel[] = [];
const dropped: { titleId: string; field: string; reason: string; evidenceQuote?: string; iso2?: string }[] = [];

for (const label of labelsDoc.labels || []) {
  const title = byId.get(label.titleId);
  if (!title) {
    dropped.push({ titleId: label.titleId, field: label.field, reason: "unknown title", evidenceQuote: label.evidenceQuote, iso2: label.iso2 });
    continue;
  }
  const field = label.field === "madeIn" ? title.madeIn : title.setIn;
  if (field.length) {
    dropped.push({ titleId: label.titleId, field: label.field, reason: "sourced value wins", evidenceQuote: label.evidenceQuote, iso2: label.iso2 });
    continue;
  }
  const problem = labelProblem(
    label,
    snapshots.pages[label.titleId],
    placesDoc.countries[label.iso2],
    placesDoc.places,
  );
  if (problem) {
    dropped.push({ titleId: label.titleId, field: label.field, reason: problem, evidenceQuote: label.evidenceQuote, iso2: label.iso2 });
    continue;
  }
  kept.push(label);
}

labelsDoc.labels = kept;
labelsDoc.dropped = dropped;
writeFileSync(new URL("data/countries/ai-labels.json", root), `${JSON.stringify(labelsDoc, null, 2)}\n`);
console.log(JSON.stringify({ kept: kept.length, dropped: dropped.length, reasons: dropped.reduce<Record<string, number>>((counts, row) => {
  counts[row.reason] = (counts[row.reason] || 0) + 1;
  return counts;
}, {}) }, null, 2));
