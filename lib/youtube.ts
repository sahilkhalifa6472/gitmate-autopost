// YouTube Shorts auto-upload (YouTube Data API v3, OAuth "installed on the dashboard").
// OAuth client (Google Cloud, type Web, redirect <app>/api/youtube/callback): env YT_CLIENT_ID + YT_CLIENT_SECRET,
// or the client JSON saved in Redis "yt_client" (POST /api/youtube { client_json }). Env wins when set.
// Redis "yt_config" holds the refresh token + settings. Every posted Instagram reel gets one YouTube upload,
// scheduled (private + publishAt) into the next free IST slot. Unaudited Google projects: uploads stay private.
import { get, set } from "./store";
import { getQueue, saveQueue, log, getConfig } from "./data";
import { mediaThumb, postTokenFor } from "./ig";
import type { Item } from "./types";

export type YtConfig = {
  refresh_token?: string;
  channel_id?: string;
  channel_title?: string;
  enabled: boolean;
  slots: string[];            // "HH:MM" in IST, e.g. ["20:00","06:30"]
  start_after?: string;       // YYYY-MM-DD (IST): no slot before this day (Studio-scheduled backlog runs until then)
  since?: string;             // ISO: only reels posted to Instagram after this get uploaded automatically
  scope?: string;             // scopes granted at the last Connect (comments need youtube.force-ssl)
  comments?: boolean;         // comment bot (lib/ytcomments.ts); default on once the scope is there
};
export const YT_DEFAULT: YtConfig = { enabled: false, slots: ["20:00", "06:30"] };
export const getYt = async (): Promise<YtConfig> => ({ ...YT_DEFAULT, ...(await get<Partial<YtConfig>>("yt_config", {})) });
export const saveYt = (c: YtConfig) => set("yt_config", c);

type YtClient = { id: string; secret: string };
export async function getClient(): Promise<YtClient> {
  if (process.env.YT_CLIENT_ID && process.env.YT_CLIENT_SECRET) return { id: process.env.YT_CLIENT_ID, secret: process.env.YT_CLIENT_SECRET };
  return await get<YtClient>("yt_client", { id: "", secret: "" });
}
// Accepts the JSON Google gives on download ({web:{client_id,client_secret}}) or {client_id,client_secret}.
export async function saveClientJson(raw: unknown) {
  const o = typeof raw === "string" ? JSON.parse(raw) : raw;
  const w = (o as any)?.web || (o as any)?.installed || o;
  const id = String(w?.client_id || ""), secret = String(w?.client_secret || "");
  if (!/\.apps\.googleusercontent\.com$/.test(id) || secret.length < 10) throw new Error("not a Google OAuth client JSON");
  await set("yt_client", { id, secret });
  return id;
}
export const ytReady = async () => { const c = await getClient(); return !!(c.id && c.secret); };
export const redirectUri = (origin: string) => `${origin}/api/youtube/callback`;
// force-ssl = comment + reply (link comment on every Short, replies with the repo link)
const SCOPES = ["https://www.googleapis.com/auth/youtube.upload", "https://www.googleapis.com/auth/youtube.readonly", "https://www.googleapis.com/auth/youtube.force-ssl"];

export async function authUrl(origin: string, state: string) {
  const p = new URLSearchParams({
    client_id: (await getClient()).id, redirect_uri: redirectUri(origin), response_type: "code",
    scope: SCOPES.join(" "), access_type: "offline", prompt: "consent", include_granted_scopes: "true", state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
}

async function tokenCall(body: Record<string, string>) {
  const cl = await getClient();
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: cl.id, client_secret: cl.secret, ...body }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`token ${r.status}: ${j.error_description || j.error}`);
  return j as { access_token: string; refresh_token?: string; scope?: string };
}
export const exchangeCode = (code: string, origin: string) =>
  tokenCall({ code, grant_type: "authorization_code", redirect_uri: redirectUri(origin) });

export async function accessToken(c: YtConfig) {
  if (!c.refresh_token) throw new Error("YouTube not connected");
  return (await tokenCall({ refresh_token: c.refresh_token, grant_type: "refresh_token" })).access_token;
}

export async function myChannel(token: string) {
  const r = await fetch("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", { headers: { authorization: `Bearer ${token}` } });
  const j = await r.json();
  const ch = j.items?.[0];
  return ch ? { id: ch.id as string, title: ch.snippet?.title as string } : null;
}

// ---- titles / descriptions from the Instagram caption ----
export function ytTitle(it: Item) {
  const base = (it.yt_title || it.title || "Free GitHub app").replace(/\s*#shorts\s*$/i, "").trim();
  const t = base.length > 90 ? base.slice(0, 89).replace(/\s+\S*$/, "") + "…" : base;
  return `${t} #shorts`.replace(/[<>]/g, "");
}
// Owner rule: link the repo's gitmate.site listing page (site slug = slugify(repo name)), never GitHub directly.
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
export function siteLink(link?: string) {
  const m = (link || "").match(/github\.com\/[^/\s]+\/([^/\s#?]+)/i);
  return m ? `https://www.gitmate.site/r/${slugify(m[1].replace(/\.git$/i, ""))}` : "https://www.gitmate.site";
}
const fixLinks = (d: string) => d
  .replace(/🔗 GitHub repo: (\S+)/g, (_, u) => `🔗 Get the app: ${siteLink(u)}`)
  .replace(/https?:\/\/github\.com\/[^/\s]+\/[^/\s)]+/gi, (u) => siteLink(u));

export function ytDescription(it: Item) {
  if (it.yt_desc) return fixLinks(it.yt_desc).replace(/[<>]/g, "").slice(0, 4900);
  const cap = it.caption || "";
  const tags = [...new Set(cap.match(/#[\p{L}\p{N}_]+/gu) || [])].filter((t) => t.toLowerCase() !== "#shorts").slice(0, 8);
  const body = cap.replace(/#[\p{L}\p{N}_]+/gu, "").split("\n")
    .filter((l) => !/GITMATE|follow first|no follow|DM (you|us)|link in bio|Comment /i.test(l)).join("\n")
    .replace(/->/g, "→").replace(/[<>]/g, "").replace(/\n{3,}/g, "\n\n").trim();
  return [
    fixLinks(body), "",
    `🔗 Get the app: ${siteLink(it.link)}`,
    "🌐 More free apps: https://www.gitmate.site",
    "📸 Instagram: https://www.instagram.com/git.mate", "",
    "Subscribe for 1 free GitHub app every day 🚀", "",
    ["#shorts", ...tags].join(" "),
  ].join("\n").slice(0, 4900);
}

// ---- slots: next free IST slot (fixed +05:30) ----
const IST_MS = 330 * 60000;
export function nextSlot(c: YtConfig, taken: number[], now = Date.now()) {
  const slots = (c.slots.length ? c.slots : YT_DEFAULT.slots).map((s) => { const [h, m] = s.split(":").map(Number); return h * 60 + (m || 0); }).sort((a, b) => a - b);
  const startDay = c.start_after ? Date.parse(`${c.start_after}T00:00:00Z`) - IST_MS : 0;
  const istNow = new Date(now + IST_MS);
  let day = Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), istNow.getUTCDate()) - IST_MS; // IST midnight in UTC ms
  for (let d = 0; d < 400; d++, day += 86400000) {
    for (const m of slots) {
      const at = day + m * 60000;
      if (at < now + 45 * 60000 || at < startDay) continue;
      if (taken.some((t) => Math.abs(t - at) < 60000)) continue;
      return at;
    }
  }
  throw new Error("no free slot");
}

// ---- upload one reel (resumable upload, private until publishAt) ----
export const uploadReel = (it: Item, publishAt: number) => uploadVideo(it.video_url, ytTitle(it), ytDescription(it), publishAt);

// Upload any public mp4 with a given title/description (used by the cron and by POST /api/youtube { upload }).
export async function uploadVideo(url: string, title: string, description: string, publishAt: number) {
  const c = await getYt();
  const token = await accessToken(c);
  const vid = await fetch(url);
  if (!vid.ok) throw new Error(`video ${vid.status} (Blob copy deleted?)`);
  const bytes = new Uint8Array(await vid.arrayBuffer());
  const meta = {
    snippet: { title: title.replace(/[<>]/g, "").slice(0, 100), description: fixLinks(description).replace(/[<>]/g, "").slice(0, 4900), categoryId: "28", tags: ["github", "open source", "free apps", "shorts"] },
    status: { privacyStatus: "private", publishAt: new Date(publishAt).toISOString(), selfDeclaredMadeForKids: false, embeddable: true },
  };
  const init = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json; charset=UTF-8", "x-upload-content-type": "video/mp4", "x-upload-content-length": String(bytes.length) },
    body: JSON.stringify(meta),
  });
  if (!init.ok) throw new Error(`upload init ${init.status}: ${(await init.text()).slice(0, 300)}`);
  const loc = init.headers.get("location");
  if (!loc) throw new Error("upload init: no location");
  const put = await fetch(loc, { method: "PUT", headers: { "content-type": "video/mp4" }, body: bytes });
  const j = await put.json().catch(() => ({}));
  if (!put.ok || !j.id) throw new Error(`upload ${put.status}: ${JSON.stringify(j.error || j).slice(0, 300)}`);
  return j.id as string;
}

// Cron: at most one upload per run. Picks the oldest posted reel (after `since`) without a YouTube id.
export async function ytTick() {
  const c = await getYt();
  if (!c.enabled || !c.refresh_token || !(await ytReady())) return { skipped: "off" };
  const q = await getQueue();
  const since = c.since ? Date.parse(c.since) : 0;
  const it = q.find((i) => i.kind !== "carousel" && i.status === "posted" && !i.yt_id && !i.yt_skip && !i.blob_deleted
    && (i.yt_force || (i.posted_at && Date.parse(i.posted_at) >= since)) && (i.yt_tries || 0) < 3);
  if (!it) return { idle: true };
  const taken = q.map((i) => (i.yt_publish_at ? Date.parse(i.yt_publish_at) : 0)).filter(Boolean);
  try {
    const at = nextSlot(c, taken);
    const id = await uploadReel(it, at);
    const q2 = await getQueue();
    const x = q2.find((i) => i.id === it.id);
    if (x) { x.yt_id = id; x.yt_publish_at = new Date(at).toISOString(); x.yt_thumb_at = new Date().toISOString(); delete x.yt_error; await saveQueue(q2); }
    await log("ok", `YouTube: #${it.id} uploaded (${id}), goes public ${new Date(at + IST_MS).toISOString().slice(0, 16).replace("T", " ")} IST`, it.id);
    return { uploaded: it.id, yt_id: id };
  } catch (e: any) {
    const q2 = await getQueue();
    const x = q2.find((i) => i.id === it.id);
    if (x) { x.yt_tries = (x.yt_tries || 0) + 1; x.yt_error = String(e?.message || e).slice(0, 300); await saveQueue(q2); }
    await log("error", `YouTube: #${it.id} failed: ${String(e?.message || e).slice(0, 200)}`, it.id);
    return { error: String(e?.message || e) };
  }
}

// ---- custom thumbnails ----
// YouTube picks a Short's thumbnail itself, and our reels open on a dark fade-in, so many Shorts showed a
// black/blank tile. We set the Instagram cover instead (IG renders it at cover_offset_ms = hook text + visual).
// thumbnails.set only sticks once YouTube finished processing the video, so the cron retries a few times.
export async function setThumbnail(ytId: string, img: Uint8Array, type = "image/jpeg", token?: string) {
  token = token || (await accessToken(await getYt()));
  if (img.length < 1000) throw new Error("thumbnail image empty");
  if (img.length > 2_000_000) throw new Error("thumbnail over 2 MB");
  const r = await fetch(`https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${encodeURIComponent(ytId)}&uploadType=media`, {
    method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": type }, body: img,
  });
  if (!r.ok) throw new Error(`thumbnail ${r.status}: ${(await r.text()).slice(0, 300)}`);
  return true;
}
export async function fetchImage(url: string) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`image ${r.status}`);
  return { bytes: new Uint8Array(await r.arrayBuffer()), type: (r.headers.get("content-type") || "image/jpeg").split(";")[0] };
}
// The Instagram cover of a posted reel (thumbnail_url of its media).
export async function igCover(it: Item) {
  if (!it.media_id) throw new Error("no Instagram media id");
  const cfg = await getConfig();
  const url = await mediaThumb(it.media_id, postTokenFor(cfg));
  if (!url) throw new Error("no Instagram thumbnail");
  return fetchImage(url);
}

// Cron: set the IG cover as thumbnail on Shorts the dashboard uploaded (one try per item per run, max 3 per run).
export async function ytThumbTick(max = 3) {
  const c = await getYt();
  if (!c.refresh_token || !(await ytReady())) return { skipped: "off" };
  const q = await getQueue();
  const due = q.filter((i) => i.yt_id && !i.yt_thumb && (i.yt_thumb_tries || 0) < 6 && i.media_id
    && (!i.yt_thumb_at || Date.now() - Date.parse(i.yt_thumb_at) > 20 * 60000)).slice(0, max);
  if (!due.length) return { idle: true };
  const token = await accessToken(c);
  const out: Record<number, string> = {};
  for (const it of due) {
    let ok = false, err = "";
    try { const im = await igCover(it); await setThumbnail(it.yt_id!, im.bytes, im.type, token); ok = true; }
    catch (e: any) { err = String(e?.message || e).slice(0, 300); }
    const q2 = await getQueue();
    const x = q2.find((i) => i.id === it.id);
    if (x) {
      x.yt_thumb_at = new Date().toISOString();
      if (ok) { x.yt_thumb = true; delete x.yt_thumb_error; } else { x.yt_thumb_tries = (x.yt_thumb_tries || 0) + 1; x.yt_thumb_error = err; }
      await saveQueue(q2);
    }
    out[it.id] = ok ? "ok" : err;
    if (!ok && x && (x.yt_thumb_tries || 0) >= 6) await log("error", `YouTube: thumbnail for #${it.id} failed: ${err.slice(0, 200)}`, it.id);
  }
  return out;
}

// All uploads of the connected channel (private/scheduled included), newest first: id, title, thumbnail.
export async function myUploads(max = 300) {
  const token = await accessToken(await getYt());
  const h = { headers: { authorization: `Bearer ${token}` } };
  const ch = await (await fetch("https://www.googleapis.com/youtube/v3/channels?part=contentDetails&mine=true", h)).json();
  const pl = ch.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
  if (!pl) throw new Error("no uploads playlist");
  const out: { id: string; title: string; thumb?: string; published?: string }[] = [];
  let page = "";
  while (out.length < max) {
    const j = await (await fetch(`https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=50&playlistId=${pl}${page ? `&pageToken=${page}` : ""}`, h)).json();
    for (const v of j.items || []) out.push({ id: v.snippet?.resourceId?.videoId, title: v.snippet?.title, thumb: v.snippet?.thumbnails?.high?.url, published: v.snippet?.publishedAt });
    if (!j.nextPageToken) break;
    page = j.nextPageToken;
  }
  return out;
}
