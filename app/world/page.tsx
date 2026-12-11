import Link from "next/link";
import { feature } from "topojson-client";
import type { FeatureCollection, Geometry } from "geojson";
import type { GeometryCollection, Topology } from "topojson-specification";
import world from "world-atlas/countries-110m.json";
import { WorldBrowser, type WorldTitle } from "@/components/WorldBrowser";
import { mergeCountries, getAiLabels, getSourcedCountries, type MergedTitle } from "@/lib/countries";
import { getGraph } from "@/lib/data/store";
import { pathForVsee, verifiedById } from "@/lib/title/catalog";

function pathFor(title: MergedTitle): string {
  const verified = verifiedById(title.id);
  if (verified) return verified.path;
  return pathForVsee(title.type === "show" ? "show" : "movie", title.slug);
}

function toWorld(title: MergedTitle): WorldTitle {
  return {
    id: title.id,
    type: title.type,
    title: title.title,
    year: title.year,
    path: pathFor(title),
    poster: title.poster,
    madeIn: title.madeIn.map((tag) => tag.iso2),
    setIn: title.setIn.map((tag) => tag.iso2),
    filmedIn: title.filmedIn.map((tag) => tag.iso2),
    historicalMade: (title.historicalMadeIn || []).map((tag) => `hist:${tag.qid}`),
    madeFromText: title.madeFromText,
    setFromText: title.setFromText,
  };
}

export default function WorldPage() {
  const sourced = getSourcedCountries();
  const labels = getAiLabels();
  const merged = mergeCountries(sourced.titles, labels.labels || []);
  const titles = merged.map(toWorld);
  const countries = new Map<string, string>();
  for (const title of merged) {
    for (const tag of [...title.madeIn, ...title.setIn, ...title.filmedIn]) countries.set(tag.iso2, tag.name);
    for (const tag of title.historicalMadeIn || []) countries.set(`hist:${tag.qid}`, `${tag.name} (historical)`);
  }
  const topo = world as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>;
  const geo = feature(topo, topo.objects.countries) as unknown as FeatureCollection<Geometry>;
  const graph = getGraph();
  const continents = graph.places.filter((place) => place.level === "continent");
  const thematic = graph.places.filter((place) => place.level === "thematic");
  return (
    <div>
      <h1 className="page-title">World</h1>
      <p className="lede">
        Made in is the production country. Set in is the narrative location. Shade is how many on-box titles we can place.
      </p>
      <WorldBrowser
        geo={geo}
        titles={titles}
        countries={[...countries.entries()].map(([iso2, name]) => ({ iso2, name })).sort((a, b) => a.name.localeCompare(b.name))}
        total={titles.length}
      />
      <div className="mt-6 flex flex-wrap gap-2">
        {continents.map((place) => (
          <Link key={place.id} href={`/world/${place.id}`} className="chip">{place.name}</Link>
        ))}
        {thematic.map((place) => (
          <Link key={place.id} href={`/world/${place.id}`} className="chip text-[#f0b45a]">{place.name}</Link>
        ))}
      </div>
    </div>
  );
}
