/** Stable public slug: title, then year. Apostrophes drop out; & becomes "and". */

export function slugify(value: string): string {
  let text = value.replaceAll("&", " and ");
  for (const mark of ["'", "’", "`", "´"]) text = text.replaceAll(mark, "");
  text = text.normalize("NFKD").replace(/\p{M}/gu, "");
  text = text.toLowerCase();
  text = text.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return text;
}

export function titleSlug(title: string, year: number | null | undefined): string {
  const base = slugify(title);
  if (year && base) return `${base}-${year}`;
  return base || "title";
}
