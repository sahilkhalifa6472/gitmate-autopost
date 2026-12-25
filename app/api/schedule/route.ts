import { allowed, deny } from "@/lib/guard";
import { getConfig, getPlans, getQueue } from "@/lib/data";
import { getHist, getMeta } from "@/lib/stats";
import { CAROUSEL_DEFAULT_MIN, nextItem } from "@/lib/engine";
import { tzParts, tzToUtc } from "@/lib/time";
import { ytTitle } from "@/lib/youtube";
import { Item } from "@/lib/types";

export const dynamic = "force-dynamic";

// Phone app: what was posted and what goes out, each with its real time, Instagram and YouTube together (oldest first).
// exact = the time is fixed; exact false = today's planned slot (the post goes out within a few minutes of it).
export async function GET(req: Request) {
  if (!(await allowed(req))) return deny();
  const days = Math.max(1, Math.min(30, Number(new URL(req.url).searchParams.get("days")) || 7));
  const [q, cfg, plans, meta, hist] = await Promise.all([getQueue(), getConfig(), getPlans(), getMeta(), getHist()]);
  const last = hist[hist.length - 1]; // hourly numbers: newer than the ones on the queue item
  const now = Date.now(), from = now - days * 864e5;
  const thumb = (i: Item) => (i.media_id ? meta[`ig:${i.media_id}`]?.thumb : undefined) || (i.kind === "carousel" ? i.images?.[0] : undefined);
  const clean = ({ pending, ...i }: Item) => ({ ...i, thumb: thumb(i as Item) });
  const posts: { key: string; platform: "ig" | "yt"; at: string; done: boolean; exact: boolean; views?: number; item: ReturnType<typeof clean>; title: string }[] = [];
  const add = (i: Item, platform: "ig" | "yt", ms: number, done: boolean, exact: boolean) => posts.push({
    key: `${platform}${i.id}`, platform, at: new Date(ms).toISOString(), done, exact, item: clean(i),
    title: platform === "yt" ? ytTitle(i).replace(/\s*#shorts$/i, "") : i.title,
    views: !done ? undefined : platform === "yt" ? last?.yt[i.yt_id!] : Math.max(last?.ig[i.media_id!] || 0, i.latest?.views || 0, i.snapshot?.views || 0) || undefined,
  });
  for (const i of q) {
    if (i.status === "posted" && i.posted_at && Date.parse(i.posted_at) >= from) add(i, "ig", Date.parse(i.posted_at), true, true);
    if (i.yt_id && i.yt_publish_at && Date.parse(i.yt_publish_at) >= from) add(i, "yt", Date.parse(i.yt_publish_at), Date.parse(i.yt_publish_at) <= now, true);
    if ((i.status === "queued" || i.status === "posting") && i.post_on && (i.post_min != null || i.kind === "carousel")) {
      const ms = tzToUtc(cfg.timezone, i.post_on, i.post_min ?? CAROUSEL_DEFAULT_MIN);
      if (ms > now - 3 * 3600e3) add(i, "ig", ms, false, true);
    }
  }
  // today's planned slots take the reels at the front of the line
  const { day, min } = tzParts(cfg.timezone);
  const dated = new Set(posts.filter((p) => p.platform === "ig").map((p) => p.item.id));
  let line = q.filter((i) => i.status === "queued" && i.kind !== "carousel" && !dated.has(i.id));
  for (const s of (plans[day] || []).filter((x) => !x.id && !x.skipped && x.min >= min).sort((x, y) => x.min - y.min)) {
    const i = nextItem(line, day, !!s.trend); // same pick as the posting engine
    if (!i) continue;
    line = line.filter((x) => x !== i);
    add(i, "ig", tzToUtc(cfg.timezone, day, s.min), false, false);
  }
  const waiting: Item[] = [];
  for (let i = nextItem(line, day); i; i = nextItem(line, day)) { const it = i; waiting.push(it); line = line.filter((x) => x !== it); }
  posts.sort((a, b) => a.at.localeCompare(b.at));
  return Response.json({ now: new Date(now).toISOString(), paused: cfg.paused, posts, waiting: waiting.map(clean) });
}
