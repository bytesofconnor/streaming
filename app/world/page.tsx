import Link from "next/link";
import { feature } from "topojson-client";
import type { FeatureCollection, Geometry } from "geojson";
import type { GeometryCollection, Topology } from "topojson-specification";
import world from "world-atlas/countries-110m.json";
import { MapExplorer } from "@/components/MapExplorer";
import { countByCountry, filmsAtPlace, getGraph } from "@/lib/data/store";

export default function WorldPage() {
  const graph = getGraph();
  const counts = Object.fromEntries(countByCountry());
  const topo = world as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>;
  const geo = feature(topo, topo.objects.countries) as unknown as FeatureCollection<Geometry>;
  const withTitles = (placeId: string) => filmsAtPlace(placeId).length;
  const continents = graph.places.filter((place) => place.level === "continent" && withTitles(place.id) > 0);
  const thematic = graph.places.filter((place) => place.level === "thematic" && withTitles(place.id) > 0);
  const ranked = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 12);
  return (
    <div>
      <h1 className="font-[family-name:var(--font-fraunces)] text-3xl">World</h1>
      <p className="mt-1 text-sm text-[#b4a898]">
        Set here and made here. Shade is how many verified vSeeBox titles we have.
      </p>
      <div className="mt-4">
        <MapExplorer geo={geo} counts={counts} />
      </div>
      <p className="mt-2 text-xs text-[#b4a898]">
        {graph.coverage.countriesWith1 || 0} countries with a title · {graph.coverage.countriesWith10 || 0} with 10 · {graph.coverage.countriesWith50 || 0} with 50
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {continents.map((place) => (
          <Link key={place.id} href={`/world/${place.id}`} className="rounded-full border border-[#2e2a24] px-3 py-1 text-sm">{place.name} · {withTitles(place.id)}</Link>
        ))}
        {thematic.map((place) => (
          <Link key={place.id} href={`/world/${place.id}`} className="rounded-full border border-[#2e2a24] px-3 py-1 text-sm text-[#f0b45a]">{place.name} · {withTitles(place.id)}</Link>
        ))}
      </div>
      <ul className="mt-4 space-y-1">
        {ranked.map(([iso, count]) => {
          const place = graph.places.find((item) => item.iso2 === iso);
          return (
            <li key={iso}>
              <Link href={`/world/country:${iso}`} className="flex justify-between text-sm">
                <span>{place?.name || iso}</span>
                <span className="text-[#b4a898]">{count}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
