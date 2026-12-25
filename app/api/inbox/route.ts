import * as ig from "@/lib/ig";
import { getConfig, log } from "@/lib/data";
import { loggedIn, deny } from "@/lib/guard";
import { countDm } from "@/lib/dmguard";

export const dynamic = "force-dynamic";

// Phone app: last DM threads (newest first). Reply with POST below (within 24h of their last message).
export async function GET() {
  if (!(await loggedIn())) return deny();
  const cfg = await getConfig();
  if (!ig.replyTokenFor(cfg) || !cfg.ig_user_id) return Response.json({ error: "Instagram not connected" }, { status: 400 });
  try {
    const convos = await ig.conversations(cfg.ig_user_id, ig.replyTokenFor(cfg), 30);
    return Response.json({ username: cfg.username, convos: convos.map((c) => {
      const other = c.participants?.data.find((p) => p.username !== cfg.username);
      return { id: c.id, updated_time: c.updated_time, user_id: other?.id, username: other?.username,
        can_reply: Date.now() - Date.parse(c.updated_time) < 24 * 3600e3,
        messages: [...(c.messages?.data || [])].reverse().map((m) => ({ id: m.id, text: m.message || "(media)", at: m.created_time, me: m.from?.username === cfg.username })) };
    }) });
  } catch (e: any) {
    return Response.json({ error: e.message.slice(0, 300) }, { status: 400 });
  }
}

// Reply to a DM from the dashboard (Instagram allows this within 24h of their last message)
export async function POST(req: Request) {
  if (!(await loggedIn())) return deny();
  const b = await req.json().catch(() => ({}));
  const cfg = await getConfig();
  if (!ig.replyTokenFor(cfg) || !cfg.ig_user_id) return Response.json({ error: "Instagram not connected" }, { status: 400 });
  const text = String(b.text || "").trim().slice(0, 1000);
  if (!b.recipient_id || !text) return Response.json({ error: "need recipient and text" }, { status: 400 });
  try {
    await ig.sendDM(cfg.ig_user_id, ig.replyTokenFor(cfg), String(b.recipient_id), text);
    await countDm();
    await log("ok", `DM sent to @${b.username || b.recipient_id}`);
    return Response.json({ ok: true });
  } catch (e: any) {
    return Response.json({ error: e.message.slice(0, 300) }, { status: 400 });
  }
}
