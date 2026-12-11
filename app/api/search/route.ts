import { connection } from "next/server";
import type { NextRequest } from "next/server";
import { search } from "@/lib/search/engine";
import { liveSources } from "@/lib/search/live";
import { optionalHints } from "@/lib/search/optional-llm";

export async function GET(request: NextRequest) {
  await connection();
  const query = request.nextUrl.searchParams.get("q") || "";
  try {
    let result = await search(query, liveSources());
    if (result.hits.length === 0 && process.env.OPENAI_API_KEY) {
      const hints = await optionalHints(query);
      const country = hints?.countries?.[0];
      if (country && !query.toLowerCase().includes(country.toLowerCase())) {
        result = await search(`${query} set in ${country}`, liveSources());
      }
    }
    return Response.json(result);
  } catch {
    return Response.json({ query, groups: [], hits: [], error: "Search didn't respond." }, { status: 200 });
  }
}
