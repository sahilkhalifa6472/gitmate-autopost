import { allowed, deny } from "@/lib/guard";
import { accessToken, fetchImage, getYt, igCover, myUploads, saveClientJson, saveYt, setThumbnail, uploadVideo, ytReady, ytThumbTick, ytTick, ytTitle } from "@/lib/youtube";
import { getQueue, saveQueue } from "@/lib/data";
import { ytCommentStatus, ytCommentTick, setYtComments } from "@/lib/ytcomments";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  if (!(await allowed(req))) return deny();
  // ?videos=1: every upload on the channel (id, title), to match old Shorts to queue items
  if (new URL(req.url).searchParams.get("videos")) {
    try { return Response.json({ videos: await myUploads() }); } catch (e) { return Response.json({ error: String((e as Error).message || e) }, { status: 500 }); }
  }
  const c = await getYt();
  const q = await getQueue();
  const items = q.filter((i) => i.yt_id || i.yt_error).map((i) => ({ id: i.id, title: ytTitle(i), yt_id: i.yt_id, publish_at: i.yt_publish_at, error: i.yt_error, thumb: i.yt_thumb || false, thumb_error: i.yt_thumb_error }));
  const { refresh_token, ...pub } = c;
  return Response.json({ ready: await ytReady(), connected: !!refresh_token, ...pub, comment_bot: await ytCommentStatus(), items });
}

// upload?: { video_url, title, description, publish_at (ISO) } = one-off scheduled upload of any public mp4.
// comments?: boolean (comment bot on/off), run_comments?: true (one comment-bot run now)
// thumbs?: [{ yt_id, item_id? | image_url? | image_b64? }] = set custom thumbnails now (item_id = that reel's Instagram cover;
//   with item_id the queue item is also linked to the Short so it is not retried). run_thumbs?: true = one cron thumbnail pass.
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
  let thumbs: Record<string, string> | undefined;
  if (Array.isArray(b.thumbs) && b.thumbs.length) {
    thumbs = {};
    const token = await accessToken(await getYt());
    const q = await getQueue();
    const t0 = Date.now();
    for (const t of b.thumbs.slice(0, 25)) {
      const yt = String(t?.yt_id || "");
      if (!/^[\w-]{11}$/.test(yt)) continue;
      if (Date.now() - t0 > 50e3) { thumbs[yt] = "skipped: no time"; continue; }
      try {
        const it = t.item_id ? q.find((i) => i.id === Number(t.item_id)) : undefined;
        if (t.item_id && !it) throw new Error(`no queue item ${t.item_id}`);
        const im = t.image_b64 ? { bytes: new Uint8Array(Buffer.from(String(t.image_b64), "base64")), type: String(t.type || "image/jpeg") }
          : t.image_url ? await fetchImage(String(t.image_url)) : it ? await igCover(it) : null;
        if (!im) throw new Error("needs item_id, image_url or image_b64");
        await setThumbnail(yt, im.bytes, im.type, token);
        thumbs[yt] = "ok";
      } catch (e) { thumbs[yt] = String((e as Error).message || e).slice(0, 300); }
    }
  }
  const thumb_run = b.run_thumbs ? await ytThumbTick(5).catch((e) => ({ error: String(e?.message || e) })) : undefined;
  const comments = b.run_comments ? await ytCommentTick({ force: true }).catch((e) => ({ error: String(e?.message || e) })) : undefined;
  return Response.json({ ok: true, client, run, upload, comments, thumbs, thumb_run });
}
