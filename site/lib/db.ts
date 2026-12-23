// Storage: the SAME database as the git.mate dashboard (Supabase or Upstash Redis, see kv.ts), but every key starts with "gmsite:"
// (the dashboard uses "gm:"), so the two never touch each other's data.
// Without database env vars (local dev) it falls back to a JSON file.
import { unstable_cache } from "next/cache";
import { openKv } from "./kv";
import fs from "fs";
import path from "path";
import type { Collection, Order, Repo, Settings } from "./types";
import type { Template } from "./tpl";
import { DEFAULT_SETTINGS } from "./types";
import { isSold } from "./offer";

// cache "default" (not "no-store"): no-store made every page render on each visit; pages now
// rebuild on their revalidate timer / admin revalidate, while database reads themselves stay uncached.
export const redis = openKv("default");
const P = "gmsite:";
export const storeKind = redis ? "redis" : "file";
export const dbMissing = !redis && !!process.env.VERCEL;

const FILE = path.join(process.cwd(), ".data", "site.json");
const fr = (): Record<string, any> => { try { return JSON.parse(fs.readFileSync(FILE, "utf8")); } catch { return {}; } };
const fw = (d: Record<string, any>) => {
  if (process.env.VERCEL) throw new Error("NO_DB"); fs.mkdirSync(path.dirname(FILE), { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(d)); };

async function hall<T>(key: string): Promise<Record<string, T>> {
  if (redis) return ((await redis.hgetall<Record<string, T>>(P + key)) || {}) as Record<string, T>;
  return fr()[key] || {};
}
async function hget<T>(key: string, f: string): Promise<T | null> {
  if (redis) return (await redis.hget<T>(P + key, f)) ?? null;
  return (fr()[key] || {})[f] ?? null;
}
async function hset(key: string, f: string, v: unknown) {
  if (redis) { await redis.hset(P + key, { [f]: v }); return; }
  const d = fr(); d[key] = { ...(d[key] || {}), [f]: v }; fw(d);
}
async function hdel(key: string, f: string) {
  if (redis) { await redis.hdel(P + key, f); return; }
  const d = fr(); if (d[key]) delete d[key][f]; fw(d);
}
async function kget<T>(key: string, fb: T): Promise<T> {
  if (redis) return ((await redis.get<T>(P + key)) ?? fb) as T;
  return (fr()[key] ?? fb) as T;
}
async function kset(key: string, v: unknown) {
  if (redis) { await redis.set(P + key, v); return; }
  const d = fr(); d[key] = v; fw(d);
}

// repos
export async function allRepos(): Promise<Repo[]> {
  return Object.values(await hall<Repo>("repos")).sort((a, b) => b.addedAt.localeCompare(a.addedAt));
}
export async function liveRepos() { return (await allRepos()).filter((r) => r.status === "live"); }
export const getRepo = (slug: string) => hget<Repo>("repos", slug);
export const saveRepo = (r: Repo) => hset("repos", r.slug, r);
export const deleteRepo = (slug: string) => hdel("repos", slug);

// What the PUBLIC pages read: kept for a day and shared by all pages, so one page rebuild no longer reads every
// listing from the database again. revalidateAll() (every admin save, new reel listings, blog API) clears it at once.
// Admin, cron and API code must keep using the direct functions above/below.
export const SITE_TAG = "site-data";
const shared = <T,>(name: string, f: () => Promise<T>) => (redis ? unstable_cache(f, [name], { revalidate: 86400, tags: [SITE_TAG] }) : f);
export const pubRepos = shared("repos", () => liveRepos());
export const pubSettings = shared("settings", () => getSettings());
export const pubCollections = shared("collections", () => getCollections());
export const pubTemplates = shared("templates", () => getTemplates());

// orders
export async function allOrders(): Promise<Order[]> {
  return Object.values(await hall<Order>("orders")).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
export const soldCount = async () => (await allOrders()).filter((o) => isSold(o.status)).length;
export const pubSold = shared("sold", () => soldCount());
export const getOrder = (id: string) => hget<Order>("orders", id);
export const saveOrder = (o: Order) => hset("orders", o.id, o);

// waitlist: email -> joined at
export async function addWaitlist(email: string) {
  const at = new Date().toISOString();
  if (redis) { await redis.hsetnx(P + "waitlist", email, at); return; }
  const d = fr(); d.waitlist = d.waitlist || {}; d.waitlist[email] = d.waitlist[email] || at; fw(d);
}
export async function waitlist(): Promise<[string, string][]> {
  return Object.entries(await hall<string>("waitlist")).sort((a, b) => b[1].localeCompare(a[1]));
}
export async function waitlistCount() {
  if (redis) return await redis.hlen(P + "waitlist");
  return Object.keys(fr().waitlist || {}).length;
}

// settings + collections
export async function getSettings(): Promise<Settings> { return { ...DEFAULT_SETTINGS, ...(await kget<Partial<Settings>>("settings", {})) }; }
export const saveSettings = (s: Settings) => kset("settings", s);
export const getCollections = () => kget<Collection[]>("collections", []);
export const saveCollections = (c: Collection[]) => kset("collections", c);

// custom listing-page templates (built-in ones are in lib/tpl.ts)
export const getTemplates = () => kget<Template[]>("templates", []);
export const saveTemplates = (t: Template[]) => kset("templates", t);

// simple fixed-window rate limit (per ip + action)
export async function limited(key: string, max: number, seconds: number) {
  if (!redis) return false;
  const k = P + "rl:" + key;
  const n = await redis.incr(k);
  if (n === 1) await redis.expire(k, seconds);
  return n > max;
}

// READ-ONLY look at the dashboard's reel queue ("gm:queue") so every posted repo reel gets a listing.
// The site never writes any "gm:" key.
export async function dashQueue(): Promise<any[]> {
  if (redis) return ((await redis.get<any[]>("gm:queue")) || []) as any[];
  return fr().dashQueue || [];
}
export const getReelSkip = () => kget<string[]>("reelSkip", []);
export const saveReelSkip = (s: string[]) => kset("reelSkip", s);
// true once per `seconds` window (Redis NX key); false without Redis
export async function tryLock(name: string, seconds: number) {
  if (!redis) return false;
  return (await redis.set(P + "lock:" + name, Date.now(), { nx: true, ex: seconds })) === "OK";
}

// visit counts (lib/an.ts): one list per hour, so many visitors can write at the same moment without losing a hit
export async function pushHit(hour: string, hit: unknown) {
  if (redis) { await redis.lpush(P + "an:h:" + hour, hit); return; }
  const d = fr(); const k = "an:h:" + hour; d[k] = [hit, ...(d[k] || [])]; fw(d);
}
export async function readHits<T>(hour: string): Promise<T[]> {
  if (redis) return (await redis.lrange(P + "an:h:" + hour, 0, 49999)) as T[];
  return fr()["an:h:" + hour] || [];
}
export async function dropHits(hour: string) {
  if (redis) await redis.del(P + "an:h:" + hour); else { const d = fr(); delete d["an:h:" + hour]; fw(d); }
  await hdel("an:open", hour);
}
export const openHour = (hour: string) => hset("an:open", hour, 1);
export const openHours = async () => Object.keys(await hall<number>("an:open")).sort();
export const getAnMonth = <T>(m: string, fb: T) => kget<T>("an:m:" + m, fb);
export const saveAnMonth = (m: string, v: unknown) => kset("an:m:" + m, v);
// READ-ONLY: the dashboard's hourly Instagram + YouTube view counts
export async function dashStats(): Promise<{ hist: any[]; meta: Record<string, any> }> {
  if (!redis) { const d = fr(); return { hist: d.dashHist || [], meta: d.dashMeta || {} }; }
  const [hist, meta] = await Promise.all([redis.get<any[]>("gm:stats_hist"), redis.get<Record<string, any>>("gm:stats_meta")]);
  return { hist: hist || [], meta: meta || {} };
}
