/** Rows whose drawn boxes do not overlap. A one-pixel gap keeps neighboring targets apart. */
export function packByInterval<T extends { t0: number; span: number }>(items: T[], gap = 0): T[][] {
  const sorted = [...items].sort((a, b) => a.t0 - b.t0 || a.span - b.span);
  const rows: { end: number; items: T[] }[] = [];
  for (const item of sorted) {
    const start = item.t0;
    const end = item.t0 + item.span;
    let row = rows.find((candidate) => candidate.end + gap <= start);
    if (!row) {
      row = { end, items: [] };
      rows.push(row);
    } else {
      row.end = end;
    }
    row.items.push(item);
  }
  return rows.map((row) => row.items);
}

export function packLanes<T extends { id: string; start: number; end: number; depth: number }>(eras: T[]) {
  const byDepth = new Map<number, T[]>();
  for (const era of eras) {
    const list = byDepth.get(era.depth) ?? [];
    list.push(era);
    byDepth.set(era.depth, list);
  }
  const assigned = new Map<string, number>();
  let offset = 0;
  for (const depth of [...byDepth.keys()].sort((a, b) => a - b)) {
    const sorted = [...(byDepth.get(depth) ?? [])].sort((a, b) => a.start - b.start || a.end - b.end);
    const ends: number[] = [];
    for (const era of sorted) {
      let lane = ends.findIndex((end) => end <= era.start);
      if (lane === -1) {
        lane = ends.length;
        ends.push(era.end);
      } else {
        ends[lane] = era.end;
      }
      assigned.set(era.id, offset + lane);
    }
    offset += Math.max(ends.length, 1);
  }
  return assigned;
}
