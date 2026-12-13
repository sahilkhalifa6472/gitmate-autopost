import { NextRequest } from "next/server";
import { getOrder, saveOrder } from "@/lib/db";
import { bad } from "@/lib/req";
const ST = ["unpaid", "paid", "approved", "live", "rejected"];
export async function POST(req: NextRequest) {
  const { id, status, note } = await req.json().catch(() => ({}));
  const o = await getOrder(String(id));
  if (!o) return bad("Not found", 404);
  const now = new Date().toISOString();
  if (status) { if (!ST.includes(status)) return bad("Bad status"); o.status = status; o.log.push(`${now} ${status}`); }
  if (note) o.log.push(`${now} note: ${String(note).slice(0, 300)}`);
  o.updatedAt = now; await saveOrder(o);
  return Response.json({ ok: true, order: o });
}
