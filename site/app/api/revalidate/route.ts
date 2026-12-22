import { NextRequest } from "next/server";
import { safeEqual } from "@/lib/auth";
import { revalidateAll } from "@/lib/build";
// Called by scripts/sync.ts (GitHub Actions) after it saved new listings, numbers or images:
// clears the cached pages so the next visit shows them. Nothing else runs here.
export async function POST(req: NextRequest) {
  const want = process.env.CRON_SECRET || "";
  const got = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (want.length < 8 || !safeEqual(got, want)) return Response.json({ error: "no" }, { status: 401 });
  revalidateAll();
  return Response.json({ ok: true });
}
