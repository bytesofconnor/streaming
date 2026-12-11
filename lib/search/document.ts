import type { TitleMetadata } from "../data/types";

export type AwardLine = {
  filmId: string;
  bodyId: string;
  bodyName: string;
  year: number;
  category: string;
  result: string;
};

/** The text that gets embedded and indexed. Only fields that are actually on the title. */
export function documentText(title: TitleMetadata, awards: AwardLine[]): string {
  const bits: string[] = [];
  bits.push(title.year ? `${title.title} (${title.year}).` : `${title.title}.`);
  if (title.aliases.length) bits.push(`Also known as ${title.aliases.map((alias) => alias.text).join(", ")}.`);
  if (title.directors.length) bits.push(`Directed by ${title.directors.map((person) => person.name).join(", ")}.`);
  if (title.screenwriters.length) bits.push(`Written by ${title.screenwriters.map((person) => person.name).join(", ")}.`);
  if (title.cast.length) bits.push(`Cast: ${title.cast.map((person) => person.name).join(", ")}.`);
  if (title.genres.length) bits.push(`Genres: ${title.genres.map((genre) => genre.name).join(", ")}.`);
  if (title.narrativeLocations.length) {
    const places = title.narrativeLocations.map((place) => place.countryName ? `${place.name}, ${place.countryName}` : place.name);
    bits.push(`Set in ${places.join("; ")}.`);
  }
  if (title.origins.length) bits.push(`Country of origin: ${title.origins.map((place) => place.countryName || place.name).join(", ")}.`);
  if (title.languages.length) bits.push(`Original language: ${title.languages.map((language) => language.name).join(", ")}.`);
  if (title.subjects.length) bits.push(`About ${title.subjects.map((subject) => subject.name).join(", ")}.`);
  if (title.eras.length) bits.push(`Period: ${title.eras.map((era) => era.eraId).join(", ")}.`);
  if (title.basedOn.length) bits.push(`Based on ${title.basedOn.map((work) => work.name).join(", ")}.`);
  if (title.series) bits.push(`Series: ${title.series.name}.`);
  if (title.runtimeMinutes) bits.push(`Runtime ${title.runtimeMinutes.value} minutes.`);
  if (title.published) bits.push(`Published ${title.published.value}.`);
  for (const award of awards) {
    const outcome = award.result === "winner" ? "winner" : award.result;
    bits.push(`${award.bodyName} ${award.category} ${outcome} ${award.year}.`);
  }
  return bits.join(" ");
}

export const EMBEDDING_MODEL = "Xenova/all-MiniLM-L6-v2";
export const EMBEDDING_DIMENSIONS = 384;
