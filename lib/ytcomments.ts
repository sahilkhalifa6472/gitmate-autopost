// YouTube comment bot (YouTube Data API v3, needs the youtube.force-ssl scope: reconnect YouTube once in Settings).
// On every cron run (locked to once per 10 min):
//  1) one "repo link" comment on every PUBLIC Short of the channel (the API can't pin: pin it in YouTube Studio)
//  2) a reply with the repo link under every new top-level comment from someone else
// The link comes from the Short's own description ("Get the app: https://www.gitmate.site/r/<slug>"), so Shorts
// uploaded by hand in Studio work too. Quota: list calls 1 unit, each comment/reply 50 units (10,000/day default).
import { setAdd, setHas, setHasMany, lock, pushList, getList } from "./store";
import { log } from "./data";
import { getYt, saveYt, accessToken } from "./youtube";

const API = "https://www.googleapis.com/youtube/v3";
const MAX_WRITES = 6;          // per run (6 x 50 units x 144 runs/day would be too much, but most runs have nothing to do)
const PIN_TEXT = "🔗 Get the app: {link}\n\n🌐 More free apps every day: https://www.gitmate.site";
const REPLIES = [
  "Here's the link 🔗 {link}",
  "Grab it here 👉 {link}",
  "Link to the app 🔗 {link} (pinned comment has it too 📌)",
  "Here you go 🙌 {link}",
  "Free + open source 🔥 {link}",
  "Thanks for watching! Link: {link} 🚀",
];
const pick = <T,>(a: T[], seed: string) => a[[...seed].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % a.length];
const fill = (t: string, link: string) => t.replace(/\{link\}/g, link);

export type YtCommentEvent = { at: string; kind: "pin" | "reply"; video: string; author?: string; text?: string; status: "sent" | "failed"; note?: string };
const event = (e: Omit<YtCommentEvent, "at">) => pushList("yt_c_events", { at: new Date().toISOString(), ...e }, 300);
export const ytCommentEvents = (n = 100) => getList("yt_c_events", n) as Promise<YtCommentEvent[]>;

async function yt(token: string, path: string, init?: RequestInit) {
  const r = await fetch(`${API}/${path}`, { ...init, headers: { authorization: `Bearer ${token}`, "content-type": "application/json", ...(init?.headers || {}) } });
  const j: any = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${r.status} ${j?.error?.errors?.[0]?.reason || ""}: ${j?.error?.message || ""}`.slice(0, 300));
  return j;
}
// whole-system problems: missing scope, quota, revoked token -> stop the run
const fatal = (m: string) => /^(401|403) (insufficientPermissions|quotaExceeded|forbidden|ACCESS_TOKEN_SCOPE_INSUFFICIENT|)/.test(m) || /invalid_grant|not connected/i.test(m);

const linkOf = (desc = "") =>
  desc.match(/https:\/\/www\.gitmate\.site\/r\/[a-z0-9-]+/i)?.[0] || "";

type Vid = { id: string; title: string; link: string };
// all public videos of the channel with a gitmate.site/r/ link in the description (uploads playlist: 1 unit per 50)
async function publicVideos(token: string, channelId: string): Promise<Vid[]> {
  const uploads = "UU" + channelId.slice(2);
  const out: Vid[] = [];
  let page = "";
  for (let p = 0; p < 6; p++) {
    const j = await yt(token, `playlistItems?part=snippet,status&maxResults=50&playlistId=${uploads}${page ? `&pageToken=${page}` : ""}`);
    for (const it of j.items || []) {
      if (it.status?.privacyStatus !== "public") continue;
      const link = linkOf(it.snippet?.description);
      if (link) out.push({ id: it.snippet.resourceId.videoId, title: it.snippet.title, link });
    }
    page = j.nextPageToken;
    if (!page) break;
  }
  return out;
}

export async function ytCommentTick(opts: { force?: boolean; until?: number } = {}) {
  const c = await getYt();
  if (!c.refresh_token || c.comments === false) return { skipped: "off" };
  if (!c.scope?.includes("youtube.force-ssl")) return { skipped: "reconnect YouTube to allow comments" };
  if (!opts.force && !(await lock("yt_comments", 10 * 60))) return { skipped: "locked" };
  const token = await accessToken(c);
  const channelId = c.channel_id!;
  let writes = 0, pinned = 0, replied = 0;
  const until = opts.until ?? Date.now() + 40e3;
  const room = () => writes < MAX_WRITES && Date.now() < until;
  try {
    const vids = await publicVideos(token, channelId);
    const byId = new Map(vids.map((v) => [v.id, v]));
    // 1) link comment on every public Short (oldest first)
    const pinnedIds = await setHasMany("yt_pinned", vids.map((v) => v.id));
    for (const v of [...vids].reverse()) {
      if (!room()) break;
      if (pinnedIds.has(v.id)) continue;
      if (await setHas("yt_pinned", v.id)) continue;
      try {
        const r = await yt(token, "commentThreads?part=snippet", { method: "POST", body: JSON.stringify({ snippet: { videoId: v.id, topLevelComment: { snippet: { textOriginal: fill(PIN_TEXT, v.link) } } } }) });
        await setAdd("yt_pinned", v.id); writes++; pinned++;
        await setAdd("yt_c_done", r.id);
        await event({ kind: "pin", video: v.id, text: v.title, status: "sent", note: `comment ${r.id}, pin it in Studio` });
      } catch (e: any) {
        if (fatal(e.message)) throw e;
        await setAdd("yt_pinned", v.id); // e.g. comments turned off on that video: don't retry every run
        await event({ kind: "pin", video: v.id, text: v.title, status: "failed", note: e.message });
      }
    }
    // 2) reply to every top-level comment from someone else (whole channel, newest first, 1 unit per 100)
    let page = "";
    outer: for (let p = 0; p < 3; p++) {
      const j = await yt(token, `commentThreads?part=snippet,replies&maxResults=100&order=time&allThreadsRelatedToChannelId=${channelId}${page ? `&pageToken=${page}` : ""}`);
      const doneIds = await setHasMany("yt_c_done", (j.items || []).map((th: any) => String(th.id)));
      for (const th of j.items || []) {
        if (!room()) break outer;
        if (doneIds.has(String(th.id))) continue;
        const top = th.snippet?.topLevelComment?.snippet;
        const v = byId.get(th.snippet?.videoId);
        if (!top || !v) continue;
        if (top.authorChannelId?.value === channelId) continue;                       // our own comment
        if (await setHas("yt_c_done", th.id)) continue;
        if ((th.replies?.comments || []).some((r: any) => r.snippet?.authorChannelId?.value === channelId)) { await setAdd("yt_c_done", th.id); continue; } // already answered (by hand)
        const who = top.authorDisplayName || "";
        try {
          await yt(token, "comments?part=snippet", { method: "POST", body: JSON.stringify({ snippet: { parentId: th.id, textOriginal: fill(pick(REPLIES, th.id), v.link) } }) });
          writes++; replied++;
          await setAdd("yt_c_done", th.id);
          await event({ kind: "reply", video: v.id, author: who, text: String(top.textOriginal || "").slice(0, 200), status: "sent" });
        } catch (e: any) {
          if (fatal(e.message)) throw e;
          await setAdd("yt_c_done", th.id);
          await event({ kind: "reply", video: v.id, author: who, text: String(top.textOriginal || "").slice(0, 200), status: "failed", note: e.message });
        }
      }
      page = j.nextPageToken;
      if (!page) break;
    }
    if (pinned || replied) await log("ok", `YouTube comments: ${pinned} link comment(s) (pin them in Studio), ${replied} repl${replied === 1 ? "y" : "ies"}`);
    return { pinned, replied, videos: vids.length };
  } catch (e: any) {
    const msg = String(e?.message || e);
    if (/quotaExceeded/.test(msg)) return { error: "quota", pinned, replied };
    if (await lock("yt_c_warn", 3 * 3600)) await log("warn", `YouTube comments stopped: ${msg.slice(0, 200)}`);
    return { error: msg, pinned, replied };
  }
}

// read-only status for the API / Settings
export async function ytCommentStatus() {
  const c = await getYt();
  return { comments: c.comments !== false, scope_ok: !!c.scope?.includes("youtube.force-ssl"), events: await ytCommentEvents(50) };
}
export async function setYtComments(on: boolean) { const c = await getYt(); c.comments = on; await saveYt(c); }
