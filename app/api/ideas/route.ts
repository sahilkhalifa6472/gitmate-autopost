import { allowed, deny } from "@/lib/guard";
import { getIdeas, saveIdeas, kindOf, urlIn, preview, Idea } from "@/lib/ideas";
import { log } from "@/lib/data";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

// GET /api/ideas[?status=new] : newest first (the daily task takes the OLDEST "new" one)
export async function GET(req: Request) {
  if (!(await allowed(req))) return deny();
  const st = new URL(req.url).searchParams.get("status");
  const l = await getIdeas();
  return Response.json({ ideas: st ? l.filter((i) => i.status === st) : l });
}

// POST { url | text, note? } : phone app share sheet ("make a reel of this in our style")
export async function POST(req: Request) {
  if (!(await allowed(req))) return deny();
  const b = await req.json().catch(() => ({}));
  const url = urlIn(String(b.url || b.text || ""));
  if (!url) return Response.json({ error: "no link found in the shared text" }, { status: 400 });
  const l = await getIdeas();
  const dup = l.find((i) => i.url.replace(/\/+$/, "").toLowerCase() === url.replace(/\/+$/, "").toLowerCase() && i.status !== "skipped");
  if (dup) return Response.json({ ok: true, idea: dup, duplicate: true });
  const idea: Idea = { id: Date.now().toString(36), url, kind: kindOf(url), note: typeof b.note === "string" && b.note.trim() ? b.note.trim().slice(0, 500) : undefined, status: "new", at: new Date().toISOString() };
  Object.assign(idea, await preview(idea));
  await saveIdeas([idea, ...(await getIdeas())]);
  await log("info", `Idea added from the phone: ${idea.title || url}`);
  return Response.json({ ok: true, idea });
}

// PATCH { id, status?, item_id?, slug?, note?, error? } (app: skip / back to new; daily task: making / done)
export async function PATCH(req: Request) {
  if (!(await allowed(req))) return deny();
  const b = await req.json().catch(() => ({}));
  const l = await getIdeas();
  const i = l.find((x) => x.id === String(b.id));
  if (!i) return Response.json({ error: "not found" }, { status: 404 });
  if (b.delete === true) { await saveIdeas(l.filter((x) => x !== i)); return Response.json({ ok: true }); }
  if (["new", "making", "done", "skipped"].includes(b.status)) i.status = b.status;
  if (b.item_id != null) i.item_id = Number(b.item_id) || undefined;
  if (typeof b.slug === "string") i.slug = b.slug.slice(0, 80);
  if (typeof b.note === "string") i.note = b.note.slice(0, 500) || undefined;
  if (typeof b.error === "string") i.error = b.error.slice(0, 300) || undefined;
  i.updated_at = new Date().toISOString();
  await saveIdeas(l);
  return Response.json({ ok: true, idea: i });
}
