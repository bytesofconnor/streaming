import fs from "fs";
import path from "path";
import { posterSource } from "../artwork/display.ts";
import { filmMatch, getGraph, onBoxTitlesForEra, storedArtwork } from "../data/store.ts";
import { bandFor } from "./bands.ts";
import { packLanes } from "./layout.ts";
import type { TimelineEra, TimelinePoster } from "./types.ts";

type Bound = { id: string; start: number; end: number; parent: string | null };

const boundsDoc = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), "data/timeline/bounds.json"), "utf8"),
) as { eras: Bound[] };

export type TimelineModel = {
  todayYear: number;
  eras: TimelineEra[];
  laneCount: number;
};

export function timelineModel(): TimelineModel {
  const graph = getGraph();
  const bounds = new Map<string, Bound>(boundsDoc.eras.map((era) => [era.id, era]));
  const names = new Map(graph.eras.map((era) => [era.id, era.name]));
  const onBox = new Map(graph.eras.map((era) => [era.id, onBoxTitlesForEra(era.id)]));
  const visible = new Set(
    graph.eras
      .filter((era) => (onBox.get(era.id)?.length || 0) > 0 && bounds.has(era.id))
      .map((era) => era.id),
  );
  function depthOf(id: string) {
    let depth = 0;
    let parent = bounds.get(id)?.parent ?? null;
    let guard = 0;
    while (parent && guard < 8) {
      if (visible.has(parent)) depth += 1;
      parent = bounds.get(parent)?.parent ?? null;
      guard += 1;
    }
    return depth;
  }

  const drafted: TimelineEra[] = [];
  for (const id of visible) {
    const bound = bounds.get(id);
    if (!bound) continue;
    const films = [...(onBox.get(id) ?? [])].sort(
      (a, b) => (filmMatch(b.id)?.imdb || 0) - (filmMatch(a.id)?.imdb || 0),
    );
    const posters: TimelinePoster[] = [];
    for (const film of films) {
      if (posters.length >= 8) break;
      const source = posterSource(storedArtwork(film.id).poster);
      if (!source) continue;
      const match = filmMatch(film.id);
      const href = match?.onVsee && match.slug && match.type ? `/title/${match.type}/${match.slug}` : `/history/${id}`;
      posters.push({ title: film.title, href, src: source.src, kind: source.kind });
    }
    drafted.push({
      id,
      name: names.get(id) || id,
      start: bound.start,
      end: bound.end,
      parentId: bound.parent,
      depth: depthOf(id),
      lane: 0,
      count: films.length,
      band: bandFor(id, (eraId) => bounds.get(eraId)?.parent ?? null),
      posters,
    });
  }

  const byBand = new Map<string, TimelineEra[]>();
  for (const era of drafted) {
    const list = byBand.get(era.band) ?? [];
    list.push(era);
    byBand.set(era.band, list);
  }
  let laneCount = 0;
  for (const members of byBand.values()) {
    const lanes = packLanes(members.map((era) => ({ ...era, depth: 0 })));
    for (const era of members) {
      era.lane = lanes.get(era.id) ?? 0;
      laneCount = Math.max(laneCount, era.lane + 1);
    }
  }
  drafted.sort((a, b) => a.start - b.start || a.end - b.end || a.name.localeCompare(b.name));
  return { todayYear: graph.todayYear, eras: drafted, laneCount };
}
