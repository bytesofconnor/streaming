import Image from "next/image";
import type { Artwork } from "@/lib/data/types";
import { posterSource } from "@/lib/artwork/display";
import { rasterUrl, svgUrl } from "@/lib/artwork/urls";

function Frame({
  artwork,
  title,
  sizes,
  zoom = false,
}: {
  artwork: Artwork;
  title: string;
  sizes: string;
  zoom?: boolean;
}) {
  const zoomClass = zoom ? "poster-zoom" : "";
  const poster = rasterUrl(artwork.url);
  const posterSvg = !poster ? svgUrl(artwork.url) : null;
  const direct = !poster && !posterSvg && artwork.url.startsWith("https://") ? artwork.url : null;
  if (direct) {
    return (
      <div className="relative grid aspect-[2/3] place-items-center overflow-hidden rounded-xl bg-[#241f1a]">
        {/* Catalog host not on the image allowlist. The browser loads it; the app does not proxy it. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={direct} alt={title} className={`h-full w-full object-contain ${zoomClass}`} />
      </div>
    );
  }
  if (posterSvg) {
    return (
      <div className="relative grid aspect-[2/3] place-items-center overflow-hidden rounded-xl bg-[#241f1a] p-2">
        {/* Licensed Commons SVG. next/image will not optimize SVG. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={posterSvg} alt={title} className={`max-h-full max-w-full object-contain ${zoomClass}`} />
      </div>
    );
  }
  if (poster) {
    return (
      <div className="relative aspect-[2/3] overflow-hidden rounded-xl bg-[#241f1a]">
        <Image src={poster} alt="" fill sizes={sizes} className={`scale-110 object-cover blur-2xl ${zoomClass}`} />
        <Image src={poster} alt={title} fill sizes={sizes} className={`object-contain ${zoomClass}`} />
      </div>
    );
  }
  return null;
}

export function PosterArt({
  artwork,
  title,
  sizes = "160px",
  zoom = false,
}: {
  artwork?: Artwork | null;
  backdrop?: Artwork | null;
  title: string;
  sizes?: string;
  zoom?: boolean;
}) {
  if (!artwork || !posterSource(artwork)) return null;
  return <Frame artwork={artwork} title={title} sizes={sizes} zoom={zoom} />;
}

export function Crest({ artwork, name, fallback = "initials" }: { artwork?: Artwork | null; name: string; fallback?: "initials" | "blank" }) {
  const source = posterSource(artwork);
  if (!source) {
    if (fallback === "blank") return <span className="inline-block h-12 w-12 shrink-0 rounded-full bg-[#2e2a24]" aria-hidden="true" />;
    return (
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#2e2a24] text-base leading-none text-[#f6f1e7]">
        {name.slice(0, 2)}
      </span>
    );
  }
  if (source.kind === "svg" || source.kind === "img") {
    return (
      // SVG stays a plain image. next/image refuses SVG unless script execution is enabled.
      // eslint-disable-next-line @next/next/no-img-element
      <img src={source.src} alt="" className="h-12 w-12 shrink-0 object-contain" />
    );
  }
  const width = artwork?.width || 500;
  const height = artwork?.height || 500;
  return (
    <Image
      src={source.src}
      alt=""
      width={width}
      height={height}
      sizes="48px"
      className="h-12 w-auto max-w-12 shrink-0 object-contain"
      style={{ height: "3rem", width: "auto" }}
    />
  );
}
