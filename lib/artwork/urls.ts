import type { Artwork } from "@/lib/data/types";
import { isImageHost, largestKnownUrl } from "./hosts.ts";

const RASTER = /\.(jpe?g|png|webp|avif|gif)$/i;
const STRIP_QUERY = new Set(["image.tmdb.org", "a.espncdn.com", "upload.wikimedia.org", "www.themoviedb.org"]);

/** A URL next/image is allowed to fetch. Query strings stay when the CDN uses them for the file. */
export function rasterUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(largestKnownUrl(url));
    if (parsed.protocol !== "https:" || !isImageHost(parsed.hostname)) return null;
    if (parsed.hostname === "upload.wikimedia.org" && !RASTER.test(parsed.pathname)) return null;
    if (STRIP_QUERY.has(parsed.hostname)) return `${parsed.origin}${parsed.pathname}`;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function svgUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || !parsed.pathname.toLowerCase().endsWith(".svg")) return null;
    if (parsed.hostname !== "upload.wikimedia.org") return null;
    return url.split("?")[0];
  } catch {
    return null;
  }
}

/** Poster field on a watchonvseebox title. There is no backdrop field in that API. */
export function fromVseePoster(url: string | null | undefined): Artwork | null {
  if (!url || !url.startsWith("https://")) return null;
  const clean = rasterUrl(url) || url;
  return {
    role: "poster",
    url: clean,
    source: "watchonvseebox",
    sourceField: "poster",
  };
}
