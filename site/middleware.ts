import { NextRequest, NextResponse } from "next/server";
import { COOKIE, isAdmin } from "./lib/auth";

export async function middleware(req: NextRequest) {
  const v = req.cookies.get(COOKIE)?.value;
  if (await isAdmin(v)) {
    const res = NextResponse.next();
    res.headers.set("cache-control", "private, no-store");
    return res;
  }
  if (req.nextUrl.pathname.startsWith("/api/")) return NextResponse.json({ error: "login needed" }, { status: 401, headers: { "cache-control": "no-store" } });
  const to = new URL("/sahil-admin/login", req.url);
  if (v) to.searchParams.set("e", "session"); // had a cookie but it did not match: show a clear message instead of a silent loop
  const res = NextResponse.redirect(to);
  res.headers.set("cache-control", "private, no-store");
  return res;
}
export const config = { matcher: ["/sahil-admin", "/sahil-admin/((?!login).*)", "/api/admin/:path*"] };
