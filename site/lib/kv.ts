// Database client with the few Redis commands we use. Two backends:
//  - Supabase (free plan): supabase/setup.sql, env SUPABASE_URL + SUPABASE_SECRET_KEY
//  - Upstash Redis (old): KV_REST_API_URL + KV_REST_API_TOKEN
// With both set, Upstash stays in use until the data copy (/database page) has finished and was checked; then every
// instance moves to Supabase by itself. SAME FILE in lib/kv.ts and site/lib/kv.ts (two Vercel projects): change both.
import { Redis } from "@upstash/redis";

const env = process.env;
const upUrl = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL;
const upToken = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
const sbUrl = (env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/+$/, "");
const sbKey = env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY || "";
export const hasSupabase = !!(sbUrl && sbKey);
export const upstashRest = upUrl && upToken ? { url: upUrl.replace(/\/+$/, ""), token: upToken } : null;

// same rules as the Upstash client: text stays text, everything else is JSON
const ser = (v: unknown) => (typeof v === "string" ? v : JSON.stringify(v));
const de = (s: string | null): any => {
  if (s == null) return null;
  try { const v = JSON.parse(s); return typeof v === "number" && String(v) !== s ? s : v; } catch { return s; }
};

export class KvError extends Error { constructor(msg: string, public code = "") { super(msg); } }
export async function supabaseRun(c: Record<string, unknown>, cache?: RequestCache): Promise<any> {
  const r = await fetch(`${sbUrl}/rest/v1/rpc/kv_run`, {
    method: "POST", cache, body: JSON.stringify({ c }),
    // new keys (sb_secret_...) go in "apikey" only; the older service_role key is a JWT and also needs the bearer
    headers: { "content-type": "application/json", apikey: sbKey, ...(sbKey.startsWith("ey") ? { authorization: `Bearer ${sbKey}` } : {}) },
  });
  const t = await r.text();
  if (!r.ok) { let j: any = {}; try { j = JSON.parse(t); } catch {} throw new KvError(`Supabase ${r.status}: ${String(j.message || t).slice(0, 200)}`, j.code || ""); }
  return t ? JSON.parse(t) : null;
}

type SetOpts = { nx?: boolean; ex?: number };
export interface Kv {
  get<T>(k: string): Promise<T | null>;
  set(k: string, v: unknown, o?: SetOpts): Promise<string | null>;
  del(k: string): Promise<unknown>;
  incr(k: string): Promise<number>;
  expire(k: string, seconds: number): Promise<unknown>;
  lpush(k: string, v: unknown): Promise<unknown>;
  ltrim(k: string, from: 0, to: number): Promise<unknown>;
  lrange(k: string, from: 0, to: number): Promise<unknown[]>;
  sadd(k: string, m: string): Promise<unknown>;
  srem(k: string, m: string): Promise<unknown>;
  sismember(k: string, m: string): Promise<number>;
  smismember(k: string, ms: string[]): Promise<number[]>;
  hgetall<T>(k: string): Promise<T | null>;
  hget<T>(k: string, f: string): Promise<T | null>;
  hset(k: string, o: Record<string, unknown>): Promise<unknown>;
  hsetnx(k: string, f: string, v: unknown): Promise<unknown>;
  hdel(k: string, f: string): Promise<unknown>;
  hlen(k: string): Promise<number>;
}

function supabase(cache?: RequestCache): Kv {
  const run = (c: Record<string, unknown>) => supabaseRun(c, cache);
  // big values (queue, leads, stats) are kept in memory with their version; the database is asked every time, but
  // sends the value again only when it changed. So reads are always fresh and cost almost no egress.
  const mem = new Map<string, { ver: number; v: string }>();
  return {
    async get(k) {
      const m = mem.get(k);
      const r = await run({ op: "get", k, ...(m ? { ver: m.ver } : {}) });
      if (!r) { mem.delete(k); return null; }
      if (r.same) return de(m!.v);
      mem.delete(k);
      if (r.v.length > 1000) { mem.set(k, r); if (mem.size > 40) mem.delete(mem.keys().next().value!); }
      return de(r.v);
    },
    async set(k, v, o) { return (await run({ op: "set", k, v: ser(v), ...o })) ? "OK" : null; },
    del: (k) => run({ op: "del", k }),
    incr: (k) => run({ op: "incr", k }),
    expire: (k, ex) => run({ op: "expire", k, ex }),
    lpush: (k, v) => run({ op: "lpush", k, v: ser(v) }),
    ltrim: (k, _from, to) => run({ op: "ltrim", k, n: to + 1 }),
    lrange: async (k, _from, to) => (await run({ op: "lrange", k, n: to + 1 })).map(de),
    sadd: (k, m) => run({ op: "sadd", k, m }),
    srem: (k, m) => run({ op: "srem", k, m }),
    sismember: async (k, m) => (await run({ op: "smismember", k, ms: [m] }))[0],
    smismember: (k, ms) => run({ op: "smismember", k, ms }),
    async hgetall(k) { const r = await run({ op: "hgetall", k }); return r && (Object.fromEntries(Object.entries(r).map(([f, v]) => [f, de(v as string)])) as any); },
    hget: async (k, f) => de(await run({ op: "hget", k, f })),
    hset: (k, o) => run({ op: "hset", k, o: Object.fromEntries(Object.entries(o).map(([f, v]) => [f, ser(v)])) }),
    hsetnx: (k, f, v) => run({ op: "hsetnx", k, f, v: ser(v) }),
    hdel: (k, f) => run({ op: "hdel", k, f }),
    hlen: (k) => run({ op: "hlen", k }),
  };
}

// Has the copy finished? null = setup.sql was not run yet. Any other problem throws: guessing here could split the data.
export async function supabaseReady(cache?: RequestCache): Promise<boolean | null> {
  try { return !!(await supabaseRun({ op: "get", k: "_ready" }, cache)); }
  catch (e: any) { if (e.code === "PGRST202") return null; throw e; }
}

export function openKv(cache?: RequestCache): Kv | null {
  const up = upstashRest ? (new Redis({ ...upstashRest, ...(cache ? { cache } : {}) }) as unknown as Kv) : null;
  if (!hasSupabase) return up;
  const sb = supabase(cache);
  if (!up) return sb;
  let ready = false, asked = 0;
  const pick = async () => {
    if (!ready && Date.now() - asked > 5000) { ready = !!(await supabaseReady(cache)); asked = Date.now(); }
    return ready ? sb : up;
  };
  return new Proxy({} as Kv, { get: (_t, m) => (m === "then" ? undefined : async (...a: unknown[]) => ((await pick()) as any)[m](...a)) });
}
