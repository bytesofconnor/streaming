import type { Artwork } from "@/lib/data/types";
import { rasterUrl, svgUrl } from "./resolve";

export type PosterSource = {
  src: string;
  kind: "raster" | "svg" | "img";
};

/** A real image URL. Missing art stays null so the UI does not paint a fake poster. */
export function posterSource(artwork?: Artwork | null): PosterSource | null {
  if (!artwork?.url) return null;
  const raster = rasterUrl(artwork.url);
  if (raster) return { src: raster, kind: "raster" };
  const svg = svgUrl(artwork.url);
  if (svg) return { src: svg, kind: "svg" };
  if (artwork.url.startsWith("https://")) return { src: artwork.url, kind: "img" };
  return null;
}
