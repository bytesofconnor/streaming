import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { PersonScreen } from "@/components/people/PersonScreen";
import { directorChoices, getPerson } from "@/lib/people/directory";

export function generateStaticParams() {
  return directorChoices().map((director) => ({ slug: director.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const person = getPerson(slug);
  if (!person) return { title: "Person" };
  const description = person.wikipedia?.extract || `${person.name} on vSeeBox.`;
  const image = person.portrait?.url;
  return {
    title: person.name,
    description,
    openGraph: {
      title: person.name,
      description,
      images: image ? [{ url: image }] : undefined,
    },
  };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const person = getPerson(slug);
  if (!person) notFound();
  if (person.slug !== slug) permanentRedirect(person.path);
  return <PersonScreen person={person} />;
}
