import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { TitleScreen } from "@/components/title/TitleScreen";
import { listVerified, lookupTitle } from "@/lib/title/catalog";
import { titleView, viewFromCatalog } from "@/lib/title/view";
import { vseeSlow, type TitleDetail } from "@/lib/vsee";

export function staticTitleParams(kind: "film" | "show") {
  const slugs = listVerified().filter((title) => title.kind === kind).map((title) => title.slug);
  return slugs.map((slug) => ({ slug }));
}

export async function titleMetadata(kind: "film" | "show", slug: string): Promise<Metadata> {
  const found = lookupTitle(slug);
  if (!found || found.title.kind !== kind) {
    return { title: kind === "show" ? "Show" : "Film" };
  }
  const view = titleView(found.title);
  const description = view.synopsis?.text || `How to watch ${view.heading} on vSeeBox.`;
  const image = view.poster?.url || view.backdrop?.url;
  return {
    title: view.heading,
    description,
    openGraph: {
      title: view.heading,
      description,
      type: kind === "show" ? "video.tv_show" : "video.movie",
      images: image ? [{ url: image }] : undefined,
    },
  };
}

export async function TitleKindPage({ kind, slug }: { kind: "film" | "show"; slug: string }) {
  const found = lookupTitle(slug);
  if (found) {
    if (!found.canonical || found.title.kind !== kind) permanentRedirect(found.title.path);
    return <TitleScreen view={titleView(found.title)} />;
  }
  if (/^Q\d+$/i.test(slug) || /^tt\d+$/i.test(slug)) notFound();
  let payload: TitleDetail | null = null;
  try {
    payload = await vseeSlow<TitleDetail>(`titles/${kind === "show" ? "show" : "movie"}/${encodeURIComponent(slug)}`);
  } catch {
    payload = null;
  }
  const view = payload ? viewFromCatalog(payload) : null;
  if (!view) notFound();
  if (view.kind !== kind) permanentRedirect(view.path);
  return <TitleScreen view={view} />;
}
