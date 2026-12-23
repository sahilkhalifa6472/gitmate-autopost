import { NextRequest } from "next/server";
import { analytics, RANGES, type Range } from "@/lib/an";
import { reelStats, REEL_RANGES, type ReelRange } from "@/lib/reelstats";
export const dynamic = "force-dynamic";
// ?range=today|7d|30d|90d (website)  or  ?reels=24h|48h|7d (Instagram + YouTube)
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams, r = q.get("reels"), w = q.get("range") || "";
  if (r) return Response.json(await reelStats((r in REEL_RANGES ? r : "7d") as ReelRange));
  return Response.json(await analytics((w in RANGES ? w : "7d") as Range));
}
