import { loadScoreboard } from "@/lib/scores";

export async function GET() {
  try {
    return Response.json(await loadScoreboard());
  } catch {
    return Response.json({ ok: false, events: [], crests: [] });
  }
}
