import { allowed, deny } from "@/lib/guard";
import { getYt, saveYt, ytReady, ytTick, ytTitle } from "@/lib/youtube";
import { getQueue, saveQueue } from "@/lib/data";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  if (!(await allowed(req))) return deny();
  const c = await getYt();
  const q = await getQueue();
  const items = q.filter((i) => i.yt_id || i.yt_error).map((i) => ({ id: i.id, title: ytTitle(i), yt_id: i.yt_id, publish_at: i.yt_publish_at, error: i.yt_error }));
  const { refresh_token, ...pub } = c;
  return Response.json({ ready: ytReady(), connected: !!refresh_token, ...pub, items });
}

// { enabled?, slots?: "20:00,06:30", start_after?: "YYYY-MM-DD", disconnect?: true, run?: true, force_ids?: [ids], skip_ids?: [ids] }
export async function POST(req: Request) {
  if (!(await allowed(req))) return deny();
  const b = await req.json().catch(() => ({}));
  const c = await getYt();
  if (b.disconnect) { delete c.refresh_token; delete c.channel_id; delete c.channel_title; c.enabled = false; }
  if (typeof b.enabled === "boolean") c.enabled = b.enabled;
  if (typeof b.slots === "string") {
    const s = b.slots.split(",").map((x: string) => x.trim()).filter((x: string) => /^\d{1,2}:\d{2}$/.test(x));
    if (s.length) c.slots = s;
  }
  if (typeof b.start_after === "string") c.start_after = /^\d{4}-\d{2}-\d{2}$/.test(b.start_after) ? b.start_after : undefined;
  await saveYt(c);
  const mark = async (ids: unknown, f: (i: any) => void) => {
    if (!Array.isArray(ids) || !ids.length) return;
    const q = await getQueue();
    for (const i of q) if (ids.includes(i.id)) f(i);
    await saveQueue(q);
  };
  await mark(b.force_ids, (i) => { i.yt_force = true; i.yt_skip = false; i.yt_tries = 0; });
  await mark(b.skip_ids, (i) => { i.yt_skip = true; });
  const run = b.run ? await ytTick() : undefined;
  return Response.json({ ok: true, run });
}
