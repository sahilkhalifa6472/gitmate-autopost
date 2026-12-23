// Visit counts for the owner's Analytics page (/sahil-admin#analytics and the phone app). Our own small counter:
// no cookie, no IP kept. A visitor is a hash of IP + browser that changes every day, so nobody can be followed over days.
// Storage: every beacon is one row in the list of its hour. rollUp() folds finished hours into one value per month
// (called when the owner opens Analytics and by scripts/sync.ts twice a day) and deletes the rows. All days are India time.
import { createHash } from "crypto";
import { allOrders, allRepos, dropHits, getAnMonth, openHour, openHours, pushHit, readHits, saveAnMonth, storeKind, tryLock } from "./db";
import { isSold } from "./offer";
import type { Ev } from "./pulse";

type Hit = { t: number; v: string; c: string; d: Dev; s?: string; z?: number; e: Ev[] };
type Dev = "phone" | "pc" | "tablet";
type Map_ = Record<string, number>;
export type Day = { h: number[]; hu: number[]; u?: string[]; n: number; z: number; p: Map_; e: Map_; q: Map_; s: Map_; c: Map_; d: Map_; hrs: string[] };
type Month = Record<string, Day>; // "2026-12-23" -> counts

const HOUR = 3600e3, IST = 5.5 * HOUR, LATE = 6 * 60e3;
const ist = (t: number) => new Date(t + IST).toISOString();
const hourOf = (t: number) => ist(t).slice(0, 13), dayOf = (t: number) => ist(t).slice(0, 10);
const hourEnd = (h: string) => Date.parse(h + ":00:00.000Z") - IST + HOUR;
const empty = (): Day => ({ h: Array(24).fill(0), hu: Array(24).fill(0), n: 0, z: 0, p: {}, e: {}, q: {}, s: {}, c: {}, d: {}, hrs: [] });
const add = (m: Map_, k: string, n = 1) => { if (Object.hasOwn(m, k)) m[k] += n; else if (Object.keys(m).length < 500) m[k] = n; };
const top = (m: Map_, n: number) => Object.fromEntries(Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, n));

// ---- one beacon ----
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|whatsapp|curl|wget|python|monitor/i;
const KINDS = new Set(["p", "gh", "reel", "ig", "dm", "share", "pay", "copy", "out", "q", "q0"]);
const NAMES: [RegExp, string][] = [[/instagram|^ig$/, "Instagram"], [/google/, "Google"], [/youtu/, "YouTube"], [/^t\.co$|twitter|^x(\.com)?$/, "X"], [/whatsapp|wa\.me/, "WhatsApp"], [/github/, "GitHub"], [/facebook|^fb/, "Facebook"], [/producthunt/, "Product Hunt"], [/reddit/, "Reddit"], [/linkedin|lnkd/, "LinkedIn"], [/telegram|^t\.me$/, "Telegram"], [/bing/, "Bing"], [/duckduckgo/, "DuckDuckGo"], [/chatgpt|openai/, "ChatGPT"], [/ycombinator/, "Hacker News"]];
export function sourceOf(ref: string, utm: string, ua: string, host: string) {
  let h = utm.toLowerCase().trim();
  if (!h) try { h = new URL(ref).hostname.replace(/^www\./, ""); } catch {}
  if (h && h === host.replace(/^www\./, "")) h = "";
  if (!h) h = /instagram/i.test(ua) ? "instagram" : /\bFBAN|FBAV/.test(ua) ? "facebook" : ""; // apps open links without telling where from
  if (!h) return "Direct";
  return NAMES.find(([re]) => re.test(h))?.[1] || h.replace(/[^\w.-]/g, "").slice(0, 40) || "Direct";
}
const cleanPath = (p: string) => (/^\/thanks\//.test(p) ? "/thanks" : /^\/[\w\-/.]{0,100}$/.test(p) ? p.replace(/(.)\/+$/, "$1") : "");
export function cleanEvents(list: unknown): Ev[] {
  const out: Ev[] = [];
  for (const x of Array.isArray(list) ? list.slice(0, 40) : []) {
    if (!Array.isArray(x) || !KINDS.has(x[0]) || typeof x[1] !== "string") continue;
    let v = x[1];
    if (x[0] === "q" || x[0] === "q0") { v = v.toLowerCase().replace(/\s+/g, " ").trim().slice(0, 40); if (v.includes("@") || /\d{7}/.test(v)) v = ""; } // never keep an email or phone number
    else if (x[0] === "out" || x[0] === "pay") v = v.replace(/[^\w.-]/g, "").slice(0, 60);
    else v = cleanPath(v);
    if (v) out.push([x[0], v]);
  }
  return out;
}
let known = "";
export async function record(b: any, req: { ip: string; ua: string; country: string; host: string }) {
  if (!req.ua || BOT.test(req.ua)) return;
  const e = cleanEvents(b?.e), z = Math.max(0, Math.min(1800, Math.round(Number(b?.z) || 0)));
  if (!e.length && !z) return;
  const t = Date.now(), hour = hourOf(t);
  const v = createHash("sha256").update([dayOf(t), process.env.SITE_ADMIN_PASSWORD, req.ip, req.ua].join("|")).digest("hex").slice(0, 10);
  const d: Dev = /ipad|tablet/i.test(req.ua) || (/android/i.test(req.ua) && !/mobile/i.test(req.ua)) ? "tablet" : /mobi|iphone|android/i.test(req.ua) ? "phone" : "pc";
  const hit: Hit = { t, v, d, c: /^[A-Z]{2}$/.test(req.country) ? req.country : "", e, ...(z ? { z } : {}), ...(b.n ? { s: sourceOf(String(b.r || ""), String(b.u || ""), req.ua, req.host) } : {}) };
  if (known !== hour) { await openHour(hour); known = hour; }
  await pushHit(hour, hit);
}

// ---- hours -> days ----
export function fold(day: Day, hour: string, hits: Hit[]) {
  if (day.hrs.includes(hour)) return;
  const i = Number(hour.slice(11, 13)), seen = new Set(day.u || []);
  for (const x of [...hits].reverse()) { // the list is newest first
    if (!seen.has(x.v)) { seen.add(x.v); day.hu[i]++; add(day.c, x.c || "??"); add(day.d, x.d); }
    if (x.s) { day.n++; add(day.s, x.s); }
    day.z += x.z || 0;
    for (const [k, v] of x.e) {
      if (k === "p") { day.h[i]++; add(day.p, v); }
      else if (k === "q") add(day.q, v);
      else if (k === "q0") add(day.q, "!" + v); // "!" = nothing was found
      else add(day.e, `${k} ${v}`);
    }
  }
  day.u = [...seen]; day.hrs.push(hour);
}
export async function rollUp(now = Date.now()) {
  const done = (await openHours()).filter((h) => now > hourEnd(h) + LATE);
  if (!done.length || (storeKind === "redis" && !(await tryLock("an", 60)))) return 0;
  for (const m of new Set(done.map((h) => h.slice(0, 7)))) {
    const month = await getAnMonth<Month>(m, {}), hours = done.filter((h) => h.startsWith(m));
    for (const h of hours) fold((month[h.slice(0, 10)] ??= empty()), h, await readHits<Hit>(h));
    // a finished day needs no visitor list any more, and only its biggest entries
    for (const [k, d] of Object.entries(month)) if (k < dayOf(now) && d.u) { delete d.u; d.p = top(d.p, 80); d.e = top(d.e, 100); d.q = top(d.q, 30); d.s = top(d.s, 30); d.c = top(d.c, 50); }
    await saveAnMonth(m, month);
    for (const h of hours) await dropHits(h);
  }
  return done.length;
}

// ---- what the Analytics page shows ----
export const RANGES = { today: 1, "7d": 7, "30d": 30, "90d": 90 } as const;
export type Range = keyof typeof RANGES;
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
const clicks = (d: Day, kind: string) => sum(Object.entries(d.e).filter(([k]) => k.startsWith(kind + " ")).map(([, n]) => n));
const rows = (m: Map_, n: number) => Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, n).map(([name, count]) => ({ name, n: count }));

export async function analytics(range: Range) {
  const now = Date.now(), days = RANGES[range];
  await rollUp(now).catch(() => 0);
  const key = (back: number) => dayOf(now - back * 24 * HOUR);
  const wanted = Array.from({ length: days * 2 }, (_, i) => key(days * 2 - 1 - i));
  // hours still open first, then the months: an hour folded in between is in the month and skipped here
  const open = await Promise.all((await openHours()).map(async (h) => [h, await readHits<Hit>(h)] as const));
  const months = [...new Set(wanted.map((d) => d.slice(0, 7)))];
  const all: Month = Object.assign({}, ...(await Promise.all(months.map((m) => getAnMonth<Month>(m, {})))));
  for (const [h, hits] of open) if (hits.length && wanted.includes(h.slice(0, 10))) fold((all[h.slice(0, 10)] ??= empty()), h, hits);
  const live = new Set(open.flatMap(([, hits]) => hits.filter((x) => now - x.t < 5 * 60e3).map((x) => x.v))).size;

  const cur = wanted.slice(days), before = wanted.slice(0, days), hourNow = Number(hourOf(now).slice(11));
  const get = (d: string) => all[d] || empty();
  const since = Object.keys(all).sort()[0] || "";
  const total = (list: string[], cutHour: boolean) => {
    const t = { visitors: 0, views: 0, visits: 0, seconds: 0, github: 0 };
    for (const k of list) { const d = get(k), c = (a: number[]) => sum(cutHour ? a.slice(0, hourNow + 1) : a); t.visitors += c(d.hu); t.views += c(d.h); t.visits += d.n; t.seconds += d.z; t.github += clicks(d, "gh"); }
    return t;
  };
  const m = { p: {} as Map_, e: {} as Map_, q: {} as Map_, s: {} as Map_, c: {} as Map_, d: {} as Map_ }, hours = Array(24).fill(0);
  for (const k of cur) { const d = get(k); d.h.forEach((n, i) => (hours[i] += n)); for (const f of ["p", "e", "q", "s", "c", "d"] as const) for (const [a, n] of Object.entries(d[f])) m[f][a] = (m[f][a] || 0) + n; }

  const [repos, orders] = await Promise.all([allRepos(), allOrders()]);
  const made = orders.filter((o) => { const d = dayOf(Date.parse(o.createdAt)); return d >= cur[0] && d <= cur[days - 1]; }), paid = made.filter((o) => isSold(o.status));
  const listings = repos.map((r) => { const at = "/r/" + r.slug; return { slug: r.slug, name: r.name, views: m.p[at] || 0, github: m.e["gh " + at] || 0, reel: m.e["reel " + at] || 0 }; })
    .filter((r) => r.views || r.github || r.reel).sort((a, b) => b.views - a.views || b.github - a.github).slice(0, 15);
  const kind = (k: string) => sum(Object.entries(m.e).filter(([a]) => a.startsWith(k + " ")).map(([, n]) => n));
  // compared only when the period before was counted completely; today is compared with yesterday up to this hour
  const prev = since && since < before[0] ? total(before, days === 1) : null;
  return {
    range, since, live, now: total(cur, false), prev,
    series: days === 1 ? get(cur[0]).h.map((views, i) => ({ at: `${cur[0]}T${String(i).padStart(2, "0")}`, views, visitors: get(cur[0]).hu[i], future: i > hourNow }))
      : cur.map((d) => ({ at: d, views: sum(get(d).h), visitors: sum(get(d).hu), future: false })),
    hours, listings, pages: rows(Object.fromEntries(Object.entries(m.p).filter(([p]) => !p.startsWith("/r/"))), 10),
    sources: rows(m.s, 10), countries: rows(m.c, 10), devices: rows(m.d, 3),
    searches: Object.entries(m.q).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([q, n]) => ({ q: q.replace(/^!/, ""), n, none: q[0] === "!" })),
    clicks: [["GitHub", "gh"], ["Reels", "reel"], ["Instagram page", "ig"], ["Instagram DM", "dm"], ["Shares", "share"], ["Pay buttons", "pay"], ["Copy buttons", "copy"], ["Other links", "out"]].map(([name, k]) => ({ name, n: kind(k) })).filter((x) => x.n),
    funnel: [{ name: "Opened Get featured", n: m.p["/feature"] || 0 }, { name: "Opened the form", n: m.p["/submit"] || 0 }, { name: "Orders made", n: made.length }, { name: "Orders paid", n: paid.length }],
    money: sum(paid.map((o) => o.amount)),
  };
}
export type Analytics = Awaited<ReturnType<typeof analytics>>;
