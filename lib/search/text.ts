/** Shared folding, edit distance, and a small English stemmer for the lexical index. */

export function fold(value: string): string {
  return value
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9+]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function compact(value: string): string {
  return fold(value).replace(/ /g, "");
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j += 1) prev[j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j += 1) prev[j] = curr[j];
  }
  return prev[b.length];
}

/** Edit distance from `name` to the closest token window in `query`. */
export function windowDistance(query: string, name: string): number | null {
  if (!name) return null;
  if (query.includes(name)) return 0;
  const q = query.split(" ").filter(Boolean);
  const n = name.split(" ").filter(Boolean);
  if (q.length === 0 || n.length === 0) return null;
  let best: number | null = null;
  const widths = n.length > 1 ? [n.length, n.length + 1] : [n.length];
  for (const width of widths) {
    if (width > q.length) continue;
    for (let i = 0; i + width <= q.length; i += 1) {
      const dist = levenshtein(q.slice(i, i + width).join(" "), name);
      if (best === null || dist < best) best = dist;
    }
  }
  return best;
}

export function stem(term: string): string {
  if (term.length <= 3) return term;
  if (term.endsWith("ies") && term.length > 4) return `${term.slice(0, -3)}y`;
  if (term.endsWith("ing") && term.length > 5) return term.slice(0, -3);
  if (term.endsWith("ed") && term.length > 4) return term.slice(0, -2);
  if (term.endsWith("s") && !term.endsWith("ss") && term.length > 3) return term.slice(0, -1);
  return term;
}

const STOP = new Set([
  "the", "a", "an", "of", "and", "or", "in", "on", "to", "for", "with", "that",
  "those", "this", "film", "films", "movie", "movies", "show", "shows", "series",
  "about", "from", "set", "take", "takes", "place", "best", "game", "match",
  "tonight", "me", "my",
]);

export function processTerm(term: string): string | null {
  const folded = fold(term);
  if (!folded || folded.length < 2 || STOP.has(folded)) return null;
  return stem(folded);
}

export function hasPhrase(text: string, phrase: string): boolean {
  const tokens = text.split(" ").filter(Boolean);
  const parts = phrase.split(" ").filter(Boolean);
  if (parts.length === 0 || parts.length > tokens.length) return false;
  for (let i = 0; i + parts.length <= tokens.length; i += 1) {
    let same = true;
    for (let j = 0; j < parts.length; j += 1) {
      if (tokens[i + j] !== parts[j]) {
        same = false;
        break;
      }
    }
    if (same) return true;
  }
  return false;
}
