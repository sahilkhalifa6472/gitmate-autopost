import { NextRequest } from "next/server";
import { getRepo, saveRepo } from "@/lib/db";
import { refreshRepo, revalidateAll } from "@/lib/build";
import { bad } from "@/lib/req";
export async function POST(req: NextRequest) {
  const { slug } = await req.json().catch(() => ({}));
  const r = await getRepo(String(slug));
  if (!r) return bad("Not found", 404);
  try { const n = await refreshRepo(r); await saveRepo(n); revalidateAll(); return Response.json({ ok: true, repo: n }); }
  catch (e: any) { return bad(e.message, 502); }
}
