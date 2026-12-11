import Image from "next/image";
import type { Portrait as PortraitArt } from "@/lib/people/types";

export function initials(name: string): string {
  const parts = name.split(/[\s-]+/).filter((part) => /\p{L}/u.test(part));
  if (parts.length === 0) return name.slice(0, 1).toUpperCase() || "?";
  const first = parts[0]?.[0] || "";
  const last = parts.length > 1 ? parts[parts.length - 1]?.[0] || "" : "";
  return `${first}${last}`.toUpperCase();
}

export function Portrait({ portrait, name }: { portrait?: PortraitArt | null; name: string }) {
  if (!portrait?.url) {
    return (
      <div aria-hidden="true" className="grid aspect-square w-full place-items-center rounded-2xl bg-[#241f1a] text-3xl text-[#f6f1e7]">
        {initials(name)}
      </div>
    );
  }
  const svg = portrait.url.toLowerCase().endsWith(".svg");
  return (
    <figure>
      {svg ? (
        // Commons SVG stays a plain image. next/image will not optimize it.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={portrait.url} alt="" className="aspect-square w-full rounded-2xl bg-[#241f1a] object-cover" />
      ) : (
        <div className="relative aspect-square overflow-hidden rounded-2xl bg-[#241f1a]">
          <Image src={portrait.url} alt="" fill sizes="240px" className="object-cover" />
        </div>
      )}
      <figcaption className="mt-2 text-base leading-snug text-[#d7c4a3]">
        {portrait.credit ? `${portrait.credit}. ` : null}
        {portrait.license || "Wikimedia Commons"}
        {" · Wikidata P18"}
      </figcaption>
    </figure>
  );
}
