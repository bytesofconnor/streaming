export type BarPlace = {
  beside: boolean;
  side: "start" | "end";
  t0: number;
  span: number;
  bar: number;
};

/**
 * A short era keeps its label beside the bar. The whole control stays inside the track
 * so a label at either edge is not clipped.
 */
export function placeBar(startT: number, endT: number, labelPx: number, trackPx: number): BarPlace {
  const t0 = Math.max(0, Math.min(startT, endT));
  const span = Math.max(0, Math.min(1, Math.max(startT, endT)) - t0);
  const track = Math.max(trackPx, 1);
  const need = labelPx / track;
  const beside = span + 8 / track < need;
  if (!beside) {
    return { beside: false, side: "start", t0, span: Math.max(span, 0.008), bar: 1 };
  }
  const box = Math.min(0.92, need + 16 / track);
  const side: "start" | "end" = t0 + box > 0.985 ? "end" : "start";
  const visualStart = side === "end" ? t0 + span - box : t0;
  const clamped = Math.max(0, Math.min(visualStart, 1 - box));
  const stem = Math.min(0.38, Math.max(0.12, span / box));
  return { beside: true, side, t0: clamped, span: box, bar: stem };
}
