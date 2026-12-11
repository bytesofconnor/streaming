import { titleMetadata, TitleKindPage, staticTitleParams } from "@/components/title/kind-page";

export async function generateStaticParams() {
  return staticTitleParams("film");
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return titleMetadata("film", slug);
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <TitleKindPage kind="film" slug={slug} />;
}
