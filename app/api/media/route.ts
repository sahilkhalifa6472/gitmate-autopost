import { getConfig, getQueue } from "@/lib/data";
import { allowed, deny } from "@/lib/guard";

export const dynamic = "force-dynamic";

// Read-only: the Instagram video file URL of posted reels, so a reel whose Blob copy was
// already deleted can still be re-used (for example on YouTube). GET /api/media?ids=19,43
export async function GET(req: Request) {
  if (!(await allowed(req))) return deny();
  const ids = (new URL(req.url).searchParams.get("ids") || "").split(",").map(Number).filter(Boolean).slice(0, 50);
  const cfg = await getConfig();
  const token = cfg.ig_token || "";
  if (!token) return Response.json({ error: "no Instagram token" }, { status: 400 });
  const q = await getQueue();
  const out: Record<number, string | null> = {};
  for (const id of ids) {
    const it = q.find((i) => i.id === id);
    if (!it?.media_id) { out[id] = null; continue; }
    try {
      const r = await fetch(`https://graph.instagram.com/v23.0/${it.media_id}?fields=media_url&access_token=${encodeURIComponent(token)}`, { cache: "no-store" });
      const b = await r.json();
      out[id] = b.media_url || null;
    } catch { out[id] = null; }
  }
  return Response.json({ media: out });
}
