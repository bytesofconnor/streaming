"use client";

import { useState } from "react";

/** Thumbnail first. The YouTube iframe is created only after Play. */
export function TrailerPlayer({ youtubeId, title }: { youtubeId: string; title: string }) {
  const [playing, setPlaying] = useState(false);
  if (playing) {
    return (
      <div className="relative mt-3 aspect-video w-full overflow-hidden rounded-2xl bg-[#241f1a]">
        <iframe
          className="absolute inset-0 h-full w-full"
          src={`https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&cc_load_policy=1`}
          title={`Trailer for ${title}`}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
    );
  }
  return (
    <button
      type="button"
      className="relative mt-3 block aspect-video w-full overflow-hidden rounded-2xl bg-[#241f1a] text-left"
      aria-label={`Play trailer for ${title}`}
      onClick={() => setPlaying(true)}
    >
      {/* Official YouTube art, requested directly so the page does not proxy it. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`}
        alt=""
        width={480}
        height={360}
        className="absolute inset-0 h-full w-full object-cover"
      />
      <span className="absolute inset-0 flex items-center justify-center">
        <span className="inline-flex min-h-14 items-center gap-3 rounded-full border-2 border-[#f0b45a] bg-[#0e0d0b] px-5 py-3 text-base text-[#f6f1e7]">
          <svg viewBox="0 0 24 24" className="h-8 w-8" aria-hidden="true">
            <path fill="currentColor" d="M8 5v14l11-7z" />
          </svg>
          Play
        </span>
      </span>
    </button>
  );
}
