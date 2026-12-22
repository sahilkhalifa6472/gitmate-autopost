import { cookies } from "next/headers";
import { COOKIE, sessionValue } from "@/lib/auth";
import { get, incr } from "@/lib/store";

export async function POST(req: Request) {
  const { password } = await req.json().catch(() => ({ password: "" }));
  const want = process.env.DASHBOARD_PASSWORD || "";
  if (!want) return Response.json({ error: "DASHBOARD_PASSWORD is not set in Vercel" }, { status: 500 });
  // at most 10 wrong passwords per address in 15 minutes (it had no limit, only a short delay)
  const who = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "x";
  if (Number(await get("login_fail:" + who, 0).catch(() => 0)) >= 10) return Response.json({ error: "Too many tries, wait 15 minutes" }, { status: 429 });
  if (password !== want) {
    await incr("login_fail:" + who, 900).catch(() => 0);
    await new Promise((r) => setTimeout(r, 800));
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  (await cookies()).set(COOKIE, await sessionValue(), { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 });
  return Response.json({ ok: true });
}
