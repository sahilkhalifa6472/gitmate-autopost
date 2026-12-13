import { cookies } from "next/headers";
import { loggedIn } from "@/lib/guard";
import { authUrl, ytReady } from "@/lib/youtube";

export const dynamic = "force-dynamic";

// Dashboard "Connect YouTube" button: Google sign-in (pick the gitmate72 account / channel)
export async function GET(req: Request) {
  if (!(await loggedIn())) return Response.redirect(new URL("/login", req.url));
  if (!(await ytReady())) return Response.json({ error: "YouTube OAuth client not set (env or client JSON)" }, { status: 400 });
  const state = crypto.randomUUID();
  (await cookies()).set("gm_yt_state", state, { httpOnly: true, secure: true, sameSite: "lax", maxAge: 600, path: "/" });
  return Response.redirect(await authUrl(new URL(req.url).origin, state));
}
