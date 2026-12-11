"use client";

import { geoNaturalEarth1, geoPath } from "d3-geo";
import { useMemo } from "react";
import { useRouter } from "next/navigation";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import { ATLAS_NAME, NUMERIC_ISO } from "@/lib/iso";

type Props = {
  geo: FeatureCollection;
  counts: Record<string, number>;
  selected?: string | null;
  onSelect?: (iso: string) => void;
};

function isoOf(feature: Feature<Geometry>) {
  const numeric = feature.id != null ? String(Number(feature.id)) : "";
  const name = String((feature.properties as { name?: string } | null)?.name || "");
  return NUMERIC_ISO[numeric] || ATLAS_NAME[name];
}

function fill(count: number) {
  if (count <= 0) return "#241f1a";
  if (count < 5) return "#6a4b28";
  if (count < 10) return "#a87432";
  if (count < 50) return "#d89a45";
  return "#f0b45a";
}

export function MapExplorer({ geo, counts, selected, onSelect }: Props) {
  const router = useRouter();
  const width = 360;
  const height = 190;
  const path = useMemo(() => {
    const projection = geoNaturalEarth1().fitExtent(
      [[4, 4], [width - 4, height - 4]],
      geo,
    );
    return geoPath(projection);
  }, [geo]);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full rounded-2xl bg-[#120f0c]" role="group" aria-label="World map">
      {geo.features.map((feature, index) => {
        const iso = isoOf(feature);
        const count = iso ? counts[iso] || 0 : 0;
        const d = path(feature) || undefined;
        const name = String((feature.properties as { name?: string } | null)?.name || "");
        const label = count ? `${name}, ${count} titles` : name;
        const active = Boolean(iso && selected === iso);
        function open() {
          if (!iso) return;
          if (onSelect) onSelect(iso);
          else router.push(`/world/country:${iso}`);
        }
        return (
          <path
            key={`${feature.id ?? "x"}-${index}`}
            d={d}
            fill={fill(count)}
            stroke={active ? "#f0b45a" : "#0e0d0b"}
            strokeWidth={active ? 1.4 : 0.4}
            role={iso ? "button" : "presentation"}
            tabIndex={iso ? 0 : undefined}
            aria-label={iso ? label : undefined}
            aria-pressed={iso ? active : undefined}
            className={iso ? "cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#f0b45a]" : undefined}
            onClick={open}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                open();
              }
            }}
          >
            <title>{label}</title>
          </path>
        );
      })}
    </svg>
  );
}
