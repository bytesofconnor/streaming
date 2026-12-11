import Link from "next/link";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { TitleCard } from "@/components/title/TitleCard";
import type { PersonPage } from "@/lib/people/directory";
import { Portrait } from "./Portrait";

export function PersonScreen({ person }: { person: PersonPage }) {
  const crumbs = person.director
    ? [
        { href: "/", label: "Home" },
        { href: "/directors", label: "Directors" },
        { label: person.name },
      ]
    : [
        { href: "/", label: "Home" },
        { label: person.name },
      ];
  const groups = new Map<string, typeof person.films>();
  for (const film of person.films) {
    const key = film.year ? String(film.year) : "";
    const list = groups.get(key) || [];
    list.push(film);
    groups.set(key, list);
  }
  const awardBodies = new Map<string, typeof person.awards>();
  for (const award of person.awards) {
    const list = awardBodies.get(award.bodyName) || [];
    list.push(award);
    awardBodies.set(award.bodyName, list);
  }
  return (
    <article>
      <Breadcrumbs items={crumbs} />
      <header className="grid gap-4 sm:grid-cols-[220px_1fr] sm:items-start">
        <div className="max-w-[220px]">
          <Portrait portrait={person.portrait} name={person.name} />
        </div>
        <div>
          <h1 className="font-[family-name:var(--font-fraunces)] text-4xl leading-tight sm:text-5xl">{person.name}</h1>
          <p className="mt-2 text-base text-[#d7c4a3]">
            {person.filmCount} {person.filmCount === 1 ? "title" : "titles"} on vSeeBox
          </p>
          {person.countries.length ? (
            <p className="mt-2 text-base">
              {person.countries.map((country, index) => (
                <span key={`${country.name}-${index}`}>
                  {index > 0 ? ", " : ""}
                  {country.href ? (
                    <Link href={country.href} className="underline decoration-[#f0b45a] underline-offset-4">
                      {country.name}
                    </Link>
                  ) : (
                    country.name
                  )}
                </span>
              ))}
            </p>
          ) : null}
        </div>
      </header>
      {person.wikipedia ? (
        <section className="mt-6">
          <p className="text-base leading-relaxed">{person.wikipedia.extract}</p>
          <p className="mt-2 text-base text-[#d7c4a3]">
            <a href={person.wikipedia.url} className="underline decoration-[#f0b45a] underline-offset-4">
              English Wikipedia
            </a>
            {person.wikipedia.license ? ` · ${person.wikipedia.license}` : ""}
          </p>
        </section>
      ) : null}
      <section className="mt-8">
        <h2 className="font-[family-name:var(--font-fraunces)] text-2xl">{person.director ? "Filmography" : "On vSeeBox"}</h2>
        <div className="mt-4 space-y-6">
          {[...groups.entries()].map(([year, films]) => (
            <div key={year || "undated"}>
              {year ? <h3 className="text-xl">{year}</h3> : null}
              <div className="mt-3 flex gap-4 overflow-x-auto py-2">
                {films.map((film) => (
                  <div key={film.card.id}>
                    <TitleCard card={film.card} />
                    {film.role ? <p className="mt-1 text-base text-[#d7c4a3]">{film.role}</p> : null}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
      {person.awards.length ? (
        <section className="mt-8">
          <h2 className="font-[family-name:var(--font-fraunces)] text-2xl">Awards</h2>
          <div className="mt-3 space-y-4">
            {[...awardBodies.entries()].map(([body, items]) => (
              <div key={body}>
                <h3 className="text-xl">
                  <Link href={items[0]?.href.split("&")[0] || "/awards"} className="underline decoration-[#f0b45a] underline-offset-4">
                    {body}
                  </Link>
                </h3>
                <ul className="mt-1 space-y-1 text-base">
                  {items.map((item) => (
                    <li key={item.id}>
                      <Link href={item.filmHref} className="underline decoration-[#f0b45a] underline-offset-4">
                        {item.film}
                      </Link>
                      {" · "}
                      <Link href={item.href} className="underline decoration-[#f0b45a] underline-offset-4">
                        {item.year}
                      </Link>
                      {` · ${item.category} · ${item.result}`}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      ) : null}
      {person.collaborators.length ? (
        <section className="mt-8">
          <h2 className="font-[family-name:var(--font-fraunces)] text-2xl">Frequent collaborators</h2>
          <ul className="mt-3 space-y-2 text-base">
            {person.collaborators.map((personLink) => (
              <li key={personLink.href}>
                <Link href={personLink.href} className="underline decoration-[#f0b45a] underline-offset-4">
                  {personLink.name}
                </Link>
                {` · ${personLink.count} films`}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {person.similar.length ? (
        <section className="mt-8">
          <h2 className="font-[family-name:var(--font-fraunces)] text-2xl">Directors you might like</h2>
          <ul className="mt-3 space-y-2 text-base">
            {person.similar.map((director) => (
              <li key={director.href}>
                <Link href={director.href} className="underline decoration-[#f0b45a] underline-offset-4">
                  {director.name}
                </Link>
                {` · ${director.reason}`}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </article>
  );
}
