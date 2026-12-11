import Link from "next/link";
import { Suspense } from "react";
import { PosterArt } from "@/components/Artwork";
import { artworkFor } from "@/lib/artwork/resolve";
import { vseeSlow, type TitleDetail } from "@/lib/vsee";

const RANK = ["4k", "2160p", "1080p", "hd", "hdrip", "720p", "sd", "ts", "cam"];

function rank(value?: string | null) {
  const key = (value || "").toLowerCase();
  const index = RANK.findIndex((item) => key.includes(item));
  return index === -1 ? RANK.length : index;
}

export default function TitlePage({ params }: { params: Promise<{ type: string; slug: string }> }) {
  return (
    <Suspense fallback={<p className="text-lg text-[#d7c4a3]">Opening the title…</p>}>
      <TitleBody params={params} />
    </Suspense>
  );
}

async function TitleBody({ params }: { params: Promise<{ type: string; slug: string }> }) {
  const { type, slug } = await params;
  if (type !== "movie" && type !== "show") {
    return <p>Unknown title.</p>;
  }
  let title: TitleDetail | null = null;
  try {
    title = await vseeSlow<TitleDetail>(`titles/${type}/${slug}`);
  } catch {
    title = null;
  }
  if (!title) return <p className="text-sm text-[#b4a898]">That title didn’t load.</p>;
  const apps = [...(title.available_on || [])].sort((a, b) => rank(a.quality) - rank(b.quality));
  const best = apps[0];
  const phrase = title.year ? `${title.title} ${title.year}` : title.title;
  const imdb = title.links?.imdb?.match(/tt\d+/)?.[0] || null;
  const art = await artworkFor({ livePoster: title.poster, imdbId: imdb });
  return (
    <article>
      <div className="flex gap-4">
        <div className="w-28 shrink-0">
          <PosterArt artwork={art.poster} backdrop={art.backdrop} title={title.title} sizes="112px" />
          {art.poster ? <p className="mt-1 text-[10px] text-[#b4a898]">{art.poster.source} · {art.poster.sourceField}{art.poster.license ? ` · ${art.poster.license}` : ""}</p> : null}
        </div>
        <div>
          <h1 className="font-[family-name:var(--font-fraunces)] text-3xl leading-tight">{title.title}</h1>
          <p className="mt-1 text-sm text-[#b4a898]">
            {[title.year, title.rated, title.runtime_minutes ? `${title.runtime_minutes} min` : "", title.scores?.imdb ? `IMDb ${title.scores.imdb}` : "", title.scores?.rotten_tomatoes ? `RT ${title.scores.rotten_tomatoes}` : ""]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {title.genres?.length ? <p className="mt-1 text-sm text-[#b4a898]">{title.genres.join(", ")}</p> : null}
        </div>
      </div>
      {title.overview ? <p className="mt-4 text-sm leading-relaxed text-[#f6f1e7]">{title.overview}</p> : null}
      {title.cast?.length ? <p className="mt-3 text-sm text-[#b4a898]">{title.cast.slice(0, 8).join(", ")}</p> : null}
      <section className="mt-5 rounded-3xl border border-[#2e2a24] bg-[#191714] p-4">
        <p className="text-[11px] tracking-[0.16em] text-[#f0b45a] uppercase">On the box</p>
        {best ? (
          <>
            <p className="mt-1 font-[family-name:var(--font-fraunces)] text-2xl">{best.name}</p>
            <p className="text-sm text-[#b4a898]">{best.quality}</p>
            <ol className="mt-3 space-y-1 text-sm">
              <li>1. Open {best.name}</li>
              <li>2. Search, or hold the remote’s voice button</li>
              <li>3. Say “{phrase}”</li>
            </ol>
          </>
        ) : (
          <p className="mt-2 text-sm">No vSeeBox app was listed for this title.</p>
        )}
        {apps.length > 1 ? (
          <ul className="mt-3 text-sm text-[#b4a898]">
            {apps.map((app) => (
              <li key={app.key}>{app.name} · {app.quality}</li>
            ))}
          </ul>
        ) : null}
      </section>
      <Link href={`/ask?q=${encodeURIComponent(title.title)}`} className="mt-4 inline-block text-sm text-[#f0b45a]">
        Search this title
      </Link>
    </article>
  );
}
