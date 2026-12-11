import boundsDoc from "@/data/timeline/bounds.json";
import { posterSource } from "@/lib/artwork/display";
import { filmMatch, getGraph, storedArtwork } from "@/lib/data/store";
import { bandFor } from "./bands";
import { packLanes } from "./layout";
import type { TimelineEra, TimelinePoster } from "./types";

type Bound = { id: string; start: number; end: number; parent: string | null };

export type TimelineModel = {
  todayYear: number;
  eras: TimelineEra[];
  laneCount: number;
};

export function timelineModel(): TimelineModel {
  const graph = getGraph();
  const bounds = new Map<string, Bound>(boundsDoc.eras.map((era) => [era.id, era]));
  const names = new Map(graph.eras.map((era) => [era.id, era.name]));
  const visible = new Set(
    graph.eras
      .filter((era) => (graph.coverage.perEra?.[era.id] || 0) > 0 && bounds.has(era.id))
      .map((era) => era.id),
  );
  const titles = new Map(graph.titles.map((title) => [title.id, title]));
  const direct = new Map<string, Set<string>>();
  for (const tag of graph.eraTags) {
    const ids = direct.get(tag.eraId) ?? new Set<string>();
    ids.add(tag.titleId);
    direct.set(tag.eraId, ids);
  }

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
    const films = [...(direct.get(id) ?? [])]
      .map((filmId) => titles.get(filmId))
      .filter((film) => film != null)
      .sort((a, b) => (filmMatch(b.id)?.imdb || 0) - (filmMatch(a.id)?.imdb || 0));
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
      count: graph.coverage.perEra?.[id] || 0,
      band: bandFor(id, (eraId) => bounds.get(eraId)?.parent ?? null),
      posters,
    });
  }

  const lanes = packLanes(drafted);
  let laneCount = 0;
  for (const era of drafted) {
    era.lane = lanes.get(era.id) ?? 0;
    laneCount = Math.max(laneCount, era.lane + 1);
  }
  drafted.sort((a, b) => a.start - b.start || a.end - b.end || a.name.localeCompare(b.name));
  return { todayYear: graph.todayYear, eras: drafted, laneCount };
}
