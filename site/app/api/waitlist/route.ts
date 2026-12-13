import { NextRequest } from "next/server";
import { addWaitlist, limited } from "@/lib/db";
import { bad, EMAIL, ip } from "@/lib/req";
export async function POST(req: NextRequest) {
  if (await limited("wl:" + ip(req), 8, 3600)) return bad("Too many tries, try again later", 429);
  const { email } = await req.json().catch(() => ({}));
  const e = String(email || "").trim().toLowerCase();
  if (!EMAIL.test(e)) return bad("Please enter a valid email");
  await addWaitlist(e);
  return Response.json({ ok: true });
}
