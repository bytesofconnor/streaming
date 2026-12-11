import { notFound, permanentRedirect } from "next/navigation";
import { listVerified, lookupTitle } from "@/lib/title/catalog";

export function generateStaticParams() {
  const params: { type: string; slug: string }[] = [];
  for (const title of listVerified()) {
    const type = title.kind === "show" ? "show" : "movie";
    params.push({ type, slug: title.slug });
    if (title.vseeSlug && title.vseeSlug !== title.slug) params.push({ type, slug: title.vseeSlug });
  }
  return params;
}

export default async function Page({ params }: { params: Promise<{ type: string; slug: string }> }) {
  const { type, slug } = await params;
  const found = lookupTitle(slug);
  if (found) permanentRedirect(found.title.path);
  if (type === "show") permanentRedirect(`/show/${slug}`);
  if (type === "movie") permanentRedirect(`/film/${slug}`);
  notFound();
}
