// Owner rule 2026-12-21: the moment an order is marked paid, its repos get a live listing (paid repo featured,
// the free buy-1-get-1 repo listed too). The reel itself is made by the dashboard's daily task, which books its
// Instagram date (1 paid reel a day); the video shows on the listing as soon as it is made (see reels.ts).
import { allRepos, saveRepo } from "./db";
import { draftFromLink } from "./build";
import type { Order } from "./types";

export async function listPaidOrder(o: Order) {
  const have = new Map((await allRepos()).map((r) => [r.repo.toLowerCase(), r]));
  const done: string[] = [];
  for (const it of o.repos) {
    const key = (/github\.com\/([\w.-]+\/[\w.-]+)/i.exec(it.url)?.[1] || "").toLowerCase().replace(/\.git$/, "");
    if (!key) continue;
    const r = have.get(key);
    if (r) {
      if (r.status !== "live" || (!it.free && !r.featured)) { await saveRepo({ ...r, status: "live", featured: r.featured || !it.free, fromDm: true }); done.push(r.slug); }
      continue;
    }
    try {
      const d = await draftFromLink(it.url);
      await saveRepo({ ...d, status: "live", featured: !it.free, fromDm: true });
      done.push(d.slug);
    } catch (e: any) { o.log.push(`${new Date().toISOString()} listing failed for ${it.url}: ${String(e.message).slice(0, 120)}`); }
  }
  return done;
}

// The reel date the dashboard booked for this order (dashboard key gm:orders, READ-ONLY here)
export async function bookedDate(id: string): Promise<{ date?: string; status?: string } | null> {
  const { redis } = await import("./db");
  if (!redis) return null;
  try {
    const all = (await redis.get<{ id: string; date?: string; status?: string }[]>("gm:orders")) || [];
    const o = all.find((x) => x.id === "site:" + id);
    return o ? { date: o.date, status: o.status } : null;
  } catch { return null; }
}
