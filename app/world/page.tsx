import Link from "next/link";
import { feature } from "topojson-client";
import type { FeatureCollection, Geometry } from "geojson";
import type { GeometryCollection, Topology } from "topojson-specification";
import world from "world-atlas/countries-110m.json";
import { MapExplorer } from "@/components/MapExplorer";
import { countOnBoxByCountry, getGraph } from "@/lib/data/store";

export default function WorldPage() {
  const graph = getGraph();
  const onBox = countOnBoxByCountry();
  const counts = Object.fromEntries(onBox);
  const sizes = [...onBox.values()];
  const topo = world as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>;
  const geo = feature(topo, topo.objects.countries) as unknown as FeatureCollection<Geometry>;
  const continents = graph.places.filter((place) => place.level === "continent");
  const thematic = graph.places.filter((place) => place.level === "thematic");
  const ranked = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 12);
  return (
    <div>
      <h1 className="page-title">World</h1>
      <p className="lede">
        Set here and made here, from Wikidata narrative location and country of origin. Shade is how many titles we have.
      </p>
      <div className="mt-6 grid items-start gap-8 xl:grid-cols-[minmax(0,1.4fr)_minmax(18rem,0.7fr)]">
        <div>
          <div className="overflow-hidden rounded-3xl border border-[#8a7d6c]">
            <MapExplorer geo={geo} counts={counts} />
          </div>
          <p className="mt-3 text-base leading-snug text-[#d7c4a3] lg:text-lg">
            {sizes.filter((count) => count >= 1).length} countries with a title on vSeeBox · {sizes.filter((count) => count >= 10).length} with 10 · {sizes.filter((count) => count >= 50).length} with 50
          </p>
        </div>
        <div>
          <h2 className="section-title">Most titles</h2>
          <ul className="mt-3 divide-y divide-[#3a342c]">
            {ranked.map(([iso, count]) => {
              const place = graph.places.find((item) => item.iso2 === iso);
              return (
                <li key={iso}>
                  <Link href={`/world/country:${iso}`} className="flex min-h-12 items-baseline justify-between gap-4 py-2 text-lg lg:text-xl">
                    <span className="wrap">{place?.name || iso}</span>
                    <span className="shrink-0 font-[family-name:var(--font-fraunces)] text-[#f0b45a] tabular-nums">{count}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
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
