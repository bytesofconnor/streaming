import { Timeline } from "@/components/Timeline";
import { timelineModel } from "@/lib/timeline/model";

export default function HistoryPage() {
  const timeline = timelineModel();
  return (
    <div>
      <h1 className="page-title">History</h1>
      <p className="lede">
        Films by the period they are set in. A tag is here only when a Wikipedia category or Wikidata statement says so.
      </p>
      <Timeline eras={timeline.eras} todayYear={timeline.todayYear} variant="full" />
    </div>
  );
}
