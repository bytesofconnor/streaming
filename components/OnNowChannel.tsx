"use client";

import { useState } from "react";

export function OnNowChannel({
  number,
  name,
  logo,
  featured = false,
}: {
  number: number;
  name: string;
  logo?: string | null;
  featured?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const safe = logo && /^https:\/\//.test(logo) && !failed ? logo : "";
  const label = `Channel ${number}, ${name}`;
  const numberClass = featured
    ? "text-[3.5rem] sm:text-[4rem]"
    : "text-[2.5rem] sm:text-[3.25rem]";
  return (
    <span className="inline-flex max-w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-2xl bg-[#f0b45a] px-3 py-2 text-[#1a140c]">
      <span className="sr-only">{label}</span>
      <span aria-hidden="true" className={`font-[family-name:var(--font-fraunces)] font-bold leading-none tabular-nums ${numberClass}`}>
        {number}
      </span>
      {safe ? (
        // Guide-supplied channel art. A broken image is removed rather than replaced.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={safe}
          alt=""
          width={featured ? 48 : 40}
          height={featured ? 48 : 40}
          loading="lazy"
          decoding="async"
          className="shrink-0 object-contain"
          style={{ width: featured ? 48 : 40, height: featured ? 48 : 40 }}
          onError={() => setFailed(true)}
        />
      ) : null}
      <span aria-hidden="true" className="max-w-36 text-base font-semibold leading-tight sm:max-w-56">{name}</span>
    </span>
  );
}
