import { NextRequest, NextResponse } from "next/server";
import { COOKIE, isAdmin } from "./lib/auth";
import { isLocked, SOON } from "./lib/launch";

export async function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname;
  const v = req.cookies.get(COOKIE)?.value;
  if (!path.startsWith("/sahil-admin") && !path.startsWith("/api/")) return launchGate(req, path, v);
  if (await isAdmin(v)) {
    const res = NextResponse.next();
    res.headers.set("cache-control", "private, no-store");
    return res;
  }
  if (path.startsWith("/api/")) return NextResponse.json({ error: "login needed" }, { status: 401, headers: { "cache-control": "no-store" } });
  const to = new URL("/sahil-admin/login", req.url);
  if (v) to.searchParams.set("e", "session"); // had a cookie but it did not match: show a clear message instead of a silent loop
  const res = NextResponse.redirect(to);
  res.headers.set("cache-control", "private, no-store");
  return res;
}

// Before launch: "/" shows the countdown, the other closed pages send people to it. The logged-in owner sees the real site.
async function launchGate(req: NextRequest, path: string, v?: string) {
  const home = () => { const r = NextResponse.redirect(new URL("/", req.url), 307); r.headers.set("cache-control", "private, no-store"); return r; };
  if (path === SOON) return isLocked() && (await isAdmin(v)) ? NextResponse.next() : home();
  if (!isLocked() || (await isAdmin(v))) return NextResponse.next();
  if (path !== "/") return home();
  const res = NextResponse.rewrite(new URL(SOON, req.url));
  res.headers.set("cache-control", "private, no-store"); // never keep the countdown in a browser past the launch
  return res;
}
export const config = { matcher: ["/sahil-admin", "/sahil-admin/((?!login).*)", "/api/admin/:path*", "/", "/soon", "/explore", "/search", "/collections", "/c/:path*", "/feature", "/submit"] };
