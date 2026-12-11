"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useId, useMemo, useState, type KeyboardEvent } from "react";

export function DirectorFilter({
  directors,
  value,
  className = "mt-4",
}: {
  directors: { slug: string; name: string }[];
  value?: string;
  className?: string;
}) {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const selected = directors.find((director) => director.slug === value);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  const labelId = useId();
  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const list = needle ? directors.filter((director) => director.name.toLowerCase().includes(needle)) : directors;
    return list.slice(0, 12);
  }, [directors, query]);

  function hrefWithoutDirector() {
    const next = new URLSearchParams(params.toString());
    next.delete("director");
    const queryString = next.toString();
    return queryString ? `${pathname}?${queryString}` : pathname;
  }

  function choose(slug: string) {
    const next = new URLSearchParams(params.toString());
    next.set("director", slug);
    router.push(`${pathname}?${next.toString()}`);
    setOpen(false);
    setQuery("");
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        setActive(0);
      } else {
        setActive((index) => Math.min(matches.length - 1, index + 1));
      }
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      setActive((index) => Math.max(0, index - 1));
    } else if (event.key === "Home") {
      event.preventDefault();
      setActive(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActive(Math.max(0, matches.length - 1));
    } else if (event.key === "Enter" && open && matches[active]) {
      event.preventDefault();
      choose(matches[active].slug);
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div className={`relative max-w-xl ${className}`}>
      <label id={labelId} htmlFor={`${listId}-input`} className="text-base text-[#d7c4a3]">
        Director
      </label>
      <input
        id={`${listId}-input`}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open && matches[active] ? `${listId}-opt-${active}` : undefined}
        aria-labelledby={labelId}
        value={query}
        placeholder={selected ? selected.name : "Search directors"}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
          setActive(0);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        className="mt-1 w-full min-h-11 rounded-2xl border border-[#d7c4a3] bg-[#0e0d0b] px-3 text-base text-[#f6f1e7] placeholder:text-[#d7c4a3]"
      />
      {open ? (
        <ul id={listId} role="listbox" aria-label="Directors" className="absolute z-30 mt-1 max-h-80 w-full overflow-auto rounded-2xl border border-[#d7c4a3] bg-[#191714] py-1">
          {matches.length === 0 ? <li className="px-3 py-2 text-base text-[#d7c4a3]">No director with that name</li> : null}
          {matches.map((director, index) => (
            <li
              key={director.slug}
              id={`${listId}-opt-${index}`}
              role="option"
              aria-selected={index === active}
              onMouseDown={(event) => {
                event.preventDefault();
                choose(director.slug);
              }}
              className={`min-h-11 cursor-pointer px-3 py-2 text-base ${index === active ? "bg-[#241f1a]" : ""}`}
            >
              {director.name}
            </li>
          ))}
        </ul>
      ) : null}
      {selected ? (
        <p className="mt-2 text-base">
          <Link href={`/person/${selected.slug}`} className="underline decoration-[#f0b45a] underline-offset-4">
            {selected.name}
          </Link>
          <span className="text-[#d7c4a3]"> · </span>
          <Link href={hrefWithoutDirector()} className="underline decoration-[#f0b45a] underline-offset-4">
            Clear director
          </Link>
        </p>
      ) : null}
    </div>
  );
}
