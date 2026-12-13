import { NextRequest } from "next/server";
import { deleteRepo, getRepo, saveRepo } from "@/lib/db";
import { draftFromLink, revalidateAll } from "@/lib/build";
import { slugify } from "@/lib/format";
import { bad } from "@/lib/req";
import type { Repo } from "@/lib/types";
export const maxDuration = 30;
export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => ({}));
  try {
    if (b.action === "draft") {
      const d = await draftFromLink(String(b.link || ""));
      const old = await getRepo(d.slug);
      return Response.json({ repo: old && old.repo === d.repo ? { ...old, gh: d.gh, ghAt: d.ghAt, images: old.images.length ? old.images : d.images } : d, existing: !!(old && old.repo === d.repo) });
    }
    if (b.action === "save") {
      const r = b.repo as Repo;
      if (!r?.repo || !r.name) return bad("Name and repo are needed");
      r.slug = slugify(r.slug || r.name);
      if (!r.slug) return bad("Bad slug");
      if (b.oldSlug && b.oldSlug !== r.slug) await deleteRepo(b.oldSlug);
      r.images = (r.images || []).filter(Boolean).slice(0, 12);
      r.cover = r.cover || r.images[0] || "";
      r.ease = Math.min(5, Math.max(1, +r.ease || 4));
      for (const k of ["tplDesktop", "tplPhone"] as const) r[k] = String(r[k] || "").replace(/[^a-z0-9-]/g, "").slice(0, 40) || undefined;
      if (r.compare) { const c = r.compare; r.compare = c.a && c.b ? { a: String(c.a).slice(0, 40), av: String(c.av || "").slice(0, 20), b: String(c.b).slice(0, 40), bv: String(c.bv || "").slice(0, 20), pct: Math.min(100, Math.max(1, +c.pct || 50)), note: String(c.note || "").slice(0, 140) } : undefined; }
      await saveRepo(r); revalidateAll();
      return Response.json({ ok: true, repo: r });
    }
    if (b.action === "delete") { await deleteRepo(String(b.slug)); revalidateAll(); return Response.json({ ok: true }); }
    return bad("Unknown action");
  } catch (e: any) { return bad(e.message || "Failed", 500); }
}
