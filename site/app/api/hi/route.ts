import { NextRequest } from "next/server";
import { record } from "@/lib/an";
import { COOKIE } from "@/lib/auth";
import { dbMissing } from "@/lib/db";
import { ip } from "@/lib/req";

export const dynamic = "force-dynamic";
const seen = new Map<string, number>(); let minute = 0;

// Visit counter (components/Pulse.tsx). Always answers 204: a counting problem must never show on the site.
export async function POST(req: NextRequest) {
  const done = () => new Response(null, { status: 204 });
  if (dbMissing || req.cookies.has(COOKIE)) return done(); // the owner's own visits are not counted
  const who = ip(req), m = Math.floor(Date.now() / 60e3);
  if (m !== minute) { minute = m; seen.clear(); }
  const n = (seen.get(who) || 0) + 1; seen.set(who, n);
  if (n > 40) return done();
  try {
    const text = await req.text();
    if (text.length < 8000) await record(JSON.parse(text), { ip: who, ua: req.headers.get("user-agent") || "", country: req.headers.get("x-vercel-ip-country") || "", host: req.nextUrl.hostname });
  } catch (e) { console.warn("visit not counted:", (e as Error).message); }
  return done();
}
