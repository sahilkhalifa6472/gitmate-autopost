import { NextRequest } from "next/server";
import { getOrder, saveOrder } from "@/lib/db";
import { bad } from "@/lib/req";
import { listPaidOrder } from "@/lib/paid";
import { revalidateAll } from "@/lib/build";
const ST = ["unpaid", "paid", "approved", "live", "rejected"];
export async function POST(req: NextRequest) {
  const { id, status, note } = await req.json().catch(() => ({}));
  const o = await getOrder(String(id));
  if (!o) return bad("Not found", 404);
  const now = new Date().toISOString();
  if (status) { if (!ST.includes(status)) return bad("Bad status"); o.status = status; o.log.push(`${now} ${status}`); }
  if (note) o.log.push(`${now} note: ${String(note).slice(0, 300)}`);
  // paid / approved: the listing goes live right away (the dashboard books the reel + Instagram date)
  if (status === "paid" || status === "approved") {
    const slugs = await listPaidOrder(o).catch((e) => { o.log.push(`${now} listing error: ${String(e?.message || e).slice(0, 120)}`); return [] as string[]; });
    if (slugs.length) { o.log.push(`${now} listing live: ${slugs.join(", ")}`); revalidateAll(); }
  }
  o.updatedAt = now; await saveOrder(o);
  if (status) revalidateAll(); // launch spots left are shown on public pages
  return Response.json({ ok: true, order: o });
}
