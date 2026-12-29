// The auto-post engine. /api/cron calls tick() every 5 minutes.
import { getOrders, notifyLive } from "./orders";
// Each day in the audience timezone gets a plan of random post times inside the
// configured windows. A post is done in small steps across ticks (create container -> Instagram
// processes it -> publish), so no call runs long. Views 12h after a post score its window, and
// later plans favour the winning windows while still exploring others.
import { del } from "@vercel/blob";
import * as ig from "./ig";
import { getConfig, saveConfig, getQueue, saveQueue, getPlans, savePlans, log, noDmCaption } from "./data";
import { dmBlocked } from "./dmguard";
import { lock, unlock, get, set } from "./store";
import { tzParts, hhmm } from "./time";
import { Config, Item, PlanSlot, isCarousel } from "./types";

const SNAPSHOT_HOURS = 12;
const STATS_AT_HOURS = [12, 24, 72, 168];
const POST_WINDOW_MIN = 120;     // a missed time still posts within 2h
const MAX_TRIES = 3;
const PROCESS_TIMEOUT_MIN = 40;  // give Instagram this long to process a video
export const CAROUSEL_DEFAULT_MIN = 10 * 60 + 30; // weekly carousel: 10:30 AM New York (9 PM IST) on its day

export function windowScores(cfg: Config, q: Item[]) {
  const w = cfg.windows.map(() => ({ n: 0, views: 0 }));
  for (const it of q) if (it.snapshot && it.window != null && w[it.window]) { w[it.window].n++; w[it.window].views += it.snapshot.views || 0; }
  const measured = w.filter((x) => x.n).map((x) => x.views / x.n);
  const best = measured.length ? Math.max(...measured) : 1;
  return w.map((x) => ({ ...x, avg: x.n ? Math.round(x.views / x.n) : null, score: (x.n >= 2 ? x.views / x.n : best * 0.8 + 1) ** 2 }));
}

export function makePlan(cfg: Config, q: Item[], nowMin: number, count: number): PlanSlot[] {
  const scores = windowScores(cfg, q);
  const open = cfg.windows.map((_, i) => i).filter((i) => cfg.windows[i][1] * 60 - 20 > nowMin);
  for (let attempt = 0; attempt < 200; attempt++) {
    const pool = [...open];
    const picks: number[] = [];
    while (picks.length < count && pool.length) {
      let idx: number;
      if (Math.random() < cfg.explore) idx = Math.floor(Math.random() * pool.length);
      else {
        const total = pool.reduce((s, i) => s + scores[i].score, 0);
        let r = Math.random() * total;
        idx = pool.findIndex((i) => (r -= scores[i].score) <= 0);
        if (idx < 0) idx = pool.length - 1;
      }
      picks.push(pool.splice(idx, 1)[0]);
    }
    const times = picks.map((w) => {
      const lo = Math.max(cfg.windows[w][0] * 60, nowMin + 5);
      const hi = cfg.windows[w][1] * 60 - 20;
      return { window: w, min: lo + Math.floor(Math.random() * Math.max(1, hi - lo)) };
    }).sort((a, b) => a.min - b.min);
    if (times.every((t, i) => i === 0 || t.min - times[i - 1].min >= cfg.min_gap_min) || attempt === 199) return times;
  }
  return [];
}

// Fixed times (cfg.fixed_times): one slot per time, up to 15 minutes later so posts don't land on the exact same minute every day.
export function fixedPlan(cfg: Config, nowMin: number): PlanSlot[] {
  return [...(cfg.fixed_times || [])].sort((a, b) => a - b).filter((m) => m > nowMin).map((m) => {
    const min = Math.min(1439, m + Math.floor(Math.random() * 16));
    return { min, window: cfg.windows.findIndex(([a, b]) => min >= a * 60 && min < b * 60) };
  });
}

// a reel with a fixed date (post_on) goes first on its day, waits before it, and is posted asap if its day was missed
// (carousels never take a reel slot: they post on their own day/time, see dueCarousel)
// then trend reels (owner-shared trend ideas, oldest first) jump the backlog; a trend slot only takes a trend reel
// a reel with an exact time (post_on + post_min) never takes a planned slot
export const isTimed = (it: Item) => !isCarousel(it) && !!it.post_on && it.post_min != null;
export const nextItem = (q: Item[], day: string, trendSlot = false) => {
  const ok = (it: Item) => it.status === "queued" && !isCarousel(it) && !isTimed(it) && (it.tries || 0) < MAX_TRIES;
  if (trendSlot) return q.find((it) => ok(it) && it.trend && (!it.post_on || it.post_on <= day));
  return q.find((it) => it.status === "queued" && !isCarousel(it) && it.force)
    || q.find((it) => ok(it) && it.post_on === day)
    || q.find((it) => ok(it) && it.post_on && it.post_on < day)
    || q.find((it) => ok(it) && it.trend && !it.post_on)
    || q.find((it) => ok(it) && !it.post_on);
};

// Trend reels get ONE extra slot per day (on top of posts_per_day) in the best-scoring window still open today.
// A missed trend slot is re-added in the next best window; nothing is added once today's trend slot posted.
export const TREND_SLOTS_PER_DAY = 1;
export function addTrendSlot(cfg: Config, q: Item[], slots: PlanSlot[], day: string, nowMin: number): PlanSlot | null {
  if (!nextItem(q, day, true)) return null;
  const mine = slots.filter((t) => t.trend);
  if (mine.filter((t) => t.id).length >= TREND_SLOTS_PER_DAY || mine.some((t) => !t.id && !t.skipped)) return null;
  const scores = windowScores(cfg, q);
  const open = cfg.windows.map((_, i) => i).filter((i) => cfg.windows[i][1] * 60 - 20 > nowMin + 5)
    .sort((a, b) => scores[b].score - scores[a].score);
  const gap = 45; // keep clear of the regular slots
  for (const w of open) {
    const lo = Math.max(cfg.windows[w][0] * 60, nowMin + 5), hi = cfg.windows[w][1] * 60 - 20;
    const free = [];
    for (let m = lo; m <= hi; m += 5) if (slots.every((t) => t.skipped || Math.abs(t.min - m) >= gap)) free.push(m);
    if (free.length) return { window: w, min: free[Math.floor(Math.random() * free.length)], trend: true };
  }
  return open.length ? { window: open[0], min: Math.max(cfg.windows[open[0]][0] * 60, nowMin + 5), trend: true } : null;
}

// a weekly carousel whose day + time has come (or whose day was missed)
export const dueCarousel = (q: Item[], day: string, min: number) =>
  q.find((it) => it.status === "queued" && isCarousel(it) && (it.tries || 0) < MAX_TRIES && !!it.post_on
    && (it.post_on < day || (it.post_on === day && min >= (it.post_min ?? CAROUSEL_DEFAULT_MIN))));

// Exact-time reels: sent to Instagram a bit early (processing takes minutes), published at the first run after their time.
export const TIMED_LEAD_MIN = 12;
export const TIMED_LATE_MIN = 120; // later than this it is skipped, not posted: "it opens tomorrow" must not go out a day late
export const TIMED_GAP_MIN = 120;
const dayMs = (d: string) => Date.parse(d + "T00:00:00Z");
export const minsToGo = (it: Item, day: string, min: number) => (dayMs(it.post_on!) - dayMs(day)) / 60e3 + it.post_min! - min;
export const timedQueue = (q: Item[], day: string, min: number) => q.filter((it) => it.status === "queued" && isTimed(it) && (it.tries || 0) < MAX_TRIES && minsToGo(it, day, min) <= TIMED_LEAD_MIN)
  .sort((a, b) => minsToGo(a, day, min) - minsToGo(b, day, min));
export const soloDay = (q: Item[], day: string) => q.some((it) => it.solo && it.post_on === day && isTimed(it) && it.status !== "skipped" && it.status !== "failed");

async function refreshIfNeeded(cfg: Config) {
  if (!cfg.ig_token || Date.now() - (cfg.token_refreshed_at || 0) < 7 * 864e5) return;
  // after a failed refresh wait a day (a separate field: token_refreshed_at decides which token posts, see ig.postTokenFor)
  if (Date.now() - (cfg.token_refresh_failed_at || 0) < 864e5) return;
  try {
    cfg.ig_token = await ig.refreshToken(cfg.ig_token);
    cfg.token_refreshed_at = Date.now();
    await saveConfig(cfg);
    await log("info", "Instagram token refreshed (valid ~60 more days)");
  } catch (e: any) {
    // a dead token (code 190) can't come back; posting uses the newer reply_token (never-expiring EAA) anyway.
    // Retry once a day instead of every 5-min tick, so the log isn't flooded.
    const dead = /"code":190/.test(String(e.message));
    cfg.token_refresh_failed_at = Date.now();
    await saveConfig(cfg);
    if (dead && cfg.reply_token) await log("info", "Old Instagram (IGAA) token is dead; posting uses the newer token. Checking again tomorrow.");
    else await log("warn", `Token refresh failed, will retry tomorrow: ${e.message}`);
  }
}

// Insights status shown on the dashboard: "ok", or "no_permission" when every token is refused (#10)
export type InsightsState = { status: "ok" | "no_permission"; at: string; error?: string; retry_at?: number };
const INSIGHTS_RETRY_MS = 3 * 3600e3; // a refused token is tried again every 3h, not every 5 min
const STATS_RETRY_MS = 6 * 3600e3;    // one post whose insights read failed for another reason
const BLOB_DEL_RETRY_MS = 864e5;      // a stored file that could not be deleted is tried again a day later

async function collectInsights(cfg: Config, q: Item[]) {
  let changed = false;
  const st = await get<InsightsState | null>("insights_state", null);
  // a newly saved token (Settings) is tried at once
  const newToken = Math.max(cfg.reply_token_at || 0, cfg.token_refreshed_at || 0) > Date.parse(st?.at || "0");
  const blocked = st?.status === "no_permission" && Date.now() < (st.retry_at || 0) && !newToken;
  const tokens = ig.insightTokens(cfg);
  let refused = 0, worked = 0, firstErr = "";
  for (const it of q) {
    if (!it.media_id || !it.posted_at) continue;
    const ageH = (Date.now() - Date.parse(it.posted_at)) / 3600e3;
    const due = STATS_AT_HOURS.filter((h) => ageH >= h && !(it.stats_at || []).includes(h));
    if (!due.length) continue;
    if (Date.now() - (it.stats_failed_at || 0) < STATS_RETRY_MS) continue;
    if (blocked) {
      // no views without the permission: keep likes/comments fresh (once per due step) and retry views later
      const key = due.join(",");
      if (it.counts_at === key) continue;
      try { it.latest = { ...(it.latest || {}), ...(await ig.mediaCounts(it.media_id, ig.postTokenFor(cfg))) }; it.counts_at = key; changed = true; } catch {}
      continue;
    }
    try {
      const s = await ig.insights(it.media_id, tokens);
      if (!it.snapshot && ageH >= SNAPSHOT_HOURS) it.snapshot = s;
      it.latest = s;
      it.stats_at = [...(it.stats_at || []), ...due];
      it.counts_at = undefined;
      it.stats_failed_at = undefined;
      changed = true; worked++;
      await log("info", `Insights #${it.id} @${Math.round(ageH)}h: ${s.views ?? 0} views, ${s.reach ?? 0} reach, ${s.shares ?? 0} shares`, it.id);
    } catch (e: any) {
      if (ig.isPermissionError(e)) { refused++; firstErr ||= e.message; if (refused >= 2 && !worked) break; continue; }
      // a failed read waits 6h (it was retried and logged every 5 min); the first failure is logged once
      if (!it.stats_failed_at) await log("warn", `Insights #${it.id} failed, trying again in 6h: ${e.message}`, it.id);
      it.stats_failed_at = Date.now(); changed = true;
    }
  }
  if (!blocked && refused && !worked) {
    await set("insights_state", { status: "no_permission", at: new Date().toISOString(), error: firstErr.slice(0, 300), retry_at: Date.now() + INSIGHTS_RETRY_MS } as InsightsState);
    await log("warn", `Insights blocked: the Instagram token has no insights permission (views can't be read). Likes/comments still update. Will retry in 3h. ${firstErr.slice(0, 200)}`);
  } else if (worked && st?.status !== "ok") {
    await set("insights_state", { status: "ok", at: new Date().toISOString() } as InsightsState);
    if (st) await log("ok", "Insights working again");
  }
  return changed;
}

async function cleanupVideos(cfg: Config, q: Item[]) {
  let changed = false;
  for (const it of q) {
    if (it.status !== "posted" || it.blob_deleted || !it.posted_at || !it.video_url.includes(".blob.vercel-storage.com")) continue;
    if (Date.now() - Date.parse(it.posted_at) < cfg.keep_video_days * 864e5) continue;
    if (Date.now() - (it.blob_del_failed_at || 0) < BLOB_DEL_RETRY_MS) continue;
    try { await del(isCarousel(it) && it.images?.length ? it.images : it.video_url); it.blob_deleted = true; it.blob_del_failed_at = undefined; changed = true; await log("info", `Deleted stored video file of #${it.id} (posted ${cfg.keep_video_days}+ days ago)`, it.id); }
    catch (e: any) {
      // was retried and logged every 5 min (e.g. a Blob store that moved or is blocked): now once a day
      it.blob_del_failed_at = Date.now(); changed = true;
      await log("warn", `Could not delete video file of #${it.id}, trying again tomorrow: ${e.message}`, it.id);
    }
  }
  return changed;
}

function fail(it: Item, msg: string) {
  it.tries = (it.tries || 0) + 1;
  it.error = msg;
  it.pending = undefined;
  it.force = false;
  it.status = it.tries >= MAX_TRIES ? "failed" : "queued";
}

// Step 2: container exists, wait for Instagram to finish processing, then publish
async function advancePending(cfg: Config, it: Item, plans: Record<string, PlanSlot[]>) {
  const p = it.pending!;
  try {
    const s = await ig.containerStatus(p.container_id, ig.postTokenFor(cfg));
    if (s.status_code === "FINISHED") {
      const now = tzParts(cfg.timezone);
      if (isTimed(it) && !it.force && minsToGo(it, now.day, now.min) > 0) return false; // ready, waiting for its exact time
      const pub = await ig.publish(cfg.ig_user_id!, ig.postTokenFor(cfg), p.container_id);
      it.media_id = pub.id;
      it.permalink = await ig.permalink(pub.id, ig.postTokenFor(cfg));
      it.posted_at = new Date().toISOString();
      it.window = p.window;
      it.status = "posted";
      it.pending = undefined;
      it.force = false;
      it.error = undefined;
      await log("ok", `Posted #${it.id} "${it.title}" ${it.permalink}`, it.id);
      try { await notifyLive(it.id, it.permalink); } catch {}
      return true;
    }
    if (s.status_code === "ERROR" || s.status_code === "EXPIRED") {
      fail(it, `Instagram processing ${s.status_code}: ${s.status || ""}`);
      await log("error", `#${it.id} ${it.error} (try ${it.tries}/${MAX_TRIES})`, it.id);
      return true;
    }
    if (Date.now() - Date.parse(p.started_at) > PROCESS_TIMEOUT_MIN * 60e3) {
      fail(it, "Instagram processing timed out");
      await log("error", `#${it.id} processing timed out (try ${it.tries}/${MAX_TRIES})`, it.id);
      return true;
    }
    await log("info", `#${it.id} Instagram is still processing the video (${s.status_code})`, it.id);
    return false;
  } catch (e: any) {
    fail(it, e.message);
    await log("error", `#${it.id} publish failed: ${e.message} (try ${it.tries}/${MAX_TRIES})`, it.id);
    return true;
  }
}

// Step 1: send the video to Instagram
async function startPost(cfg: Config, it: Item, window: number) {
  try {
    const caption = (await dmBlocked()) ? noDmCaption(it.caption) : it.caption;
    const c = isCarousel(it)
      ? await ig.createCarousel(cfg.ig_user_id!, ig.postTokenFor(cfg), { images: it.images || [], caption })
      : await ig.createReel(cfg.ig_user_id!, ig.postTokenFor(cfg), { video_url: it.video_url, caption, thumb_offset: it.cover_offset_ms });
    it.status = "posting";
    it.pending = { container_id: c.id, started_at: new Date().toISOString(), window };
    await log("info", `#${it.id} ${isCarousel(it) ? "carousel " : ""}sent to Instagram, waiting for processing`, it.id);
  } catch (e: any) {
    fail(it, e.message);
    await log("error", `#${it.id} could not start post: ${e.message} (try ${it.tries}/${MAX_TRIES})`, it.id);
  }
}

export async function tick(opts: { source?: string } = {}) {
  if (!(await lock("tick", 240))) return { ok: false, note: "another run is busy" };
  try {
    const cfg = await getConfig();
    if (!cfg.ig_token || !cfg.ig_user_id) { await log("warn", "No Instagram account connected yet (Settings)"); return { ok: false, note: "not connected" }; }
    await refreshIfNeeded(cfg);
    const q = await getQueue();
    const plans = await getPlans();
    // both run every tick (with "||" the clean-up was skipped whenever insights changed something)
    const insightsChanged = await collectInsights(cfg, q);
    const cleaned = await cleanupVideos(cfg, q);
    let changed = insightsChanged || cleaned;
    const { day, min } = tzParts(cfg.timezone);

    // 1) a post in progress? move it forward first
    const pend = q.find((it) => it.status === "posting" && it.pending);
    if (pend) {
      if (await advancePending(cfg, pend, plans)) {
        changed = true;
        for (const slots of Object.values(plans)) for (const s of slots) if (s.id === pend.id && pend.status !== "posted") delete s.id;
        await savePlans(plans);
      }
      if (changed) await saveQueue(q);
      return { ok: true, note: "advanced pending post" };
    }

    if (cfg.paused) { if (changed) await saveQueue(q); return { ok: true, note: "paused" }; }

    // 2) "post now" from the dashboard
    const forced = q.find((it) => it.status === "queued" && it.force);
    if (forced) {
      await log("info", `Post now requested for #${forced.id}`, forced.id);
      await startPost(cfg, forced, -1);
      // a manual post takes the next open slot of today's plan, so the day's total stays the same
      const slot = isCarousel(forced) ? undefined : (plans[day] || []).find((t) => !t.id && !t.skipped && (!t.trend || forced.trend));
      if (slot && forced.status === "posting") { slot.id = forced.id; slot.note = "posted manually"; await savePlans(plans); }
      await saveQueue(q);
      return { ok: true, note: "forced post started" };
    }

    // 3a) reels with an exact time
    for (const it of timedQueue(q, day, min)) {
      if (minsToGo(it, day, min) < -TIMED_LATE_MIN) {
        it.status = "skipped"; it.error = "Missed its exact time by more than 2 hours, so it was not posted. Use Back to queue + Post now if you still want it.";
        await log("error", `#${it.id} "${it.title}" missed its exact time and was skipped`, it.id); changed = true; continue;
      }
      await startPost(cfg, it, -1);
      await saveQueue(q);
      return { ok: true, note: "timed post started" };
    }

    // 3) weekly carousel on its day (outside the reel plan, so the daily reel still posts)
    const car = dueCarousel(q, day, min);
    if (car) {
      await startPost(cfg, car, -1);
      await saveQueue(q);
      return { ok: true, note: "carousel post started" };
    }

    // a launch reel has the day for itself: planned reels wait for tomorrow
    if (soloDay(q, day)) { if (changed) await saveQueue(q); return { ok: true, day, note: "solo day" }; }

    // 4) today's plan
    if (!plans[day]) {
      const doneToday = q.filter((it) => it.posted_at && !it.trend && tzParts(cfg.timezone, Date.parse(it.posted_at)).day === day).length;
      const count = Math.max(0, cfg.posts_per_day - doneToday);
      const fixed = !!cfg.fixed_times?.length;
      plans[day] = fixed ? fixedPlan(cfg, min) : makePlan(cfg, q, min, count);
      // a reel booked for today (paid, post_on) must go out early in the day (7am-12pm New York = evening IST),
      // so it's live on the booked date for the buyer too, wherever they are
      // (with fixed times only a paid reel may move the slot: the other dated reels keep the chosen time)
      const p0 = plans[day][0];
      const booked = q.filter((it) => it.status === "queued" && !isCarousel(it) && !isTimed(it) && it.post_on && it.post_on <= day);
      if (p0 && p0.min > 12 * 60 && min < 12 * 60 - 10 && booked.length
        && (!fixed || (await getOrders()).some((o) => booked.some((it) => it.id === o.item_id)))) {
        const lo = Math.max(7 * 60, min + 5), early = lo + Math.floor(Math.random() * Math.max(1, 12 * 60 - lo));
        const w = cfg.windows.findIndex(([a, b]) => early >= a * 60 && early < b * 60);
        plans[day][0] = { window: w < 0 ? 0 : w, min: early };
        plans[day].sort((a, b) => a.min - b.min);
      }
      await savePlans(plans);
      await log("info", `Plan for ${day}: ${plans[day].map((t) => hhmm(t.min)).join(", ") || "nothing left today"} (${cfg.timezone})`);
    }
    // an owner-shared trend reel is waiting: give it today's extra slot at the best open time
    const ts = addTrendSlot(cfg, q, plans[day], day, min);
    if (ts) {
      plans[day].push(ts);
      plans[day].sort((a, b) => a.min - b.min);
      await savePlans(plans);
      await log("info", `Trend slot added for ${day}: ${hhmm(ts.min)} (${cfg.timezone}, best open window)`);
    }
    // keep planned reels away from a reel with an exact time, so each gets its own audience
    let moved = false;
    for (const t of plans[day]) {
      const near = !t.id && !t.skipped && q.find((it) => isTimed(it) && it.post_on === day && ["queued", "posting", "posted"].includes(it.status) && Math.abs(it.post_min! - t.min) < TIMED_GAP_MIN);
      if (near) { t.min = near.post_min! + TIMED_GAP_MIN; moved = true; }
    }
    if (moved) { plans[day].sort((a, b) => a.min - b.min); await savePlans(plans); }
    for (const t of plans[day]) {
      if (t.id || t.skipped || min < t.min) continue;
      if (min > t.min + POST_WINDOW_MIN) { t.skipped = true; t.note = "missed"; await savePlans(plans); continue; }
      const it = nextItem(q, day, !!t.trend);
      if (!it && t.trend) { t.skipped = true; t.note = "trend reel already posted"; await savePlans(plans); continue; }
      if (!it) { t.note = "queue empty"; await savePlans(plans); await log("warn", `${hhmm(t.min)}: queue is empty, nothing to post`); break; }
      t.id = it.id;
      await startPost(cfg, it, t.window);
      if (it.status !== "posting") delete t.id;
      await savePlans(plans);
      changed = true;
      break;
    }
    if (changed) await saveQueue(q);
    return { ok: true, day, min: hhmm(min), source: opts.source || "" };
  } catch (e: any) {
    await log("error", `Run failed: ${e.message}`);
    return { ok: false, error: e.message };
  } finally {
    await unlock("tick");
  }
}
