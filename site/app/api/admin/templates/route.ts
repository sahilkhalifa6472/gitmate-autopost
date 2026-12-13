import { NextRequest } from "next/server";
import { getTemplates, saveTemplates } from "@/lib/db";
import { revalidateAll } from "@/lib/build";
import { bad } from "@/lib/req";
import { clean, PRESETS } from "@/lib/tpl";
// Save / delete the owner's custom listing-page templates
export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => ({}));
  const list = await getTemplates();
  if (b.action === "save") {
    const t = clean(b.tpl || {});
    if (PRESETS.some((p) => p.id === t.id)) return bad("Built-in templates can't be overwritten. Duplicate it first.");
    if (!t.rows.length) return bad("Add at least one widget");
    const next = [...list.filter((x) => x.id !== t.id), t].slice(-50);
    await saveTemplates(next); revalidateAll();
    return Response.json({ ok: true, tpl: t });
  }
  if (b.action === "delete") { await saveTemplates(list.filter((x) => x.id !== b.id)); revalidateAll(); return Response.json({ ok: true }); }
  return bad("Unknown action");
}
