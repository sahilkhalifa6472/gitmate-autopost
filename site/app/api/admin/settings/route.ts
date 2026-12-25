import { NextRequest } from "next/server";
import { getSettings, saveSettings } from "@/lib/db";
import { revalidateAll } from "@/lib/build";
import { UPI_ID } from "@/lib/upi";
export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => ({}));
  const s = { ...(await getSettings()) };
  if (b.mode === "teaser" || b.mode === "live") s.mode = b.mode;
  for (const k of ["launchAt", "offerEndsAt"] as const) if (b[k] && !isNaN(Date.parse(b[k]))) s[k] = new Date(b[k]).toISOString();
  for (const k of ["price", "regular"] as const) if (b[k] != null && +b[k] >= 0) s[k] = +b[k];
  if (typeof b.bogo === "boolean") s.bogo = b.bogo;
  if (b.offerSpots != null && +b.offerSpots >= 0) s.offerSpots = Math.round(+b.offerSpots);
  if (b.inrRate != null && +b.inrRate >= 0 && +b.inrRate < 1000) s.inrRate = +b.inrRate;
  if (typeof b.indiaPay === "string") {
    const v = b.indiaPay.trim();
    if (v && !UPI_ID.test(v) && !/^https:\/\//.test(v)) return Response.json({ error: "India payment must be a UPI ID (name@bank) or an https link" }, { status: 400 });
    s.indiaPay = v.slice(0, 300);
  }
  delete s.spotsLeft;
  if (typeof b.payLink === "string") s.payLink = /^https:\/\//.test(b.payLink) || b.payLink === "" ? b.payLink.slice(0, 300) : s.payLink;
  if (typeof b.paypalEmail === "string") s.paypalEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.paypalEmail.trim()) || b.paypalEmail === "" ? b.paypalEmail.trim().slice(0, 120) : s.paypalEmail;
  if (typeof b.instagram === "string" && b.instagram) s.instagram = b.instagram.replace(/[^\w.]/g, "").slice(0, 30);
  for (const k of ["tplDesktop", "tplPhone"] as const) if (typeof b[k] === "string" && b[k]) s[k] = b[k].replace(/[^a-z0-9-]/g, "").slice(0, 40);
  if (typeof b.adsense === "string") { const m = b.adsense.trim().match(/^(?:ca-)?pub-(\d{10,20})$/); s.adsense = m ? `ca-pub-${m[1]}` : b.adsense.trim() === "" ? "" : s.adsense; }
  if (typeof b.contactEmail === "string") s.contactEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.contactEmail.trim()) || b.contactEmail === "" ? b.contactEmail.trim().slice(0, 120) : s.contactEmail;
  await saveSettings(s); revalidateAll();
  return Response.json({ ok: true, settings: s });
}
