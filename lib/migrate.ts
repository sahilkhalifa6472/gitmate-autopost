// One-time copy of ALL keys (dashboard "gm:", site "gmsite:", anything else) from Upstash to Supabase.
// Source: Upstash itself, or its backup file while Upstash is suspended. Upstash is only read, never changed
// (except the short "tick" lock, so the cron doesn't write during a live copy).
// Order: copy -> read everything back and compare -> only then mark Supabase as in use.
import { supabaseRun, supabaseReady, upstashRest } from "./kv";
import { parseRdb, type Entry } from "./rdb";

async function up(cmds: (string | number)[][]): Promise<any[]> {
  if (!upstashRest) throw new Error("Upstash is not connected");
  const r = await fetch(`${upstashRest.url}/pipeline`, { method: "POST", cache: "no-store", headers: { authorization: `Bearer ${upstashRest.token}` }, body: JSON.stringify(cmds) });
  const j = await r.json().catch(() => null);
  const err = !Array.isArray(j) ? j?.error || `status ${r.status}` : j.find((x) => x.error)?.error;
  if (err) throw new Error(`Upstash: ${String(err).slice(0, 200)}`);
  return j.map((x: any) => x.result);
}

export async function readUpstash(): Promise<Entry[]> {
  const keys = new Set<string>(); let cur = "0";
  do { const [[next, ks]] = await up([["SCAN", cur, "COUNT", 500]]); cur = String(next); for (const k of ks) keys.add(k); } while (cur !== "0");
  const out: Entry[] = []; const all = [...keys];
  for (let i = 0; i < all.length; i += 20) {
    const ks = all.slice(i, i + 20);
    const meta = await up(ks.flatMap((k) => [["TYPE", k], ["PTTL", k]]));
    const now = Date.now();
    const live = ks.map((k, n) => ({ k, t: meta[n * 2] as string, ttl: Number(meta[n * 2 + 1]) })).filter((x) => x.t !== "none");
    const cmd: Record<string, (k: string) => (string | number)[]> = { string: (k) => ["GET", k], hash: (k) => ["HGETALL", k], set: (k) => ["SMEMBERS", k], list: (k) => ["LRANGE", k, 0, -1] };
    for (const x of live) if (!cmd[x.t]) throw new Error(`key "${x.k}" has a type we don't know (${x.t})`);
    const vals = live.length ? await up(live.map((x) => cmd[x.t](x.k))) : [];
    live.forEach((x, n) => {
      const v = vals[n]; if (v == null) return; // expired meanwhile
      const e = x.ttl > 0 ? { k: x.k, exp: now + x.ttl } : { k: x.k };
      if (x.t === "hash") { const o: Record<string, string> = Object.create(null); for (let a = 0; a < v.length; a += 2) o[v[a]] = v[a + 1]; out.push({ ...e, t: "hash", v: o }); }
      else out.push({ ...e, t: x.t, v } as Entry);
    });
  }
  return out;
}

const canon = (t: string, v: any) => JSON.stringify(t === "set" ? [...v].sort() : t === "hash" ? Object.keys(v).sort().map((f) => [f, v[f]]) : v);

export async function copyIn(entries: Entry[]) {
  if (await supabaseReady("no-store")) throw new Error("Supabase is already in use, nothing was copied");
  // locks and counters that ran out don't matter; only plain values can expire in our data
  const data = entries.filter((e) => e.k !== "gm:lock:tick").filter((e) => !e.exp || e.exp > Date.now() + 60e3);
  if (data.some((e) => e.exp && e.t !== "string")) throw new Error("a list/set/hash with an expiry is not supported");
  // an empty or wrong file must never replace the real data
  if (!data.some((e) => e.k === "gm:queue") || !data.some((e) => e.k === "gm:config")) throw new Error("the reel queue or settings are missing in this data, so it was not used");
  await supabaseRun({ op: "wipe" }, "no-store");
  let batch: Entry[] = [], size = 0;
  const flush = async () => { if (batch.length) await supabaseRun({ op: "import", items: batch }, "no-store"); batch = []; size = 0; };
  for (const e of data) { batch.push(e); size += JSON.stringify(e.v).length; if (size > 400_000 || batch.length >= 100) await flush(); }
  await flush();
  for (let i = 0; i < data.length; i += 40) {
    const part = data.slice(i, i + 40);
    const back = new Map(((await supabaseRun({ op: "dump", keys: part.map(({ k, t }) => ({ k, t })) }, "no-store")) as { k: string; v: any }[]).map((x) => [x.k, x.v]));
    for (const e of part) if (back.get(e.k) == null || canon(e.t, back.get(e.k)) !== canon(e.t, e.v)) throw new Error(`check failed for "${e.k}": the old database stays in use`);
  }
  await supabaseRun({ op: "ready" }, "no-store");
  const val = (k: string) => { const e = data.find((x) => x.k === k); try { return e?.t === "string" ? JSON.parse(e.v) : e?.v; } catch { return null; } };
  const count = (k: string) => { const v = val(k); return v ? Object.keys(v).length : 0; };
  return { keys: data.length, reels: count("gm:queue"), ideas: count("gm:ideas"), orders: count("gm:orders"), leads: count("gm:leads"), chats: data.filter((e) => e.k.startsWith("gm:lchat:")).length, listings: count("gmsite:repos"), posts: count("gmsite:posts") };
}

export async function copyFromUpstash() {
  const [locked] = await up([["SET", "gm:lock:tick", Date.now(), "NX", "EX", 120]]);
  if (locked !== "OK") throw new Error("a posting run is busy, try again in a few minutes");
  try { return await copyIn(await readUpstash()); }
  finally { await up([["DEL", "gm:lock:tick"]]).catch(() => {}); }
}
export const copyFromFile = (file: Uint8Array) => copyIn(parseRdb(file));

export async function upstashState() {
  if (!upstashRest) return "not connected";
  try { await up([["GET", "gm:lock:none"]]); return "ok"; } catch (e: any) { return String(e.message); }
}
