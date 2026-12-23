// The latest SAIL events from Luma, as JSON, for the pages to show events published after the
// site was built. Only on Vercel (see next.config.ts). Vercel keeps each answer for ten minutes,
// so Luma, which turns away frequent requests, is asked at most every ten minutes or so.
import { fetchSailEvents } from "@/lib/luma";

export const dynamic = "force-dynamic";

// Any website may read it: the copy of the site on GitHub Pages asks for it too
const cors = { "Access-Control-Allow-Origin": "*" };

export async function GET() {
  try {
    const file = await fetchSailEvents({ descriptions: "upcoming" });
    return Response.json(file, {
      headers: { ...cors, "X-Robots-Tag": "noindex", "Cache-Control": "public, max-age=300, s-maxage=600, stale-while-revalidate=3600" },
    });
  } catch (err) {
    console.error("[events] Luma unreachable:", err);
    return Response.json({ error: "Luma is unreachable" }, { status: 502, headers: { ...cors, "X-Robots-Tag": "noindex", "Cache-Control": "no-store" } });
  }
}
