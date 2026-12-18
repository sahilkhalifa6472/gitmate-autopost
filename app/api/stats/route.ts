import { allowed, deny } from "@/lib/guard";
import { statsSnapshot, statsView, Range, RANGE_H } from "@/lib/stats";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Phone app home: GET /api/stats?platform=all|ig|yt&range=24h|48h|7d[&refresh=1]
// refresh=1 takes a new snapshot first when the last one is older than 10 minutes.
export async function GET(req: Request) {
  if (!(await allowed(req))) return deny();
  const u = new URL(req.url).searchParams;
  const platform = (["all", "ig", "yt"].includes(u.get("platform") || "") ? u.get("platform") : "all") as "all" | "ig" | "yt";
  const range = ((u.get("range") || "24h") in RANGE_H ? u.get("range") : "24h") as Range;
  let refreshed: unknown;
  if (u.get("refresh")) refreshed = await statsSnapshot({ minGapMs: 10 * 60e3 }).catch((e) => ({ error: String(e?.message || e) }));
  const limit = Math.max(1, Math.min(50, Number(u.get("limit")) || 20));
  return Response.json({ ...(await statsView(platform, range, limit)), refreshed });
}
