import * as ig from "@/lib/ig";
import { getConfig, saveConfig, log } from "@/lib/data";
import { allowed, deny } from "@/lib/guard";
import { setReplyToken } from "@/lib/replytoken";
import { hhmm } from "@/lib/time";

export const dynamic = "force-dynamic";

// Phone app: current settings without any token
export async function GET(req: Request) {
  if (!(await allowed(req))) return deny();
  const { ig_token, reply_token, ...c } = await getConfig();
  return Response.json({ ...c, ig_connected: !!(ig_token || reply_token), reply_token_set: !!reply_token });
}

export async function POST(req: Request) {
  if (!(await allowed(req))) return deny();
  const b = await req.json().catch(() => ({}));
  const cfg = await getConfig();

  if (typeof b.token === "string" && b.token.trim().startsWith("EAA")) {
    const r = await setReplyToken(b.token.trim());
    return Response.json(r.error ? r : { ok: true, username: r.username, note: "Saved as the comments/DM token (posting keeps the old token)" }, { status: r.error ? 400 : 200 });
  }
  if (typeof b.token === "string" && b.token.trim()) {
    const tok = b.token.trim();
    try {
      const m = await ig.me(tok);
      cfg.ig_token = tok;
      cfg.ig_user_id = String(m.user_id || m.id);
      cfg.username = m.username;
      cfg.account_type = m.account_type;
      cfg.token_refreshed_at = Date.now();
      await log("ok", `Instagram connected: @${m.username} (${m.account_type})`);
    } catch (e: any) {
      return Response.json({ error: `Token did not work: ${e.message}` }, { status: 400 });
    }
  }
  if (b.disconnect) {
    cfg.ig_token = undefined; cfg.ig_user_id = undefined; cfg.username = undefined;
    await log("warn", "Instagram account disconnected");
  }
  if (typeof b.timezone === "string" && b.timezone) {
    try { new Intl.DateTimeFormat("en", { timeZone: b.timezone }); cfg.timezone = b.timezone; }
    catch { return Response.json({ error: "Unknown timezone" }, { status: 400 }); }
  }
  if (typeof b.windows === "string") {
    const w = b.windows.split(",").map((x: string) => x.trim().split("-").map(Number))
      .filter((x: number[]) => x.length === 2 && x[0] >= 0 && x[1] <= 24 && x[0] < x[1]) as [number, number][];
    if (!w.length) return Response.json({ error: "Windows look wrong, use e.g. 7-9,9-11" }, { status: 400 });
    cfg.windows = w;
  }
  if (b.posts_per_day != null) {
    cfg.posts_per_day = Math.max(0, Math.min(5, Number(b.posts_per_day) || 0));
    // a new number of posts chosen by hand ends the fixed times
    if (cfg.fixed_times && cfg.fixed_times.length !== cfg.posts_per_day) cfg.fixed_times = undefined;
  }
  // fixed_times: minutes of the day (audience timezone), e.g. [1290] = 9:30 PM; [] or null = back to random times in the best windows.
  // It also sets posts_per_day. Reels with an exact time (queue action "schedule") come on top. Applies from the next day's plan.
  if (b.fixed_times !== undefined) {
    const t = b.fixed_times === null ? [] : b.fixed_times;
    if (!Array.isArray(t) || t.length > 5 || !t.every((m: unknown) => Number.isInteger(m) && (m as number) >= 0 && (m as number) < 1440) || new Set(t).size !== t.length) {
      return Response.json({ error: "fixed_times must be up to 5 different minutes of the day (0-1439)" }, { status: 400 });
    }
    cfg.fixed_times = t.length ? [...t].sort((x: number, y: number) => x - y) : undefined;
    if (t.length) cfg.posts_per_day = t.length;
    await log("info", t.length ? `Fixed post times: ${cfg.fixed_times!.map(hhmm).join(", ")} (${cfg.timezone})` : "Fixed post times off");
  }
  if (typeof b.paused === "boolean") { cfg.paused = b.paused; await log("info", b.paused ? "Auto-posting paused" : "Auto-posting resumed"); }
  await saveConfig(cfg);
  return Response.json({ ok: true, username: cfg.username });
}
