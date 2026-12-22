import { tick } from "@/lib/engine";
import { runAutoReply } from "@/lib/autoreply";
import { hasCronSecret } from "@/lib/auth";
import { leadTick } from "@/lib/salesai";
import { siteOrdersTick } from "@/lib/orders";
import { ytThumbTick, ytTick } from "@/lib/youtube";
import { ytCommentTick } from "@/lib/ytcomments";
import { statsSnapshot } from "@/lib/stats";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Called every 5 min by cron-job.org (…/api/cron?key=CRON_SECRET) and once a day by Vercel Cron.
export async function GET(req: Request) {
  if (!hasCronSecret(req)) return Response.json({ error: "unauthorized" }, { status: 401 });
  const t0 = Date.now();
  const post = await tick({ source: "cron" });
  // less urgent parts run every second call (every 10 min) to save database reads
  const slow = Math.floor(t0 / 300e3) % 2 === 0 || !!req.headers.get("x-vercel-cron-schedule") || new URL(req.url).searchParams.has("all");
  const later = { skipped: "next run" };
  const autoreply = await runAutoReply().catch((e) => ({ ok: false, error: String(e?.message || e) }));
  const site_orders = !slow ? later : await siteOrdersTick().catch((e) => ({ error: String(e?.message || e) }));
  const sales = Date.now() - t0 < 25e3 ? await leadTick({ until: t0 + 50e3 }).catch((e) => ({ error: String(e?.message || e) })) : { skipped: "no time" };
  const youtube = !slow ? later : await ytTick().catch((e) => ({ error: String(e?.message || e) }));
  // views history for the phone app (once an hour)
  const stats = Date.now() - t0 < 30e3 ? await statsSnapshot().catch((e) => ({ error: String(e?.message || e) })) : { skipped: "no time" };
  const yt_comments = !slow ? later : Date.now() - t0 < 35e3 ? await ytCommentTick({ until: t0 + 52e3 }).catch((e) => ({ error: String(e?.message || e) })) : { skipped: "no time" };
  const yt_thumbs = !slow ? later : Date.now() - t0 < 45e3 ? await ytThumbTick(2).catch((e) => ({ error: String(e?.message || e) })) : { skipped: "no time" };
  return Response.json({ ...post, autoreply, site_orders, sales, youtube, stats, yt_comments, yt_thumbs });
}
