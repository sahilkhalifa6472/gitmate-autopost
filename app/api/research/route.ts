import { allowed, loggedIn, deny } from "@/lib/guard";
import { changeResearch, getResearch, newId, parseResearch, Research } from "@/lib/research";
import { getQueue, log } from "@/lib/data";
import { getMeta } from "@/lib/stats";

export const dynamic = "force-dynamic";

// GET /api/research            : newest first
// GET /api/research?pending=1  : answers and notes from the owner that no Claude run has picked up yet
export async function GET(req: Request) {
  if (!(await allowed(req))) return deny();
  const l = await getResearch();
  const pending = new URL(req.url).searchParams.get("pending");
  // pictures for the reels named in the numbers
  if (!pending && l.some((r) => r.numbers?.some((n) => n.item_id))) {
    const [q, meta] = await Promise.all([getQueue(), getMeta()]);
    for (const r of l) for (const n of r.numbers || []) {
      const i = n.item_id ? q.find((x) => x.id === n.item_id) : undefined;
      if (i?.media_id) (n as any).thumb = meta[`ig:${i.media_id}`]?.thumb;
    }
  }
  return Response.json({ items: pending ? l.filter((r) => r.reply && !r.ack) : l, open: l.filter((r) => r.question && !r.reply).length });
}

// Claude (QUEUE_KEY): POST { title, kind?, source?, summary?, learned: [], numbers?: [{label,value,sub?,item_id?}], question?: {text, options: []} }
//                     POST { action: "ack", id, text? } after using an answer
// Owner (logged-in app or dashboard only): POST { action: "reply", id, text } · POST { action: "note", text }
export async function POST(req: Request) {
  if (!(await allowed(req))) return deny();
  const b = await req.json().catch(() => ({}));
  const text = typeof b.text === "string" ? b.text.trim().slice(0, 1000) : "";
  try {
    if (b.action === "reply" || b.action === "note") {
      // an answer counts as the owner's word, so the automation key can't write one
      if (!(await loggedIn())) return deny();
      if (!text) return Response.json({ error: "write something first" }, { status: 400 });
      const at = new Date().toISOString();
      const item = await changeResearch((l) => {
        if (b.action === "note") {
          const n: Research = { id: newId(), kind: "note", title: "Your note", learned: [], reply: { text, at }, at };
          l.unshift(n); return n;
        }
        const r = l.find((x) => x.id === String(b.id));
        if (r) { r.reply = { text, at }; delete r.ack; }
        return r;
      });
      if (!item) return Response.json({ error: "not found" }, { status: 404 });
      await log("info", `Research: owner ${b.action === "note" ? "wrote a note" : `answered "${item.title}"`}`);
      return Response.json({ ok: true, item });
    }
    if (b.action === "ack") {
      const item = await changeResearch((l) => {
        const r = l.find((x) => x.id === String(b.id));
        if (r) r.ack = { text: text || undefined, at: new Date().toISOString() };
        return r;
      });
      return item ? Response.json({ ok: true, item }) : Response.json({ error: "not found" }, { status: 404 });
    }
    const r = parseResearch(b);
    if (typeof r === "string") return Response.json({ error: r }, { status: 400 });
    await changeResearch((l) => { l.unshift(r); });
    await log("info", `Research added: ${r.title}`);
    return Response.json({ ok: true, item: r });
  } catch (e: any) {
    return Response.json({ error: String(e?.message || e).slice(0, 200) }, { status: 503 });
  }
}
