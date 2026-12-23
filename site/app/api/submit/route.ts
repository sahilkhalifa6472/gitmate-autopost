import { NextRequest } from "next/server";
import { dbMissing, getSettings, limited, saveOrder, soldCount } from "@/lib/db";
import { parseRepo } from "@/lib/github";
import { bad, EMAIL, ip } from "@/lib/req";
import { applyOffer } from "@/lib/offer";
import type { Order } from "@/lib/types";

const code = () => "GM-" + Array.from(crypto.getRandomValues(new Uint8Array(5))).map((b) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 32]).join("");
export async function POST(req: NextRequest) {
  if (dbMissing) return bad("Submissions open in a few minutes. Please try again soon.", 503);
  if (await limited("sub:" + ip(req), 6, 3600)) return bad("Too many submissions, try again later", 429);
  const b = await req.json().catch(() => ({}));
  const s = applyOffer(await getSettings(), await soldCount());
  const links: string[] = (Array.isArray(b.repos) ? b.repos : []).slice(0, s.bogo ? 2 : 1);
  const repos = links.map((l) => parseRepo(String(l))).filter(Boolean) as string[];
  if (!repos.length) return bad("Paste a GitHub repo link like github.com/you/your-app");
  const email = String(b.email || "").trim().toLowerCase();
  const handle = String(b.ig || "").replace(/[^\w.@]/g, "").slice(0, 40);
  if (!handle.replace(/[@.]/g, "")) return bad("Please enter your Instagram handle, we message you there");
  if (email && !EMAIL.test(email)) return bad("Please enter a valid email, or leave it empty");
  // basic public info for the order card (best effort, never blocks the order)
  const info = await Promise.all(repos.map(async (r, i) => {
    const url = "https://github.com/" + r;
    try {
      const h: Record<string, string> = { "user-agent": "gitmate-site", accept: "application/vnd.github+json" };
      if (process.env.GITHUB_TOKEN) h.authorization = "Bearer " + process.env.GITHUB_TOKEN;
      const g = await fetch("https://api.github.com/repos/" + r, { headers: h, cache: "no-store" });
      if (g.status === 404) throw new Error("404");
      const j = g.ok ? await g.json() : {};
      return { url, name: j.name || r.split("/")[1], stars: j.stargazers_count, image: j.owner?.avatar_url || "", free: i > 0 };
    } catch (e: any) { if (e.message === "404") throw new Error(`${r} is not public or does not exist`); return { url, name: r.split("/")[1], free: i > 0 }; }
  })).catch((e) => e as Error);
  if (info instanceof Error) return bad(info.message);
  const now = new Date().toISOString();
  const o: Order = { id: code(), repos: info, email, ig: handle, note: String(b.note || "").slice(0, 600), status: "unpaid", amount: s.price, createdAt: now, updatedAt: now, log: [now + " submitted"] };
  await saveOrder(o);
  return Response.json({ ok: true, id: o.id });
}
