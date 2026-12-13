import { NextRequest, NextResponse } from "next/server";
import { COOKIE, safeEqual, sessionValue } from "@/lib/auth";
import { limited } from "@/lib/db";
import { ip } from "@/lib/req";
export async function POST(req: NextRequest) {
  if (await limited("login:" + ip(req), 10, 900)) return NextResponse.json({ error: "Too many tries, wait 15 minutes" }, { status: 429 });
  const { password } = await req.json().catch(() => ({}));
  const want = (process.env.SITE_ADMIN_PASSWORD || "").trim();
  if (!want) return NextResponse.json({ error: "Set SITE_ADMIN_PASSWORD on Vercel first" }, { status: 500 });
  if (!safeEqual(String(password || "").trim(), want)) return NextResponse.json({ error: "Wrong password" }, { status: 401 });
  const res = NextResponse.json({ ok: true }, { headers: { "cache-control": "no-store" } });
  res.cookies.set(COOKIE, await sessionValue(), { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 60 });
  return res;
}
