import Image from "next/image";
import Link from "next/link";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PosterArt } from "@/components/Artwork";
import { rasterUrl } from "@/lib/artwork/urls";
import type { Linked, RatingView, TitleView } from "@/lib/title/view";
import { TitleCard } from "./TitleCard";
import { TrailerSection } from "./TrailerSection";

function People({ label, people }: { label: string; people: Linked[] }) {
  if (people.length === 0) return null;
  return (
    <p className="mt-3 text-base leading-relaxed">
      <span className="text-[#d7c4a3]">{label} </span>
      {people.map((person, index) => (
        <span key={`${person.name}-${person.href || index}`}>
          {index > 0 ? ", " : ""}
          {person.href ? (
            <Link href={person.href} className="underline decoration-[#f0b45a] underline-offset-4">
              {person.name}
            </Link>
          ) : (
            person.name
          )}
        </span>
      ))}
    </p>
  );
}

function RatingLine({ label, figure }: { label: string; figure?: RatingView }) {
  if (!figure) return null;
  return (
    <li>
      {figure.url ? (
        <a href={figure.url} className="underline decoration-[#f0b45a] underline-offset-4">
          {label} {figure.value}
        </a>
      ) : (
        <span>
          {label} {figure.value}
        </span>
      )}
      {figure.votes ? ` · ${figure.votes}` : ""}
      {figure.source && !figure.url && figure.source.toLowerCase() !== label.toLowerCase() ? ` · ${figure.source}` : ""}
      {figure.date ? ` · ${figure.date}` : ""}
    </li>
  );
}

function Rail({ title, cards }: { title: string; cards: TitleView["card"][] }) {
  if (cards.length === 0) return null;
  return (
    <section className="mt-8">
      <h2 className="font-[family-name:var(--font-fraunces)] text-2xl">{title}</h2>
      <div className="-mx-4 mt-3 flex gap-4 overflow-x-auto px-4 py-2">
        {cards.map((card) => (
          <TitleCard key={card.id + card.path} card={card} />
        ))}
      </div>
    </section>
  );
}

export function TitleScreen({ view }: { view: TitleView }) {
  const parent = view.kind === "show" ? { href: "/shows", label: "Shows" } : { href: "/movies", label: "Movies" };
  const backdrop = rasterUrl(view.backdrop?.url);
  const facts = [
    view.year ? String(view.year) : "",
    view.runtimeMinutes ? `${view.runtimeMinutes} min` : "",
    view.releaseLabel || "",
    view.language || "",
  ].filter(Boolean);
  const hasRatings = view.ratings.imdb || view.ratings.rottenTomatoes || view.ratings.metacritic;
  return (
    <article>
      <Breadcrumbs items={[{ href: "/", label: "Home" }, parent, { label: view.title }]} />
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(20rem,36rem)] lg:items-start lg:gap-x-8">
      <header className="overflow-hidden rounded-3xl bg-[#0e0d0b] lg:col-start-1 lg:row-start-1">
        {backdrop ? (
          <div className="relative h-52 bg-[#241f1a] sm:h-72 lg:h-96">
            <Image src={backdrop} alt="" fill priority sizes="100vw" className="object-cover" />
          </div>
        ) : null}
        <div className="bg-[#0e0d0b] px-4 py-5 sm:px-6">
          <div className="flex items-start gap-4">
            <div className={`${backdrop ? "-mt-16" : ""} w-28 shrink-0 sm:w-44`}>
              <PosterArt artwork={view.poster} backdrop={view.backdrop} title={view.title} sizes="180px" />
            </div>
            <div className="min-w-0 pt-1">
              <h1 className="font-[family-name:var(--font-fraunces)] text-3xl leading-tight sm:text-5xl">{view.title}</h1>
              {facts.length ? (
                <p className="mt-2 flex flex-wrap gap-x-2 text-base text-[#d7c4a3]">
                  {facts.map((fact, index) => (
                    <span key={fact} className="whitespace-nowrap">{index > 0 ? `· ${fact}` : fact}</span>
                  ))}
                </p>
              ) : null}
              {view.quality ? <p className="mt-3 inline-block rounded-full bg-[#241f1a] px-3 py-1 text-base">{view.quality}</p> : null}
              {view.genres.length ? <p className="mt-3 text-base">{view.genres.join(", ")}</p> : null}
            </div>
          </div>
        </div>
      </header>

      {hasRatings ? (
        <ul className="mt-4 space-y-1 text-base lg:col-start-1 lg:row-start-2">
          <RatingLine label="IMDb" figure={view.ratings.imdb} />
          <RatingLine label="Rotten Tomatoes" figure={view.ratings.rottenTomatoes} />
          <RatingLine label="Metacritic" figure={view.ratings.metacritic} />
        </ul>
      ) : null}

      {view.watch ? (
        <section aria-labelledby="how-to-watch" className="mt-6 rounded-3xl border border-[#f0b45a] bg-[#191714] p-5 lg:col-start-1 lg:row-start-3">
          <h2 id="how-to-watch" className="text-base text-[#f0b45a]">
            How to watch
          </h2>
          <p className="mt-2 font-[family-name:var(--font-fraunces)] text-3xl leading-tight">{view.watch.appName}</p>
          {view.watch.quality ? <p className="mt-1 text-base text-[#d7c4a3]">{view.watch.quality}</p> : null}
          <p className="mt-3 text-xl leading-snug">Say “{view.watch.phrase}”</p>
          <ol className="mt-4 space-y-2 text-base">
            {view.watch.steps.map((step, index) => (
              <li key={step}>
                {index + 1}. {step}
              </li>
            ))}
          </ol>
          {view.watch.also.length ? (
            <ul className="mt-4 space-y-1 text-base text-[#d7c4a3]">
              {view.watch.also.map((app) => (
                <li key={`${app.name}-${app.quality || ""}`}>
                  {app.name}
                  {app.quality ? ` · ${app.quality}` : ""}
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      <TrailerSection
        slug={view.slug}
        title={view.title}
        year={view.year}
        className="mt-6 lg:col-start-2 lg:row-start-1 lg:row-span-3 lg:mt-0"
      />
      </div>

      <People label={view.directors.length > 1 ? "Directors" : "Director"} people={view.directors} />
      <People label={view.writers.length > 1 ? "Writers" : "Writer"} people={view.writers} />
      <People label="Cast" people={view.cast} />
      <People label="Set in" people={view.setIn} />
      <People label="Made in" people={view.madeIn} />
      <People label={view.eras.length > 1 ? "Eras" : "Era"} people={view.eras} />

      {view.awards.length ? (
        <section className="mt-8">
          <h2 className="font-[family-name:var(--font-fraunces)] text-2xl">Awards</h2>
          <div className="mt-3 space-y-4">
            {view.awards.map((group) => (
              <div key={group.bodyId}>
                <h3 className="text-xl">
                  <Link href={group.href} className="underline decoration-[#f0b45a] underline-offset-4">
                    {group.bodyName}
                  </Link>
                </h3>
                <ul className="mt-1 space-y-1 text-base">
                  {group.items.map((item) => (
                    <li key={`${item.href}-${item.category}-${item.result}`}>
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

      {view.basedOn ? (
        <p className="mt-6 text-base">
          <span className="text-[#d7c4a3]">Based on </span>
          {view.basedOn.href ? (
            <Link href={view.basedOn.href} className="underline decoration-[#f0b45a] underline-offset-4">
              {view.basedOn.name}
            </Link>
          ) : (
            view.basedOn.name
          )}
        </p>
      ) : null}
      {view.series ? (
        <p className="mt-2 text-base">
          <span className="text-[#d7c4a3]">Series </span>
          {view.series.href ? (
            <Link href={view.series.href} className="underline decoration-[#f0b45a] underline-offset-4">
              {view.series.name}
            </Link>
          ) : (
            view.series.name
          )}
        </p>
      ) : null}

      {view.synopsis ? (
        <section className="mt-8">
          <h2 className="font-[family-name:var(--font-fraunces)] text-2xl">Synopsis</h2>
          <p className="mt-3 text-base leading-relaxed">{view.synopsis.text}</p>
          <p className="mt-2 text-base text-[#d7c4a3]">
            {view.synopsis.url ? (
              <a href={view.synopsis.url} className="underline decoration-[#f0b45a] underline-offset-4">
                {view.synopsis.sourceName}
              </a>
            ) : (
              view.synopsis.sourceName
            )}
            {view.synopsis.license ? ` · ${view.synopsis.license}` : ""}
          </p>
        </section>
      ) : null}

      <Rail title="More from this director" cards={view.more.director} />
      <Rail title="Same era" cards={view.more.era} />
      <Rail title="Same country" cards={view.more.country} />
      <Rail title="Same award" cards={view.more.award} />

      {view.sources.length ? (
        <section className="mt-10">
          <h2 className="font-[family-name:var(--font-fraunces)] text-2xl">Sources</h2>
          <ul className="mt-3 space-y-2 text-base">
            {view.sources.map((source) => (
              <li key={source.href}>
                <a href={source.href} className="underline decoration-[#f0b45a] underline-offset-4">
                  {source.label}
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </article>
  );
}
