import Link from "next/link";
import { feature } from "topojson-client";
import type { FeatureCollection, Geometry } from "geojson";
import type { GeometryCollection, Topology } from "topojson-specification";
import world from "world-atlas/countries-110m.json";
import { MapExplorer } from "@/components/MapExplorer";
import { countByCountry, getGraph } from "@/lib/data/store";

export default function WorldPage() {
  const graph = getGraph();
  const counts = Object.fromEntries(countByCountry());
  const topo = world as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>;
  const geo = feature(topo, topo.objects.countries) as unknown as FeatureCollection<Geometry>;
  const continents = graph.places.filter((place) => place.level === "continent");
  const thematic = graph.places.filter((place) => place.level === "thematic");
  const ranked = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 12);
  return (
    <div>
      <h1 className="font-[family-name:var(--font-fraunces)] text-4xl">World</h1>
      <p className="mt-2 text-base text-[#d7c4a3]">
        Set here and made here, from Wikidata narrative location and country of origin. Shade is how many titles we have.
      </p>
      <div className="mt-4">
        <MapExplorer geo={geo} counts={counts} />
      </div>
      <p className="mt-2 text-base text-[#d7c4a3]">
        {graph.coverage.countriesWith1 || 0} countries with a title · {graph.coverage.countriesWith10 || 0} with 10 · {graph.coverage.countriesWith50 || 0} with 50
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {continents.map((place) => (
          <Link key={place.id} href={`/world/${place.id}`} className="inline-flex min-h-11 items-center rounded-full border border-[#d7c4a3] px-4 text-base">{place.name}</Link>
        ))}
        {thematic.map((place) => (
          <Link key={place.id} href={`/world/${place.id}`} className="inline-flex min-h-11 items-center rounded-full border border-[#f0b45a] px-4 text-base text-[#f0b45a]">{place.name}</Link>
        ))}
      </div>
      <ul className="mt-4 space-y-1">
        {ranked.map(([iso, count]) => {
          const place = graph.places.find((item) => item.iso2 === iso);
          return (
            <li key={iso}>
              <Link href={`/world/country:${iso}`} className="flex min-h-11 items-center justify-between text-base">
                <span>{place?.name || iso}</span>
                <span className="text-[#d7c4a3]">{count}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
