export type TimelinePoster = {
  title: string;
  href: string;
  src: string;
  kind: "raster" | "svg" | "img";
};

export type TimelineEra = {
  id: string;
  name: string;
  start: number;
  end: number;
  parentId: string | null;
  depth: number;
  lane: number;
  count: number;
  band: string;
  posters: TimelinePoster[];
};
