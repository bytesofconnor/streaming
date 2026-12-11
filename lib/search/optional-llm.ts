/**
 * Optional parse assist. Used only when OPENAI_API_KEY is set.
 * It may fill country, era, genre, and person slots the local parser missed.
 * It is not allowed to name a title. Search still runs on the verified catalog.
 */

type Hint = {
  countries?: string[];
  eras?: string[];
  genres?: string[];
  people?: string[];
};

export async function optionalHints(query: string): Promise<Hint | null> {
  const key = process.env.OPENAI_API_KEY;
  if (!key || !query.trim()) return null;
  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        authorization: `Bearer ${key}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        temperature: 0,
        messages: [{
          role: "user",
          content: [
            "Turn this watch-guide search into JSON.",
            "Keys: countries (country names), eras (short era names), genres, people (real person names the user named).",
            "Do not include film titles. Use an empty array when unsure.",
            query,
          ].join("\n"),
        }],
      }),
      signal: AbortSignal.timeout(2500),
    });
    if (!response.ok) return null;
    const payload = await response.json() as { choices?: { message?: { content?: string } }[] };
    const content = payload.choices?.[0]?.message?.content || "";
    const start = content.indexOf("{");
    const end = content.lastIndexOf("}");
    if (start < 0 || end < start) return null;
    const parsed = JSON.parse(content.slice(start, end + 1)) as Hint;
    return {
      countries: arrayOf(parsed.countries),
      eras: arrayOf(parsed.eras),
      genres: arrayOf(parsed.genres),
      people: arrayOf(parsed.people),
    };
  } catch {
    return null;
  }
}

function arrayOf(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0).slice(0, 4);
}
