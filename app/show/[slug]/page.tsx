import { titleMetadata, TitleKindPage, staticTitleParams } from "@/components/title/kind-page";

export async function generateStaticParams() {
  return staticTitleParams("show");
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return titleMetadata("show", slug);
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <TitleKindPage kind="show" slug={slug} />;
}
