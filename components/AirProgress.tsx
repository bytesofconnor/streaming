import { minutesLeft, progressPercent } from "@/lib/live-guide";

export function AirProgress({ start, end, now, label }: { start: string; end: string; now: string; label: string }) {
  const percent = progressPercent(start, end, now);
  const left = minutesLeft(start, end, now);
  if (percent === null || left === null) return null;
  const text = left === 1 ? "1 minute left" : `${left} minutes left`;
  const short = left === 1 ? "1 min left" : `${left} min left`;
  return (
    <div className="mt-3">
      <div
        className="relative h-2.5 overflow-hidden rounded-full bg-[#2e2a24]"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={text}
        aria-label={`${label}: ${text}`}
      >
        <div className="absolute top-0 bottom-0 left-0 bg-[#f0b45a]" style={{ width: `${percent}%` }} />
      </div>
      <p className="mt-2 text-base text-[#d7c4a3]">{short}</p>
    </div>
  );
}
