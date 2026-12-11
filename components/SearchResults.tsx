"use client";

import Link from "next/link";
import { useState } from "react";
import { OnNowChannel } from "@/components/OnNowChannel";
import type { SearchGroup, SearchHit } from "@/lib/search/engine";

export function SearchResults({
  groups,
  activeId,
  onMove,
  idPrefix = "result",
  listbox = false,
  listId,
}: {
  groups: SearchGroup[];
  activeId?: string | null;
  onMove?: (id: string) => void;
  idPrefix?: string;
  listbox?: boolean;
  listId?: string;
}) {
  if (groups.length === 0) {
    return <p className="px-3 py-4 text-base text-[#d7c4a3]">No verified titles matched.</p>;
  }
  return (
    <div id={listId} role={listbox ? "listbox" : undefined} aria-label={listbox ? "Search results" : undefined} className="flex flex-col gap-4">
      {groups.map((group) => (
        <div key={group.id} role={listbox ? "group" : undefined} aria-labelledby={listbox ? `${idPrefix}-group-${group.id}` : undefined}>
          <h2 id={listbox ? `${idPrefix}-group-${group.id}` : undefined} role={listbox ? "presentation" : undefined} className="px-3 pb-1 text-base text-[#f0b45a]">{group.label}</h2>
          <ul className="flex flex-col" role={listbox ? "presentation" : undefined}>
            {group.hits.map((hit) => (
              <li key={hit.id} role={listbox ? "presentation" : undefined}>
                <ResultLink hit={hit} active={hit.id === activeId} onMove={onMove} idPrefix={idPrefix} listbox={listbox} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function ResultLink({
  hit,
  active,
  onMove,
  idPrefix,
  listbox,
}: {
  hit: SearchHit;
  active: boolean;
  onMove?: (id: string) => void;
  idPrefix: string;
  listbox: boolean;
}) {
  return (
    <Link
      id={`${idPrefix}-${hit.id}`}
      href={hit.href}
      role={listbox ? "option" : undefined}
      aria-selected={listbox ? active : undefined}
      onMouseEnter={() => onMove?.(hit.id)}
      className={`card-link flex min-h-16 items-center gap-3 rounded-2xl border border-transparent px-3 py-3 ${active ? "bg-[#2a241c]" : ""}`}
    >
      <Thumb hit={hit} />
      <span className="min-w-0 flex-1">
        <span className="block text-lg leading-snug">
          {hit.title}
          {hit.year ? <span className="text-[#d7c4a3]"> {hit.year}</span> : null}
        </span>
        <span className="mt-1 block text-base leading-snug text-[#d7c4a3]">{hit.reason}</span>
        {hit.channel ? null : <span className="mt-1 block text-base leading-snug text-[#f6f1e7]">{hit.watch}</span>}
      </span>
      {hit.channel ? <OnNowChannel number={hit.channel.number} name={hit.channel.name} /> : null}
    </Link>
  );
}

function Thumb({ hit }: { hit: SearchHit }) {
  const [failed, setFailed] = useState(false);
  if (!hit.image || failed) {
    return (
      <span className="grid h-24 w-16 shrink-0 place-items-center rounded-xl bg-[#2a241c] text-center text-base text-[#f0b45a]">
        {hit.group === "channel" || hit.group === "live" ? "Live" : hit.year || "Title"}
      </span>
    );
  }
  return (
    // Posters and crests come from the catalog or ESPN. next/image is unnecessary for a 64px row.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={hit.image}
      alt={hit.imageAlt}
      width={64}
      height={96}
      className="h-24 w-16 shrink-0 rounded-xl object-cover"
      onError={() => setFailed(true)}
    />
  );
}
