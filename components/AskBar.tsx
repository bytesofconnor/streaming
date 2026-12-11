"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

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
  const [value, setValue] = useState(initial);
  const [listening, setListening] = useState(false);
  const rec = useRef<SpeechRec | null>(null);

  function submit(text: string) {
    const query = text.trim();
    if (!query) return;
    router.push(`/ask?q=${encodeURIComponent(query)}`);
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
      submit(said);
    };
    next.onend = () => setListening(false);
    next.onerror = () => setListening(false);
    rec.current = next;
    setListening(true);
    next.start();
  }

  return (
    <form
      className="flex items-center gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        submit(value);
      }}
    >
      <button
        type="button"
        onClick={toggleMic}
        aria-label={listening ? "Stop microphone" : "Speak"}
        className={`grid h-14 w-14 shrink-0 place-items-center rounded-full text-lg ${
          listening ? "bg-[#ff5d3a] text-white" : "bg-[#f0b45a] text-[#1a140c]"
        }`}
      >
        {listening ? "●" : "🎤"}
      </button>
      <input
        value={value}
        autoFocus={autoFocus}
        onChange={(event) => setValue(event.target.value)}
        aria-label="Search for a game, a channel, or a title"
        placeholder="Heat game, ESPN, Dune…"
        className="h-14 min-w-0 flex-1 rounded-full border border-[#2e2a24] bg-[#191714] px-4 text-lg outline-none placeholder:text-[#d7c4a3]"
      />
    </form>
  );
}
