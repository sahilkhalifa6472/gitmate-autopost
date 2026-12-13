import { NextRequest } from "next/server";
import { getSettings, saveSettings } from "@/lib/db";
import { revalidateAll } from "@/lib/build";
export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => ({}));
  const s = { ...(await getSettings()) };
  if (b.mode === "teaser" || b.mode === "live") s.mode = b.mode;
  for (const k of ["launchAt", "offerEndsAt"] as const) if (b[k] && !isNaN(Date.parse(b[k]))) s[k] = new Date(b[k]).toISOString();
  for (const k of ["price", "regular"] as const) if (b[k] != null && +b[k] >= 0) s[k] = +b[k];
  if (typeof b.bogo === "boolean") s.bogo = b.bogo;
  if (typeof b.payLink === "string") s.payLink = /^https:\/\//.test(b.payLink) || b.payLink === "" ? b.payLink.slice(0, 300) : s.payLink;
  if (typeof b.instagram === "string" && b.instagram) s.instagram = b.instagram.replace(/[^\w.]/g, "").slice(0, 30);
  await saveSettings(s); revalidateAll();
  return Response.json({ ok: true, settings: s });
}
