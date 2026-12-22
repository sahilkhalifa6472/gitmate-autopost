import { loggedIn, deny } from "@/lib/guard";
import { hasSupabase, supabaseReady } from "@/lib/kv";
import { copyFromFile, copyFromUpstash, upstashState } from "@/lib/migrate";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Database page: state of both databases, and the one-time copy Upstash -> Supabase (dashboard login only).
export async function GET() {
  if (!(await loggedIn())) return deny();
  let supabase = "no keys";
  if (hasSupabase) try { const r = await supabaseReady("no-store"); supabase = r === null ? "no setup" : r ? "in use" : "empty"; } catch (e: any) { supabase = String(e.message); }
  return Response.json({ supabase, upstash: supabase === "in use" ? "not used" : await upstashState() });
}

// POST ?from=upstash, or POST ?from=file with the .rdb file as the body
export async function POST(req: Request) {
  if (!(await loggedIn())) return deny();
  if (!hasSupabase) return Response.json({ error: "Supabase keys are missing in Vercel" }, { status: 400 });
  try {
    const file = new URL(req.url).searchParams.get("from") === "file";
    return Response.json({ ok: true, copied: file ? await copyFromFile(new Uint8Array(await req.arrayBuffer())) : await copyFromUpstash() });
  } catch (e: any) { return Response.json({ error: String(e.message).slice(0, 300) }, { status: 400 }); }
}
