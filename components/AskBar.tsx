"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import type { SearchHit, SearchResponse } from "@/lib/search/engine";
import { SearchResults } from "./SearchResults";

type SpeechResult = { transcript: string };
type SpeechEvent = { results: ArrayLike<ArrayLike<SpeechResult>> };
type SpeechRec = {
  lang: string;
  interimResults: boolean;
  onresult: ((event: SpeechEvent) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
};

export function AskBar({ initial = "", autoFocus = false }: { initial?: string; autoFocus?: boolean }) {
  const router = useRouter();
  const listId = useId();
  const [value, setValue] = useState(initial);
  const [open, setOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [status, setStatus] = useState("");
  const [response, setResponse] = useState<SearchResponse | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const rec = useRef<SpeechRec | null>(null);
  const box = useRef<HTMLDivElement>(null);

  const hits = response?.hits || [];

  useEffect(() => {
    if (!open) return;
    const query = value.trim();
    if (!query) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setStatus("Searching");
      fetch(`/api/search?q=${encodeURIComponent(query)}`, { signal: controller.signal })
        .then((res) => {
          if (!res.ok) throw new Error(String(res.status));
          return res.json() as Promise<SearchResponse>;
        })
        .then((payload) => {
          setResponse(payload);
          setActiveId(payload.hits[0]?.id || null);
          setStatus("");
        })
        .catch((error: unknown) => {
          if (error instanceof DOMException && error.name === "AbortError") return;
          setStatus("Search didn't respond.");
        });
    }, 160);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [value, open]);

  function go(hit?: SearchHit) {
    if (hit) {
      router.push(hit.href);
      return;
    }
    const query = value.trim();
    if (!query) return;
    router.push(`/ask?q=${encodeURIComponent(query)}`);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!hits.length) return;
      const index = Math.max(0, hits.findIndex((hit) => hit.id === activeId));
      const next = event.key === "ArrowDown" ? Math.min(hits.length - 1, index + 1) : Math.max(0, index - 1);
      const id = hits[next]?.id || null;
      setActiveId(id);
      if (id) document.getElementById(`drop-${id}`)?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "Enter") {
      event.preventDefault();
      go(hits.find((hit) => hit.id === activeId));
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  }

  function toggleMic() {
    const root = window as unknown as {
      SpeechRecognition?: new () => SpeechRec;
      webkitSpeechRecognition?: new () => SpeechRec;
    };
    const Ctor = root.SpeechRecognition || root.webkitSpeechRecognition;
    if (!Ctor) return;
    if (listening && rec.current) {
      rec.current.stop();
      setListening(false);
      return;
    }
    const next = new Ctor();
    next.lang = "en-US";
    next.interimResults = false;
    next.onresult = (event) => {
      const said = event.results[0]?.[0]?.transcript || "";
      setValue(said);
      setOpen(true);
    };
    next.onend = () => setListening(false);
    next.onerror = () => setListening(false);
    rec.current = next;
    setListening(true);
    next.start();
  }

  const show = open && value.trim().length > 0;

  return (
    <div ref={box} className="relative">
      <form
        role="search"
        action="/ask"
        method="get"
        className={show ? "max-md:fixed max-md:inset-0 max-md:z-30 max-md:flex max-md:flex-col max-md:bg-[#0e0d0b] max-md:p-4" : ""}
        onSubmit={(event) => {
          event.preventDefault();
          go(hits.find((hit) => hit.id === activeId));
        }}
      >
        <div className="relative">
          <label htmlFor="stream-search" className="sr-only">Search for a game, a channel, or a title</label>
          <input
            id="stream-search"
            name="q"
            role="combobox"
            aria-expanded={show}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={activeId ? `drop-${activeId}` : undefined}
            value={value}
            autoFocus={autoFocus}
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="search"
            onChange={(event) => {
              setValue(event.target.value);
              setOpen(true);
            }}
            onFocus={() => {
              if (value.trim()) setOpen(true);
            }}
            onKeyDown={onKeyDown}
            placeholder="Heat game, ESPN, Dune…"
            className="h-14 w-full rounded-full border border-[#8a7d6c] bg-[#191714] pr-16 pl-5 text-lg text-[#f6f1e7] outline-none placeholder:text-[#d7c4a3] focus:border-[#f0b45a] focus:ring-2 focus:ring-[#f0b45a] lg:h-16 lg:text-xl"
          />
          <button
            type="button"
            onClick={toggleMic}
            aria-label={listening ? "Stop microphone" : "Speak"}
            aria-pressed={listening}
            className={`absolute top-1.5 right-1.5 grid h-11 w-11 place-items-center rounded-full lg:top-2.5 ${listening ? "bg-[#ff5d3a] text-[#1a140c]" : "bg-[#f0b45a] text-[#1a140c]"}`}
          >
            <MicIcon />
          </button>
        </div>
        <p className="sr-only" aria-live="polite">{status}</p>
        {show ? (
          <div className="mt-3 min-h-0 flex-1 overflow-auto md:absolute md:top-full md:right-0 md:left-0 md:z-30 md:mt-2 md:max-h-[70vh] md:rounded-2xl md:border md:border-[#8a7d6c] md:bg-[#191714] md:py-2">
            {status && status !== "Searching" ? <p className="px-3 py-4 text-base text-[#d7c4a3] lg:text-lg">{status}</p> : null}
            {response ? <SearchResults groups={response.groups} activeId={activeId} onMove={setActiveId} idPrefix="drop" listbox listId={listId} /> : null}
            <button type="button" className="mt-2 min-h-11 px-3 text-base text-[#f0b45a] md:hidden" onClick={() => setOpen(false)}>
              Close
            </button>
          </div>
        ) : null}
      </form>
    </div>
  );
}

function MicIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M6 11a6 6 0 0 0 12 0" />
      <path d="M12 17v4" />
    </svg>
  );
}
