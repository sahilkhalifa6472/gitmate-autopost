import { NextRequest } from "next/server";
import { allRepos, saveRepo } from "@/lib/db";
import { refreshRepo, revalidateAll } from "@/lib/build";
import { safeEqual } from "@/lib/auth";
import { importReels } from "@/lib/reels";
export const maxDuration = 60;
// Daily: refresh GitHub numbers for the 40 listings synced longest ago (Vercel cron sends the CRON_SECRET bearer)
export async function GET(req: NextRequest) {
  const want = process.env.CRON_SECRET || "";
  const got = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "") || req.nextUrl.searchParams.get("key") || "";
  if (want.length < 8 || !safeEqual(got, want)) return Response.json({ error: "no" }, { status: 401 });
  // new reels posted since yesterday get their listing first (GitHub allows few calls without a token)
  const reels = await importReels(3).catch((e) => ({ error: e.message }));
  const list = (await allRepos()).filter((r) => r.status !== "hidden").sort((a, b) => (a.ghAt || "").localeCompare(b.ghAt || "")).slice(0, 40);
  let ok = 0; const fails: string[] = [];
  for (const r of list) { try { await saveRepo(await refreshRepo(r)); ok++; } catch (e: any) { fails.push(r.slug + ": " + e.message); } }
  revalidateAll();
  return Response.json({ ok, fails, reels });
}
