import { del } from "@vercel/blob";
import { getQueue, saveQueue, log, igCaption } from "@/lib/data";
import { allowed, loggedIn, deny } from "@/lib/guard";
import { Item } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!(await allowed(req))) return deny();
  const q = await getQueue();
  if (new URL(req.url).searchParams.get("debug")) {
    const { getPlans } = await import("@/lib/data"); const { getLogs } = await import("@/lib/store");
    return Response.json({ plans: await getPlans(), logs: (await getLogs(300)).filter((l: any) => !/^(Orders|Auto-reply|Webhook)/.test(l.msg || "")).slice(0, 80) });
  }
  if (new URL(req.url).searchParams.get("insights")) return Response.json(await insightsDiag(q));
  // phone app: a picture for posted reels (their Blob video is gone) + when the next post goes out
  const { getMeta } = await import("@/lib/stats");
  const meta = await getMeta();
  const items = q.map(({ pending, ...i }) => ({ ...i, thumb: i.media_id ? meta[`ig:${i.media_id}`]?.thumb : undefined }));
  return Response.json({ count: q.length, max_id: Math.max(0, ...q.map((i) => i.id)), items, next: await nextPost(q) });
}

async function nextPost(q: Item[]) {
  const { getConfig, getPlans } = await import("@/lib/data"); const { tzParts, tzToUtc } = await import("@/lib/time");
  const cfg = await getConfig();
  const { day, min } = tzParts(cfg.timezone);
  const slot = ((await getPlans())[day] || []).find((t) => !t.id && !t.skipped && t.min + 120 >= min);
  const queued = q.filter((i) => i.status === "queued" && i.kind !== "carousel" && !(i.post_on && i.post_min != null));
  const item = queued.find((i) => i.force) || queued.find((i) => i.post_on === day) || queued.find((i) => !i.post_on);
  return { id: item?.id, at: slot ? new Date(tzToUtc(cfg.timezone, day, slot.min)).toISOString() : null, paused: cfg.paused, per_day: cfg.posts_per_day, timezone: cfg.timezone };
}

// Add a reel: { title, caption, hashtags?, video_url, cover_offset_ms?, duration_sec?, slug?, links?: [{title,url}] }
// (links = list reel, e.g. the Sunday roundup: keyword commenters get one GitHub card per repo, like the carousel)
// Add a weekly carousel: { kind: "carousel", title, caption, hashtags?, images: [jpg urls], post_on, post_min?, slug?, links?: [{title,url}] }
export async function POST(req: Request) {
  if (!(await allowed(req))) return deny();
  const b = await req.json().catch(() => null);
  if (b && b.kind === "carousel") return addCarousel(req, b);
  if (b && b.action === "schedule") return schedule(b);
  if (!b || typeof b.video_url !== "string" || !/^https:\/\//.test(b.video_url) || typeof b.caption !== "string") {
    return Response.json({ error: "need video_url (https) and caption" }, { status: 400 });
  }
  const q = await getQueue();
  if (b.slug && q.some((i) => i.slug === b.slug && i.status !== "skipped")) {
    return Response.json({ error: `slug ${b.slug} is already in the queue` }, { status: 409 });
  }
  const item: Item = {
    id: Math.max(0, ...q.map((i) => i.id)) + 1,
    title: String(b.title || b.slug || "Reel").slice(0, 140),
    caption: igCaption(b.caption, Array.isArray(b.hashtags) ? b.hashtags : []),
    video_url: b.video_url,
    cover_offset_ms: Math.max(0, Math.round(Number(b.cover_offset_ms) || 2500)),
    duration_sec: Number(b.duration_sec) || undefined,
    slug: b.slug ? String(b.slug) : undefined,
    // the comment auto-reply needs it: take "link", else the reel's "repo" (meta.json field)
    link: [b.link, b.repo, b.meta?.repo, b.meta?.link].find((x) => typeof x === "string" && /^https?:\/\//.test(x))?.slice(0, 500),
    post_on: typeof b.post_on === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.post_on) ? b.post_on : undefined,
    ...exactTime(b),
    trend: b.trend === true || b.meta?.trend === true || undefined,
    added_at: new Date().toISOString(),
    status: "queued",
  };
  const links = parseLinks(b.links);
  if (links.length) item.links = links;
  if (typeof b.yt_title === "string" && b.yt_title.trim()) item.yt_title = b.yt_title.trim().slice(0, 100);
  if (typeof b.yt_desc === "string" && b.yt_desc.trim()) item.yt_desc = b.yt_desc.slice(0, 4900);
  q.push(item);
  await saveQueue(q);
  await log("info", `Added #${item.id} "${item.title}" to the queue`, item.id);
  return Response.json({ ok: true, id: item.id });
}

// exact time for a reel: post_on (day) + post_min (minute of that day), both in the audience timezone; solo = no other planned reels that day
function exactTime(b: any): Partial<Item> {
  const m = b.post_min == null || b.post_min === "" ? NaN : Number(b.post_min);
  return Number.isFinite(m) && m >= 0 && m < 1440 && /^\d{4}-\d{2}-\d{2}$/.test(b.post_on || "") ? { post_min: Math.round(m), solo: b.solo === true || undefined } : {};
}
// { action: "schedule", id, post_on, post_min?, solo? }: set (or clear, without post_min) the time of a reel that is still queued
async function schedule(b: any) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.post_on || "")) return Response.json({ error: "post_on must be YYYY-MM-DD" }, { status: 400 });
  const t = exactTime(b);
  if (b.post_min != null && t.post_min == null) return Response.json({ error: "post_min must be 0-1439" }, { status: 400 });
  const q = await getQueue();
  const it = q.find((x) => x.id === Number(b.id));
  if (!it || it.status !== "queued" || it.kind === "carousel") return Response.json({ error: "no queued reel with this id" }, { status: 404 });
  it.post_on = b.post_on; it.post_min = t.post_min; it.solo = t.solo;
  await saveQueue(q);
  await log("info", `Queue: #${it.id} set for ${it.post_on}${it.post_min != null ? ` ${Math.floor(it.post_min / 60)}:${String(it.post_min % 60).padStart(2, "0")} New York (exact time)` : ""}${it.solo ? ", only reel of the day" : ""}`, it.id);
  return Response.json({ ok: true, id: it.id, post_on: it.post_on, post_min: it.post_min, solo: !!it.solo });
}

function parseLinks(x: unknown): { title: string; url: string }[] {
  return (Array.isArray(x) ? x : [])
    .filter((l: any) => l && typeof l.url === "string" && /^https?:\/\//.test(l.url))
    .slice(0, 12).map((l: any) => ({ title: String(l.title || l.url).slice(0, 80), url: l.url.slice(0, 500) }));
}

async function addCarousel(req: Request, b: any) {
  const images: string[] = Array.isArray(b.images) ? b.images.filter((u: unknown) => typeof u === "string" && /^https:\/\//.test(u)) : [];
  if (images.length < 2 || images.length > 10 || typeof b.caption !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(b.post_on || "")) {
    return Response.json({ error: "carousel needs 2-10 https images, caption and post_on (YYYY-MM-DD)" }, { status: 400 });
  }
  const q = await getQueue();
  if (b.slug && q.some((i) => i.slug === b.slug && i.status !== "skipped")) {
    return Response.json({ error: `slug ${b.slug} is already in the queue` }, { status: 409 });
  }
  const id = Math.max(0, ...q.map((i) => i.id)) + 1;
  const links = parseLinks(b.links);
  const pm = Number(b.post_min);
  const item: Item = {
    id, kind: "carousel",
    title: String(b.title || b.slug || "Weekly carousel").slice(0, 140),
    caption: igCaption(b.caption, Array.isArray(b.hashtags) ? b.hashtags : []),
    video_url: images[0], images, links,
    cover_offset_ms: 0,
    slug: b.slug ? String(b.slug) : undefined,
    // no single link: people who comment the keyword get one GitHub card per repo (see lib/autoreply weekCards)
    post_on: b.post_on,
    post_min: Number.isFinite(pm) && pm >= 0 && pm < 1440 ? Math.round(pm) : undefined,
    added_at: new Date().toISOString(),
    status: "queued",
  };
  q.push(item);
  await saveQueue(q);
  await log("info", `Added carousel #${item.id} "${item.title}" (${images.length} slides, ${item.post_on})`, item.id);
  return Response.json({ ok: true, id: item.id });
}

// Dashboard actions: { id, action: skip | unskip | retry | up | down | post_now | delete | edit, ...fields }
export async function PATCH(req: Request) {
  if (!(await loggedIn())) return deny();
  const b = await req.json().catch(() => ({}));
  const q = await getQueue();
  const i = q.findIndex((x) => x.id === Number(b.id));
  if (i < 0) return Response.json({ error: "not found" }, { status: 404 });
  const it = q[i];
  const busy = it.status === "posting";
  switch (b.action) {
    case "skip": if (!busy && it.status === "queued") it.status = "skipped"; break;
    case "unskip": if (it.status === "skipped") it.status = "queued"; break;
    case "retry": if (it.status === "failed") { it.status = "queued"; it.tries = 0; it.error = undefined; } break;
    case "post_now":
      if (it.status !== "queued") return Response.json({ error: "only queued reels" }, { status: 400 });
      q.forEach((x) => (x.force = false)); it.force = true; break;
    case "up": case "down": {
      const j = b.action === "up" ? i - 1 : i + 1;
      if (j >= 0 && j < q.length) [q[i], q[j]] = [q[j], q[i]];
      break;
    }
    case "edit":
      if (typeof b.caption === "string") it.caption = b.caption.slice(0, 2200);
      if (typeof b.title === "string") it.title = b.title.slice(0, 140);
      if (typeof b.link === "string") it.link = /^https?:\/\//.test(b.link) ? b.link.slice(0, 500) : undefined;
      if (typeof b.trend === "boolean") it.trend = b.trend || undefined;
      if (typeof b.post_on === "string") it.post_on = /^\d{4}-\d{2}-\d{2}$/.test(b.post_on) ? b.post_on : undefined;
      if (b.post_min != null && it.kind === "carousel") { const m = Number(b.post_min); it.post_min = Number.isFinite(m) && m >= 0 && m < 1440 ? Math.round(m) : undefined; }
      if (b.cover_offset_ms != null) it.cover_offset_ms = Math.max(0, Math.round(Number(b.cover_offset_ms) || 0));
      break;
    case "delete":
      if (busy) return Response.json({ error: "reel is being posted right now" }, { status: 400 });
      q.splice(i, 1);
      if (it.status !== "posted" && it.video_url.includes(".blob.vercel-storage.com")) { try { await del(it.kind === "carousel" && it.images?.length ? it.images : it.video_url); } catch {} }
      break;
    default: return Response.json({ error: "unknown action" }, { status: 400 });
  }
  await saveQueue(q);
  await log("info", `Queue: ${b.action} #${it.id}`, it.id);
  return Response.json({ ok: true });
}

// Read-only check: which token can read insights, and what permissions it has (no token values returned)
async function insightsDiag(q: Item[]) {
  const ig = await import("@/lib/ig"); const { getConfig } = await import("@/lib/data"); const { get } = await import("@/lib/store");
  const cfg = await getConfig();
  const m = q.filter((i) => i.media_id && i.status === "posted").sort((a, b) => Date.parse(b.posted_at!) - Date.parse(a.posted_at!))[0];
  const out: any = { state: await get("insights_state", null), media: m ? { id: m.id, media_id: m.media_id } : null, tokens: [] };
  const named: [string, string | undefined][] = [["ig_token", cfg.ig_token], ["reply_token", cfg.reply_token]];
  for (const [name, t] of named) {
    if (!t) continue;
    const row: any = { name, prefix: t.slice(0, 4), posting: ig.postTokenFor(cfg) === t, scopes: await ig.tokenScopes(t) };
    if (m?.media_id) {
      try { row.insights = await ig.insights(m.media_id, t); } catch (e: any) { row.insights = { error: e.message.slice(0, 250) }; }
      try { row.counts = await ig.mediaCounts(m.media_id, t); } catch (e: any) { row.counts = { error: e.message.slice(0, 250) }; }
    }
    out.tokens.push(row);
  }
  return out;
}
