import { NextRequest } from "next/server";
import { allRepos, saveRepo } from "@/lib/db";
import { refreshRepo, revalidateAll } from "@/lib/build";
import { safeEqual } from "@/lib/auth";
import { importReels } from "@/lib/reels";
import { k } from "@/lib/format";
import type { Repo } from "@/lib/types";
export const maxDuration = 60;
// GitHub numbers as the pages show them (12.3k, not 12,345), so a few new stars don't rebuild the whole site
const shown = (r: Repo) => {
  const g = r.gh; if (!g) return "";
  const { pushedAt, weeks, ...rest } = g;
  return JSON.stringify([Object.fromEntries(Object.entries(rest).map(([key, v]) => [key, typeof v === "number" ? k(v) : v])), (pushedAt || "").slice(0, 10), weeks || []]);
};
// Daily: refresh GitHub numbers for the 40 listings synced longest ago (Vercel cron sends the CRON_SECRET bearer)
export async function GET(req: NextRequest) {
  const want = process.env.CRON_SECRET || "";
  const got = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "") || req.nextUrl.searchParams.get("key") || "";
  if (want.length < 8 || !safeEqual(got, want)) return Response.json({ error: "no" }, { status: 401 });
  // new reels posted since yesterday get their listing first (GitHub allows few calls without a token)
  const reels = await importReels(3).catch((e) => ({ error: e.message }));
  const list = (await allRepos()).filter((r) => r.status !== "hidden").sort((a, b) => (a.ghAt || "").localeCompare(b.ghAt || "")).slice(0, 40);
  let ok = 0, changed = 0; const fails: string[] = [];
  for (const r of list) {
    try { const n = await refreshRepo(r); await saveRepo(n); ok++; if (shown(n) !== shown(r)) changed++; }
    catch (e: any) { fails.push(r.slug + ": " + e.message); }
  }
  // pages are cached for a day: rebuild them only when something people can see has changed
  const reelsChanged = "updated" in reels && (reels.added > 0 || reels.updated > 0);
  if (changed || reelsChanged) revalidateAll();
  return Response.json({ ok, changed, fails, reels, revalidated: !!(changed || reelsChanged) });
}
