// Views history for the phone app (and later the dashboard): Instagram + YouTube, one snapshot per hour.
// "Views in the last 24h / 48h / 7d" = views now minus views at the start of the range (from the snapshots).
// Redis: stats_hist (snapshots, newest last), stats_meta (titles, thumbnails, links per post).
import * as ig from "./ig";
import { get, set, lock, unlock } from "./store";
import { getConfig, getQueue, log } from "./data";
import { getYt, accessToken } from "./youtube";

export type Snap = { t: number; ig: Record<string, number>; yt: Record<string, number> };
export type PostMeta = { p: "ig" | "yt"; id: string; title: string; thumb?: string; url?: string; at?: string; likes?: number; comments?: number };
type Meta = Record<string, PostMeta>; // key "ig:<media_id>" / "yt:<video_id>"

const HOUR = 3600e3;
const IG_DAYS = 21;        // Instagram reels younger than this get fresh views every hour
const KEEP_HOURLY_H = 50;  // keep every snapshot of the last 50h, then one per 6h up to 8 days
const KEEP_DAYS = 8;

export const getHist = () => get<Snap[]>("stats_hist", []);
export const getMeta = () => get<Meta>("stats_meta", {});

function prune(h: Snap[], now = Date.now()) {
  const out: Snap[] = [];
  let lastKept = 0;
  for (const s of [...h].sort((a, b) => a.t - b.t)) {
    const age = now - s.t;
    if (age > KEEP_DAYS * 24 * HOUR) continue;
    if (age > KEEP_HOURLY_H * HOUR && s.t - lastKept < 6 * HOUR - 60e3) continue;
    out.push(s); lastKept = s.t;
  }
  return out;
}

async function pool<T>(items: T[], n: number, f: (x: T) => Promise<void>) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) await f(items[i++]); }));
}

// ---- Instagram: recent media list + insights views ----
async function igPart(meta: Meta, prev: Snap | undefined) {
  const cfg = await getConfig();
  const token = ig.replyTokenFor(cfg);
  const views: Record<string, number> = {};
  if (!token || !cfg.ig_user_id) return views;
  const q = await getQueue();
  const tokens = ig.insightTokens(cfg);
  let media: ig.IgMedia[] = [];
  try { media = await ig.listMedia(cfg.ig_user_id, token, 60); } catch {}
  for (const m of media) {
    const it = q.find((i) => i.media_id === m.id);
    meta[`ig:${m.id}`] = { p: "ig", id: m.id, title: (it?.title || (m.caption || "").split("\n")[0] || "Reel").slice(0, 120), thumb: m.thumbnail_url, url: m.permalink, at: m.timestamp, comments: m.comments_count, likes: meta[`ig:${m.id}`]?.likes };
  }
  // queue items the media list missed (older than 60 posts) still count with their last known numbers
  for (const it of q) if (it.media_id && it.status === "posted" && !meta[`ig:${it.media_id}`]) {
    meta[`ig:${it.media_id}`] = { p: "ig", id: it.media_id, title: it.title, url: it.permalink, at: it.posted_at };
  }
  const recent = Object.values(meta).filter((m) => m.p === "ig" && m.at && Date.now() - Date.parse(m.at) < IG_DAYS * 24 * HOUR);
  await pool(recent, 6, async (m) => {
    try {
      const s = await ig.insights(m.id, tokens);
      if (s.views != null) views[m.id] = s.views;
      if (s.likes != null) m.likes = s.likes;
      if (s.comments != null) m.comments = s.comments;
    } catch {}
  });
  // older reels: keep the last value (from the previous snapshot or the queue's latest numbers)
  for (const m of Object.values(meta)) if (m.p === "ig" && views[m.id] == null) {
    const v = prev?.ig[m.id] ?? q.find((i) => i.media_id === m.id)?.latest?.views;
    if (v != null) views[m.id] = v;
  }
  return views;
}

// ---- YouTube: every upload of the channel (public ones count) ----
async function ytPart(meta: Meta) {
  const views: Record<string, number> = {};
  const c = await getYt();
  if (!c.refresh_token) return views;
  const token = await accessToken(c);
  const api = async (path: string) => {
    const r = await fetch(`https://www.googleapis.com/youtube/v3/${path}`, { headers: { authorization: `Bearer ${token}` }, cache: "no-store" });
    const j = await r.json();
    if (!r.ok) throw new Error(`yt ${r.status}: ${JSON.stringify(j.error?.message || j).slice(0, 200)}`);
    return j;
  };
  const ch = await api("channels?part=contentDetails&mine=true");
  const uploads = ch.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
  if (!uploads) return views;
  const ids: string[] = [];
  let page = "";
  for (let i = 0; i < 6; i++) {
    const pl = await api(`playlistItems?part=contentDetails&maxResults=50&playlistId=${uploads}${page ? `&pageToken=${page}` : ""}`);
    ids.push(...(pl.items || []).map((x: any) => x.contentDetails?.videoId).filter(Boolean));
    page = pl.nextPageToken; if (!page) break;
  }
  for (let i = 0; i < ids.length; i += 50) {
    const v = await api(`videos?part=snippet,statistics,status&id=${ids.slice(i, i + 50).join(",")}`);
    for (const x of v.items || []) {
      const st = x.status || {};
      if (st.privacyStatus !== "public") continue; // scheduled Shorts are private until their time
      const sn = x.snippet || {};
      meta[`yt:${x.id}`] = { p: "yt", id: x.id, title: String(sn.title || "Short").replace(/\s*#shorts\s*$/i, "").slice(0, 120),
        thumb: sn.thumbnails?.high?.url || sn.thumbnails?.medium?.url || sn.thumbnails?.default?.url,
        url: `https://www.youtube.com/shorts/${x.id}`, at: sn.publishedAt,
        likes: Number(x.statistics?.likeCount ?? 0), comments: Number(x.statistics?.commentCount ?? 0) };
      views[x.id] = Number(x.statistics?.viewCount ?? 0);
    }
  }
  return views;
}

// One snapshot; called from the cron (at most once an hour) or by the app's refresh (at most every 10 min).
export async function statsSnapshot(opts: { minGapMs?: number } = {}) {
  const gap = opts.minGapMs ?? 55 * 60e3;
  // the cron asks every 5 min: look at the small "last snapshot" time first, the history is big
  const at = await get<number>("stats_last", 0);
  if (Date.now() - at < gap) return { skipped: "recent", at: new Date(at).toISOString() };
  const hist = await getHist();
  const last = hist[hist.length - 1];
  if (last && Date.now() - last.t < gap) return { skipped: "recent", at: new Date(last.t).toISOString() };
  if (!(await lock("stats", 50))) return { skipped: "busy" };
  try {
    const meta: Meta = await getMeta();
    const errors: string[] = [];
    const [igv, ytv] = await Promise.all([
      igPart(meta, last).catch((e) => { errors.push(`ig: ${e.message}`); return {} as Record<string, number>; }),
      ytPart(meta).catch((e) => { errors.push(`yt: ${e.message}`); return {} as Record<string, number>; }),
    ]);
    const snap: Snap = { t: Date.now(), ig: igv, yt: ytv };
    // a platform that failed this time keeps its previous numbers (no fake drop to zero)
    if (!Object.keys(igv).length && last) snap.ig = last.ig;
    if (!Object.keys(ytv).length && last) snap.yt = last.yt;
    // forget meta of posts that are gone from both lists
    for (const k of Object.keys(meta)) { const [p, id] = k.split(":"); if (!(id in (p === "ig" ? snap.ig : snap.yt))) delete meta[k]; }
    await set("stats_hist", prune([...hist, snap]));
    await set("stats_meta", meta);
    await set("stats_last", snap.t);
    if (errors.length) await log("warn", `Stats: ${errors.join(" | ").slice(0, 300)}`);
    return { ok: true, ig: Object.keys(snap.ig).length, yt: Object.keys(snap.yt).length, errors };
  } finally { await unlock("stats"); }
}

// ---- the app's numbers ----
export type Range = "24h" | "48h" | "7d";
export const RANGE_H: Record<Range, number> = { "24h": 24, "48h": 48, "7d": 168 };

export async function statsView(platform: "all" | "ig" | "yt", range: Range, limit = 20) {
  const [hist, meta] = await Promise.all([getHist(), getMeta()]);
  const now = hist[hist.length - 1];
  const from = Date.now() - RANGE_H[range] * HOUR;
  if (!now) return { ready: false, platform, range, totals: {}, top: [], series: [] };
  // baseline = newest snapshot at/before the range start, else the oldest one (history still filling up)
  const before = [...hist].reverse().find((s) => s.t <= from);
  const base = before || hist[0];
  const partial = !before;
  // the range before this one (for "vs previous 24h"): needs snapshots at both its ends
  const before2 = [...hist].reverse().find((s) => s.t <= from - RANGE_H[range] * HOUR);
  const sumOf = (s: Snap, p: "ig" | "yt") => Object.values(s[p]).reduce((a, b) => a + b, 0);
  const ps: ("ig" | "yt")[] = platform === "all" ? ["ig", "yt"] : [platform];
  const rows: any[] = [];
  const totals: Record<string, { views: number; gained: number; posts: number; new_posts: number; prev?: number }> = {};
  for (const p of ps) {
    const t = { views: 0, gained: 0, posts: 0, new_posts: 0 };
    for (const [id, v] of Object.entries(now[p])) {
      const m = meta[`${p}:${id}`];
      const postedMs = m?.at ? Date.parse(m.at) : 0;
      const isNew = postedMs >= from;
      const b = isNew ? 0 : base[p][id] ?? (postedMs > base.t ? 0 : v);
      const gained = Math.max(0, v - b);
      t.views += v; t.gained += gained; t.posts++; if (isNew) t.new_posts++;
      rows.push({ platform: p, id, title: m?.title || id, thumb: m?.thumb, url: m?.url, posted_at: m?.at, views: v, gained, likes: m?.likes, comments: m?.comments, new: isNew });
    }
    totals[p] = before && before2 ? { ...t, prev: Math.max(0, sumOf(before, p) - sumOf(before2, p)) } : t;
  }
  rows.sort((a, b) => b.gained - a.gained || b.views - a.views);
  // chart: total views per snapshot inside the range (views of the chosen platforms)
  const series = hist.filter((s) => s.t >= from - HOUR).map((s) => ({
    t: s.t, v: ps.reduce((sum, p) => sum + Object.values(s[p]).reduce((a, b) => a + b, 0), 0),
  }));
  return { ready: true, platform, range, partial, history_from: new Date(hist[0].t).toISOString(), updated_at: new Date(now.t).toISOString(),
    totals, top: rows.slice(0, limit), series };
}
