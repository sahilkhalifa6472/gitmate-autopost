import { getConfig, getQueue } from "@/lib/data";
import { allowed, deny } from "@/lib/guard";
import { mediaUrl, postTokenFor } from "@/lib/ig";

export const dynamic = "force-dynamic";

// Read-only: the Instagram video file URL of posted reels, so a reel whose Blob copy was
// already deleted can still be re-used (for example on YouTube). GET /api/media?ids=19,43
export async function GET(req: Request) {
  if (!(await allowed(req))) return deny();
  const ids = (new URL(req.url).searchParams.get("ids") || "").split(",").map(Number).filter(Boolean).slice(0, 50);
  const cfg = await getConfig();
  // Same token posting uses (the newest of reply_token / ig_token), so a dead IGAA token is skipped.
  const token = postTokenFor(cfg);
  if (!token) return Response.json({ error: "no Instagram token" }, { status: 400 });
  const q = await getQueue();
  const out: Record<number, string | null> = {};
  for (const id of ids) {
    const it = q.find((i) => i.id === id);
    if (!it?.media_id) { out[id] = null; continue; }
    out[id] = (await mediaUrl(it.media_id, token)) || null;
  }
  return Response.json({ media: out });
}
