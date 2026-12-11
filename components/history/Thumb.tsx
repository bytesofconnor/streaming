"use client";

import Image from "next/image";
import { useState } from "react";
import type { TimelinePoster } from "@/lib/timeline/types";

export function Thumb({ poster, large = false }: { poster: TimelinePoster; large?: boolean }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  const frame = large
    ? "relative block aspect-[2/3] overflow-hidden rounded-xl bg-[#241f1a]"
    : "relative block h-16 w-11 overflow-hidden rounded-md bg-[#241f1a]";
  if (poster.kind === "raster") {
    return (
      <span className={frame}>
        <Image src={poster.src} alt="" fill sizes={large ? "160px" : "44px"} className="object-contain" onError={() => setFailed(true)} />
      </span>
    );
  }
  return (
    <span className={frame}>
      {/* SVG and hosts outside the image allowlist stay a plain image. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={poster.src} alt="" className="h-full w-full object-contain" onError={() => setFailed(true)} />
    </span>
  );
}
