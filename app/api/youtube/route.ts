import { allowed, deny } from "@/lib/guard";
import { getYt, saveClientJson, saveYt, uploadVideo, ytReady, ytTick, ytTitle } from "@/lib/youtube";
import { getQueue, saveQueue } from "@/lib/data";
import { ytCommentStatus, ytCommentTick, setYtComments } from "@/lib/ytcomments";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  if (!(await allowed(req))) return deny();
  const c = await getYt();
  const q = await getQueue();
  const items = q.filter((i) => i.yt_id || i.yt_error).map((i) => ({ id: i.id, title: ytTitle(i), yt_id: i.yt_id, publish_at: i.yt_publish_at, error: i.yt_error }));
  const { refresh_token, ...pub } = c;
  return Response.json({ ready: await ytReady(), connected: !!refresh_token, ...pub, comment_bot: await ytCommentStatus(), items });
}

// upload?: { video_url, title, description, publish_at (ISO) } = one-off scheduled upload of any public mp4.
// comments?: boolean (comment bot on/off), run_comments?: true (one comment-bot run now)
// { client_json?: <Google OAuth client JSON>, enabled?, slots?: "20:00,06:30", start_after?: "YYYY-MM-DD", disconnect?: true, run?: true, force_ids?: [ids], skip_ids?: [ids] }
export async function POST(req: Request) {
  if (!(await allowed(req))) return deny();
  const b = await req.json().catch(() => ({}));
  let client: string | undefined;
  if (b.client_json) {
    try { client = await saveClientJson(b.client_json); } catch (e) { return Response.json({ error: (e as Error).message }, { status: 400 }); }
  }
  const c = await getYt();
  if (b.disconnect) { delete c.refresh_token; delete c.channel_id; delete c.channel_title; c.enabled = false; }
  if (typeof b.enabled === "boolean") c.enabled = b.enabled;
  if (typeof b.slots === "string") {
    const s = b.slots.split(",").map((x: string) => x.trim()).filter((x: string) => /^\d{1,2}:\d{2}$/.test(x));
    if (s.length) c.slots = s;
  }
  if (typeof b.start_after === "string") c.start_after = /^\d{4}-\d{2}-\d{2}$/.test(b.start_after) ? b.start_after : undefined;
  await saveYt(c);
  if (typeof b.comments === "boolean") await setYtComments(b.comments);
  const mark = async (ids: unknown, f: (i: any) => void) => {
    if (!Array.isArray(ids) || !ids.length) return;
    const q = await getQueue();
    for (const i of q) if (ids.includes(i.id)) f(i);
    await saveQueue(q);
  };
  await mark(b.force_ids, (i) => { i.yt_force = true; i.yt_skip = false; i.yt_tries = 0; });
  await mark(b.skip_ids, (i) => { i.yt_skip = true; });
  const run = b.run ? await ytTick() : undefined;
  let upload: { yt_id?: string; error?: string } | undefined;
  if (b.upload) {
    const u = b.upload, at = Date.parse(u.publish_at || "");
    if (!/^https:\/\//.test(u.video_url || "") || !u.title || !Number.isFinite(at)) return Response.json({ error: "upload needs video_url, title, publish_at" }, { status: 400 });
    try { upload = { yt_id: await uploadVideo(u.video_url, String(u.title), String(u.description || ""), at) }; }
    catch (e) { upload = { error: String((e as Error).message || e) }; }
  }
  const comments = b.run_comments ? await ytCommentTick({ force: true }).catch((e) => ({ error: String(e?.message || e) })) : undefined;
  return Response.json({ ok: true, client, run, upload, comments });
}
