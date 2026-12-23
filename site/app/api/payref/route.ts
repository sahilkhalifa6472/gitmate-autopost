import { NextRequest } from "next/server";
import { getOrder, limited, saveOrder } from "@/lib/db";
import { bad, ip } from "@/lib/req";

// A buyer who paid by UPI sends the payment reference number, so the owner can find it in the bank app.
export async function POST(req: NextRequest) {
  if (await limited("ref:" + ip(req), 10, 3600)) return bad("Too many tries, try again later", 429);
  const b = await req.json().catch(() => ({}));
  const ref = String(b.ref || "").replace(/\s/g, "");
  if (!/^[a-z0-9]{8,35}$/i.test(ref)) return bad("Enter the reference number from your payment app (usually 12 digits)");
  const o = /^GM-[A-Z0-9]{5}$/.test(String(b.id)) ? await getOrder(b.id) : null;
  if (!o) return bad("Order not found", 404);
  if (o.status !== "unpaid") return bad("This order is already confirmed");
  const now = new Date().toISOString();
  o.payRef = ref; o.updatedAt = now; o.log.push(`${now} buyer sent UPI reference ${ref}`);
  await saveOrder(o);
  return Response.json({ ok: true });
}
