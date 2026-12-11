import Image from "next/image";
import type { Artwork } from "@/lib/data/types";
import { rasterUrl, svgUrl } from "@/lib/artwork/urls";

function Frame({
  artwork,
  title,
  backdrop,
  sizes,
}: {
  artwork: Artwork | null;
  title: string;
  backdrop: Artwork | null;
  sizes: string;
}) {
  const poster = artwork && rasterUrl(artwork.url);
  const posterSvg = !poster && artwork ? svgUrl(artwork.url) : null;
  const direct = !poster && !posterSvg && artwork?.url.startsWith("https://") ? artwork.url : null;
  const wash = backdrop && rasterUrl(backdrop.url);
  if (direct) {
    return (
      <div className="relative grid aspect-[2/3] place-items-center overflow-hidden rounded-xl bg-[#241f1a]">
        {/* Catalog host not on the image allowlist. The browser loads it; the app does not proxy it. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={direct} alt={title} className="h-full w-full object-contain" />
      </div>
    );
  }
  if (posterSvg) {
    return (
      <div className="relative grid aspect-[2/3] place-items-center overflow-hidden rounded-xl bg-[#241f1a] p-2">
        {/* Licensed Commons SVG. next/image will not optimize SVG. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={posterSvg} alt={title} className="max-h-full max-w-full object-contain" />
      </div>
    );
  }
  if (poster) {
    return (
      <div className="relative aspect-[2/3] overflow-hidden rounded-xl bg-[#241f1a]">
        <Image src={poster} alt="" fill sizes={sizes} className="scale-110 object-cover blur-2xl" />
        <Image src={poster} alt={title} fill sizes={sizes} className="object-contain" />
      </div>
    );
  }
  if (wash) {
    return (
      <div className="relative aspect-[2/3] overflow-hidden rounded-xl bg-[#241f1a]">
        <Image src={wash} alt="" fill sizes={sizes} className="scale-110 object-cover blur-2xl" />
        <span className="absolute inset-0 grid place-items-center bg-[#0e0d0b]/80 px-2 text-center font-[family-name:var(--font-fraunces)] text-base text-[#f6f1e7]">
          {title}
        </span>
      </div>
    );
  }
  return (
    <div className="grid aspect-[2/3] place-items-center rounded-xl bg-[#241f1a] px-2 text-center">
      <span className="font-[family-name:var(--font-fraunces)] text-base leading-tight text-[#f6f1e7]">{title}</span>
    </div>
  );
}

export function PosterArt({
  artwork,
  backdrop,
  title,
  sizes = "112px",
}: {
  artwork?: Artwork | null;
  backdrop?: Artwork | null;
  title: string;
  sizes?: string;
}) {
  return <Frame artwork={artwork || null} backdrop={backdrop || null} title={title} sizes={sizes} />;
}

export function Crest({ artwork, name, fallback = "initials" }: { artwork?: Artwork | null; name: string; fallback?: "initials" | "blank" }) {
  if (!artwork) {
    if (fallback === "blank") return <span className="inline-block h-11 w-11 shrink-0 rounded-full bg-[#2e2a24]" aria-hidden="true" />;
    return <span className="grid h-11 w-11 place-items-center rounded-full bg-[#2e2a24] text-base text-[#d7c4a3]">{name.slice(0, 2)}</span>;
  }
  const svg = svgUrl(artwork.url);
  if (svg) {
    return (
      // SVG stays a plain image. next/image refuses SVG unless script execution is enabled.
      // eslint-disable-next-line @next/next/no-img-element
      <img src={svg} alt="" className="h-8 w-8 object-contain" />
    );
  }
  const url = rasterUrl(artwork.url);
  if (!url) return <span className="h-8 w-8 rounded-full bg-[#2e2a24]" />;
  const width = artwork.width || 500;
  const height = artwork.height || 500;
  return (
    <Image
      src={url}
      alt=""
      width={width}
      height={height}
      sizes="32px"
      className="h-8 w-auto max-w-8 object-contain"
      style={{ height: "2rem", width: "auto" }}
    />
  );
}
