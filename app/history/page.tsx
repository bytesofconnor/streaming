import { Suspense } from "react";
import { Timeline } from "@/components/Timeline";
import { timelineModel } from "@/lib/timeline/model";
import { parseYear, parseZoom } from "@/lib/timeline/query";
import type { ZoomName } from "@/lib/timeline/scale";

export default function HistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ zoom?: string; at?: string; era?: string }>;
}) {
  return (
    <Suspense fallback={<p className="text-lg text-[#d7c4a3]">Loading the timeline…</p>}>
      <HistoryBody searchParams={searchParams} />
    </Suspense>
  );
}

async function HistoryBody({
  searchParams,
}: {
  searchParams: Promise<{ zoom?: string; at?: string; era?: string }>;
}) {
  const params = await searchParams;
  const timeline = timelineModel();
  let zoom: ZoomName = parseZoom(params.zoom);
  if (!params.zoom && params.era) {
    const era = timeline.eras.find((item) => item.id === params.era);
    if (era && era.depth >= 2) zoom = "decades";
    else if (era && era.depth === 1) zoom = "centuries";
  }
  return (
    <div>
      <h1 className="page-title">History</h1>
      <p className="lede">
        Films by the period they are set in. A tag is here only when a Wikipedia category or Wikidata statement says so.
      </p>
      <Timeline
        eras={timeline.eras}
        todayYear={timeline.todayYear}
        variant="full"
        initialZoom={zoom}
        initialAt={params.at ? parseYear(params.at, timeline.todayYear) : null}
        initialEra={params.era ?? null}
      />
    </div>
  );
}
