import { cookies } from "next/headers";
import { loggedIn } from "@/lib/guard";
import { exchangeCode, getYt, saveYt, myChannel } from "@/lib/youtube";
import { log } from "@/lib/data";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const u = new URL(req.url);
  const back = (m: string) => Response.redirect(new URL(`/settings?yt=${encodeURIComponent(m)}`, req.url));
  if (!(await loggedIn())) return Response.redirect(new URL("/login", req.url));
  const jar = await cookies();
  if (!u.searchParams.get("state") || u.searchParams.get("state") !== jar.get("gm_yt_state")?.value) return back("state mismatch, try again");
  jar.delete("gm_yt_state");
  const code = u.searchParams.get("code");
  if (!code) return back(u.searchParams.get("error") || "no code");
  try {
    const t = await exchangeCode(code, u.origin);
    const c = await getYt();
    if (t.refresh_token) c.refresh_token = t.refresh_token;
    if (t.scope) c.scope = t.scope;
    const ch = await myChannel(t.access_token);
    if (ch) { c.channel_id = ch.id; c.channel_title = ch.title; }
    if (!c.since) c.since = new Date().toISOString();
    await saveYt(c);
    await log("ok", `YouTube connected: ${ch?.title || "?"}`);
    return back("connected");
  } catch (e: any) {
    return back(String(e?.message || e).slice(0, 200));
  }
}
