import { cookies } from "next/headers";
import { loggedIn } from "@/lib/guard";
import { authUrl, ytReady } from "@/lib/youtube";

export const dynamic = "force-dynamic";

// Dashboard "Connect YouTube" button: Google sign-in (pick the gitmate72 account / channel)
export async function GET(req: Request) {
  if (!(await loggedIn())) return Response.redirect(new URL("/login", req.url));
  if (!ytReady()) return Response.json({ error: "set YT_CLIENT_ID and YT_CLIENT_SECRET in Vercel env first" }, { status: 400 });
  const state = crypto.randomUUID();
  (await cookies()).set("gm_yt_state", state, { httpOnly: true, secure: true, sameSite: "lax", maxAge: 600, path: "/" });
  return Response.redirect(authUrl(new URL(req.url).origin, state));
}
