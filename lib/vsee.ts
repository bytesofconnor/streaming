import { cacheLife } from "next/cache";

const BASE = "https://watchonvseebox.com/api/v1/";

function assertPath(path: string) {
  if (path.includes("..") || path.startsWith("http")) {
    throw new Error("Blocked path");
  }
}

export async function vsee<T = unknown>(path: string): Promise<T> {
  "use cache";
  cacheLife("minutes");
  assertPath(path);
  const res = await fetch(BASE + path.replace(/^\//, ""), {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`${res.status} ${path}`);
  return (await res.json()) as T;
}

/** Slower-moving title, guide, and scoreboard calls. */
export async function vseeSlow<T = unknown>(path: string): Promise<T> {
  "use cache";
  cacheLife("hours");
  assertPath(path);
  const res = await fetch(BASE + path.replace(/^\//, ""), {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`${res.status} ${path}`);
  return (await res.json()) as T;
}

export type TitleCard = {
  type: "movie" | "show";
  slug: string;
  title: string;
  year?: number | null;
  poster?: string | null;
  quality?: string | null;
  genres?: string[];
  runtime_minutes?: number | null;
  scores?: { imdb?: number | null; rotten_tomatoes?: number | null; imdb_votes?: number | null };
  links?: { imdb?: string | null; page?: string | null };
};

export type TitleDetail = TitleCard & {
  overview?: string | null;
  release_date?: string | null;
  cast?: string[] | null;
  rated?: string | null;
  original_title?: string | null;
  available_on?: { key: string; name: string; quality?: string | null }[];
  networks?: string[] | null;
  upcoming_on_live_tv?: unknown;
};

export type LiveItem = {
  title?: string;
  start?: string;
  end?: string;
  description?: string;
  sports?: boolean;
  catalog_title?: { type?: string; slug?: string; url?: string } | null;
};

export type LiveChannel = {
  number: number;
  app?: string;
  app_name?: string;
  name: string;
  slug: string;
  category?: string;
};

export type LiveRow = {
  channel: LiveChannel;
  on_now?: LiveItem | null;
  next?: LiveItem | null;
  schedule?: (LiveItem & { match?: boolean })[];
};

type ListResponse<T> = { results?: T[]; data?: T[]; titles?: T[] };

export function listOf<T>(payload: ListResponse<T> | T[]): T[] {
  if (Array.isArray(payload)) return payload;
  return payload.results || payload.data || payload.titles || [];
}
