// Storage: Supabase or Upstash Redis on Vercel (see lib/kv.ts); a local JSON file when neither is set (dev only).
import { openKv } from "./kv";
import fs from "fs";
import path from "path";

const redis = openKv("no-store");
const P = "gm:"; // key prefix

const FILE = path.join(process.cwd(), ".data", "store.json");
function fileRead(): Record<string, any> {
  try { return JSON.parse(fs.readFileSync(FILE, "utf8")); } catch { return {}; }
}
function fileWrite(d: Record<string, any>) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(d, null, 1));
}

export const storeKind = redis ? "redis" : "file";

export async function get<T>(key: string, fallback: T): Promise<T> {
  if (redis) return ((await redis.get<T>(P + key)) ?? fallback) as T;
  const d = fileRead();
  return (d[key] ?? fallback) as T;
}

export async function set(key: string, value: unknown) {
  if (redis) { await redis.set(P + key, value); return; }
  const d = fileRead(); d[key] = value; fileWrite(d);
}

export async function pushLog(entry: unknown, max = 1500) {
  if (redis) { await redis.lpush(P + "logs", entry); await redis.ltrim(P + "logs", 0, max - 1); return; }
  const d = fileRead(); d.logs = [entry, ...(d.logs || [])].slice(0, max); fileWrite(d);
}

export async function pushList(key: string, entry: unknown, max = 500) {
  if (redis) { await redis.lpush(P + key, entry); await redis.ltrim(P + key, 0, max - 1); return; }
  const d = fileRead(); d[key] = [entry, ...(d[key] || [])].slice(0, max); fileWrite(d);
}
export async function getList(key: string, n = 200): Promise<any[]> {
  if (redis) return (await redis.lrange(P + key, 0, n - 1)) as any[];
  return (fileRead()[key] || []).slice(0, n);
}

// sets of handled ids (comments / DM messages we already answered)
export async function setHas(key: string, member: string): Promise<boolean> {
  if (redis) return (await redis.sismember(P + key, member)) === 1;
  return (fileRead()[key] || []).includes(member);
}
// which of these ids are in the set: one database call for the whole list
export async function setHasMany(key: string, members: string[]): Promise<Set<string>> {
  if (!members.length) return new Set();
  if (redis) { const r = await redis.smismember(P + key, members); return new Set(members.filter((_, i) => r[i] === 1)); }
  const have = new Set(fileRead()[key] || []);
  return new Set(members.filter((m) => have.has(m)));
}
export async function setRemove(key: string, member: string) {
  if (redis) { await redis.srem(P + key, member); return; }
  const d = fileRead(); d[key] = (d[key] || []).filter((x: string) => x !== member); fileWrite(d);
}
export async function setAdd(key: string, member: string) {
  if (redis) { await redis.sadd(P + key, member); return; }
  const d = fileRead(); d[key] = [...new Set([...(d[key] || []), member])]; fileWrite(d);
}

export async function getLogs(n = 500): Promise<any[]> {
  if (redis) return (await redis.lrange(P + "logs", 0, n - 1)) as any[];
  return (fileRead().logs || []).slice(0, n);
}

// simple lock so two cron calls never post at the same time
export async function lock(name: string, seconds: number): Promise<boolean> {
  if (redis) return (await redis.set(P + "lock:" + name, Date.now(), { nx: true, ex: seconds })) === "OK";
  const d = fileRead(); const k = "lock:" + name;
  if (d[k] && Date.now() - d[k] < seconds * 1000) return false;
  d[k] = Date.now(); fileWrite(d); return true;
}
export async function unlock(name: string) {
  if (redis) { await redis.del(P + "lock:" + name); return; }
  const d = fileRead(); delete d["lock:" + name]; fileWrite(d);
}

// counter with expiry (anti-block guard caps)
export async function incr(key: string, ttlSeconds: number): Promise<number> {
  if (redis) { const n = await redis.incr(P + key); if (n === 1) await redis.expire(P + key, ttlSeconds); return n; }
  const d = fileRead(); d[key] = (d[key] || 0) + 1; fileWrite(d); return d[key];
}

// read-only peek at the showcase site's data (same Redis, keys "gmsite:..."): never written from here
export async function siteHash<T>(key: string): Promise<Record<string, T>> {
  if (!redis) return {};
  return ((await redis.hgetall<Record<string, T>>("gmsite:" + key)) || {}) as Record<string, T>;
}
