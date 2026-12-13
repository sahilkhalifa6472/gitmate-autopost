import { NextRequest, NextResponse } from "next/server";
import { COOKIE, isAdmin } from "./lib/auth";

export async function middleware(req: NextRequest) {
  if (await isAdmin(req.cookies.get(COOKIE)?.value)) return NextResponse.next();
  if (req.nextUrl.pathname.startsWith("/api/")) return NextResponse.json({ error: "login needed" }, { status: 401 });
  return NextResponse.redirect(new URL("/sahil-admin/login", req.url));
}
export const config = { matcher: ["/sahil-admin", "/sahil-admin/((?!login).*)", "/api/admin/:path*"] };
