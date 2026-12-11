"use client";

import { useState } from "react";
import { espnLogo } from "@/lib/scores-model";

export function OfficialLogo({ src, name, size }: { src?: string | null; name: string; size: number }) {
  const [failed, setFailed] = useState(false);
  const safe = espnLogo(src || "");
  if (!safe || failed) return null;
  return (
    // Official ESPN artwork. next/image cannot drop a broken response, so the browser loads it directly.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={safe}
      alt={name}
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      className="shrink-0 object-contain"
      style={{ width: size, height: size }}
      onError={() => setFailed(true)}
    />
  );
}
