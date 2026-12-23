// Instagram + YouTube views from the dashboard's hourly snapshots (read-only). Same maths as the dashboard's lib/stats.ts.
import { dashStats } from "./db";

type Snap = { t: number; ig: Record<string, number>; yt: Record<string, number> };
const HOUR = 3600e3;
export const REEL_RANGES = { "24h": 24, "48h": 48, "7d": 168 } as const;
export type ReelRange = keyof typeof REEL_RANGES;
export type ReelRow = { platform: "ig" | "yt"; title: string; thumb?: string; url?: string; at?: string; views: number; gained: number; likes?: number; comments?: number };

export async function reelStats(range: ReelRange) {
  const { hist, meta } = (await dashStats()) as { hist: Snap[]; meta: Record<string, any> };
  const now = hist[hist.length - 1], from = Date.now() - REEL_RANGES[range] * HOUR;
  if (!now) return { ready: false as const, range };
  const at = (t: number) => [...hist].reverse().find((s) => s.t <= t);
  const before = at(from), before2 = at(from - REEL_RANGES[range] * HOUR), base = before || hist[0];
  const sum = (s: Snap, p: "ig" | "yt") => Object.values(s[p]).reduce((a, b) => a + b, 0);
  const top: ReelRow[] = [];
  const totals = (["ig", "yt"] as const).map((p) => {
    const t = { platform: p, views: 0, gained: 0, posts: 0, prev: before && before2 ? Math.max(0, sum(before, p) - sum(before2, p)) : null };
    for (const [id, v] of Object.entries(now[p])) {
      const m = meta[`${p}:${id}`], posted = m?.at ? Date.parse(m.at) : 0;
      const start = posted >= from ? 0 : base[p][id] ?? (posted > base.t ? 0 : v), gained = Math.max(0, v - start);
      t.views += v; t.gained += gained; t.posts++;
      top.push({ platform: p, title: m?.title || id, thumb: m?.thumb, url: m?.url, at: m?.at, views: v, gained, likes: m?.likes, comments: m?.comments });
    }
    return t;
  });
  top.sort((a, b) => b.gained - a.gained || b.views - a.views);
  return { ready: true as const, range, partialSince: before ? null : new Date(hist[0].t).toISOString(), updatedAt: new Date(now.t).toISOString(), totals, top: top.slice(0, 15) };
}
export type ReelStats = Awaited<ReturnType<typeof reelStats>>;
