import { TrailerPlayer } from "@/components/title/TrailerPlayer";
import { trailerForSlug, trailerSearchUrl } from "@/lib/trailers";

export function TrailerSection({
  slug,
  title,
  year,
  className = "",
}: {
  slug: string;
  title: string;
  year: number | null;
  className?: string;
}) {
  const trailer = trailerForSlug(slug);
  return (
    <section aria-labelledby="trailer-heading" className={className}>
      <h2 id="trailer-heading" className="font-[family-name:var(--font-fraunces)] text-2xl">
        Trailer
      </h2>
      {trailer ? (
        <>
          <TrailerPlayer youtubeId={trailer.youtubeId} title={title} />
          <p className="mt-3 text-base">
            <a
              href={`https://www.youtube.com/watch?v=${trailer.youtubeId}`}
              className="underline decoration-[#f0b45a] underline-offset-4"
            >
              Open on YouTube
            </a>
          </p>
        </>
      ) : (
        <p className="mt-3 text-base">
          <a href={trailerSearchUrl(title, year)} className="underline decoration-[#f0b45a] underline-offset-4">
            Search trailer on YouTube
          </a>
        </p>
      )}
    </section>
  );
}
