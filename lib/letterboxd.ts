/**
 * Letterboxd seam. Nothing in the app reads a diary, RSS feed, or CSV.
 * A later Convex sync can implement this interface.
 */
export type LetterboxdSync = {
  configured: boolean;
  films: () => Promise<{ imdbId: string | null; title: string; year: number | null }[]>;
};

export const letterboxd: LetterboxdSync = {
  configured: false,
  async films() {
    return [];
  },
};
