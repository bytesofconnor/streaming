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
