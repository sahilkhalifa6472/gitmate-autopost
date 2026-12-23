// Instagram API with Instagram Login (graph.instagram.com)
import * as guard from "./dmguard";
const IG = process.env.IG_API_BASE || "https://graph.instagram.com/v23.0";
const IG_ROOT = process.env.IG_API_ROOT || "https://graph.instagram.com";
const FB = "https://graph.facebook.com/v23.0";
// "EAA..." tokens come from Facebook/Unified login and only work on graph.facebook.com
const B = (token: string) => (token.startsWith("EAA") ? FB : IG);
// Posting token: the newest of the two. A fresh EAA (Unified login) token pasted in Settings also
// fixes posting when the old IGAA token dies (password change, security check).
export const postTokenFor = (c: { reply_token?: string; reply_token_at?: number; ig_token?: string; token_refreshed_at?: number }) =>
  c.reply_token && (c.reply_token_at || 0) > (c.token_refreshed_at || 0) ? c.reply_token : c.ig_token || "";
export const replyTokenFor = (c: { reply_token?: string; ig_token?: string }) => c.reply_token || c.ig_token || "";
export async function fbAccount(igUserId: string, token: string) {
  return http(`${FB}/${igUserId}?fields=id,username,followers_count&access_token=${encodeURIComponent(token)}`);
}

// which automated sends the anti-block guard must check (DMs, private replies, comment replies, link comments)
function sendKind(url: string, opts: RequestInit): guard.Kind | null {
  if ((opts.method || "GET").toUpperCase() !== "POST") return null;
  const path = url.split("?")[0];
  if (/\/messages$/.test(path)) return "dm";
  if (/\/(replies|comments)$/.test(path)) return "comment";
  return null;
}
function sendInfo(opts: RequestInit): { recipient?: string; text?: string } {
  const b = opts.body;
  if (typeof b === "string") {
    try {
      const j = JSON.parse(b);
      const m = j.message || {};
      const el = m.attachment?.payload?.elements?.[0];
      return { recipient: j.recipient?.id ? "u" + j.recipient.id : undefined, text: m.text || [el?.title, el?.subtitle].filter(Boolean).join(" ") || undefined };
    } catch { return {}; }
  }
  if (b instanceof URLSearchParams) return { text: b.get("message") || undefined };
  return {};
}

async function http(url: string, opts: RequestInit = {}) {
  const kind = sendKind(url, opts);
  const info = kind ? sendInfo(opts) : {};
  if (kind) await guard.before(kind, info);
  let res: Response;
  try { res = await fetch(url, { ...opts, cache: "no-store" }); }
  catch (e) { if (kind) await guard.fail(kind, String(e)); throw e; }
  const text = await res.text();
  let body: any;
  try { body = JSON.parse(text); } catch { body = text; }
  if (!res.ok) {
    const msg = typeof body === "string" ? body : JSON.stringify(body.error || body);
    if (kind) await guard.fail(kind, msg);
    throw new Error(`${res.status} ${url.split("?")[0].replace(IG, "").replace(FB, "")}: ${msg.slice(0, 400)}`);
  }
  if (kind) await guard.ok(kind, info);
  return body;
}
const form = (o: Record<string, unknown>) =>
  new URLSearchParams(Object.entries(o).filter(([, v]) => v != null && v !== "").map(([k, v]) => [k, String(v)]));

export async function me(token: string) {
  return http(`${IG}/me?fields=user_id,username,account_type,followers_count,media_count&access_token=${encodeURIComponent(token)}`);
}

export async function refreshToken(token: string): Promise<string> {
  if (token.startsWith("EAA")) return token; // Facebook/Unified-login tokens are refreshed by Meta, not here
  const b = await http(`${IG_ROOT}/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(token)}`);
  return b.access_token;
}

export async function createReel(userId: string, token: string, p: { video_url: string; caption: string; thumb_offset: number }) {
  return http(`${B(token)}/${userId}/media`, {
    method: "POST",
    body: form({ media_type: "REELS", video_url: p.video_url, caption: p.caption, share_to_feed: "true", thumb_offset: p.thumb_offset, access_token: token }),
  }) as Promise<{ id: string }>;
}

// Carousel (photo) post: one child container per image, then the CAROUSEL container
export async function createCarousel(userId: string, token: string, p: { images: string[]; caption: string }) {
  const children: string[] = [];
  for (const image_url of p.images.slice(0, 10)) {
    const c = await http(`${B(token)}/${userId}/media`, { method: "POST", body: form({ image_url, is_carousel_item: "true", access_token: token }) });
    children.push(c.id);
  }
  return http(`${B(token)}/${userId}/media`, {
    method: "POST",
    body: form({ media_type: "CAROUSEL", children: children.join(","), caption: p.caption, access_token: token }),
  }) as Promise<{ id: string }>;
}

export async function containerStatus(id: string, token: string) {
  return http(`${B(token)}/${id}?fields=status_code,status&access_token=${encodeURIComponent(token)}`) as Promise<{ status_code: string; status?: string }>;
}

export async function publish(userId: string, token: string, creationId: string) {
  return http(`${B(token)}/${userId}/media_publish`, { method: "POST", body: form({ creation_id: creationId, access_token: token }) }) as Promise<{ id: string }>;
}

// Video file URL of a posted reel (works with IGAA or EAA tokens).
export async function mediaUrl(mediaId: string, token: string): Promise<string> {
  try { return (await http(`${B(token)}/${mediaId}?fields=media_url&access_token=${encodeURIComponent(token)}`)).media_url || ""; } catch { return ""; }
}

export async function permalink(mediaId: string, token: string): Promise<string> {
  try { return (await http(`${B(token)}/${mediaId}?fields=permalink&access_token=${encodeURIComponent(token)}`)).permalink || ""; } catch { return ""; }
}

async function insightsWith(mediaId: string, token: string) {
  const t = encodeURIComponent(token);
  const full = "views,reach,likes,comments,shares,saved,total_interactions,ig_reels_avg_watch_time,ig_reels_video_view_total_time";
  let body: any;
  try { body = await http(`${B(token)}/${mediaId}/insights?metric=${full}&access_token=${t}`); }
  catch { body = await http(`${B(token)}/${mediaId}/insights?metric=views,reach,likes,comments,shares,saved,total_interactions&access_token=${t}`); }
  const out: Record<string, number> = {};
  for (const m of body.data || []) out[m.name] = m.values?.[0]?.value ?? 0;
  return out;
}

// All tokens worth trying for insights: posting token first, then the other one. The EAA
// (Unified login) token may lack the insights permission while the IGAA one has it, or the reverse.
export const insightTokens = (c: { reply_token?: string; reply_token_at?: number; ig_token?: string; token_refreshed_at?: number }) =>
  [...new Set([postTokenFor(c), c.ig_token || "", c.reply_token || ""].filter(Boolean))];

// refused for good (no permission, or a dead token) as opposed to a passing glitch
export const isPermissionError = (e: any) => /\(#10\)|"code":(10|190|200)\b|\(#200\)|permission|validating access token/i.test(String(e?.message || e));

// Insights with the first token that works. When every token is refused, the last error is thrown.
export async function insights(mediaId: string, tokens: string | string[]) {
  const list = Array.isArray(tokens) ? tokens : [tokens];
  const errs: string[] = [];
  for (const t of list) {
    try { return await insightsWith(mediaId, t); } catch (e: any) { errs.push(`${t.slice(0, 4)}: ${e.message}`); }
  }
  // every token refused: say so for each (posting token first)
  throw new Error(errs.join(" | ") || "no token");
}

// Likes + comments from the media object itself (no insights permission needed). Views need insights.
export async function mediaCounts(mediaId: string, token: string): Promise<Record<string, number>> {
  const b = await http(`${B(token)}/${mediaId}?fields=like_count,comments_count&access_token=${encodeURIComponent(token)}`);
  const out: Record<string, number> = {};
  if (b.like_count != null) out.likes = b.like_count;
  if (b.comments_count != null) out.comments = b.comments_count;
  return out;
}

// Which permissions a token has (Facebook-Graph EAA tokens only)
export async function tokenScopes(token: string): Promise<string[] | string> {
  if (!token.startsWith("EAA")) return "IGAA token (scopes not readable)";
  try {
    const b = await http(`${FB}/debug_token?input_token=${encodeURIComponent(token)}&access_token=${encodeURIComponent(token)}`);
    return b.data?.scopes || [];
  } catch (e: any) { return e.message.slice(0, 200); }
}

// ---- comments + messages (needs instagram_business_manage_comments + instagram_business_manage_messages)
const tq = (token: string) => `access_token=${encodeURIComponent(token)}`;
const json = (o: unknown) => ({ method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(o) });

export type IgMedia = { id: string; caption?: string; timestamp: string; permalink?: string; comments_count?: number; media_product_type?: string; thumbnail_url?: string };
export async function listMedia(userId: string, token: string, limit = 25): Promise<IgMedia[]> {
  const b = await http(`${B(token)}/${userId}/media?fields=id,caption,timestamp,permalink,comments_count,media_product_type,thumbnail_url&limit=${limit}&${tq(token)}`);
  return b.data || [];
}

export type IgComment = { id: string; text: string; timestamp: string; username?: string; from?: { id: string; username: string } };
// newest first; stops at pages older than `sinceMs`
export async function listComments(mediaId: string, token: string, sinceMs: number, maxPages = 10): Promise<IgComment[]> {
  const out: IgComment[] = [];
  let url: string | undefined = `${B(token)}/${mediaId}/comments?fields=id,text,timestamp,username,from&limit=50&${tq(token)}`;
  for (let p = 0; url && p < maxPages; p++) {
    const b: any = await http(url);
    const page: IgComment[] = b.data || [];
    out.push(...page);
    if (!page.length || page.every((c) => Date.parse(c.timestamp) < sinceMs)) break;
    url = b.paging?.next;
  }
  return out;
}

export async function replyToComment(commentId: string, token: string, message: string) {
  return http(`${B(token)}/${commentId}/replies`, { method: "POST", body: form({ message, access_token: token }) });
}

// a new top-level comment on our own post (Instagram's API can't pin it: pin it in the app)
export async function commentOnMedia(mediaId: string, token: string, message: string): Promise<{ id: string }> {
  return http(`${B(token)}/${mediaId}/comments`, { method: "POST", body: form({ message, access_token: token }) });
}

// "private reply": a DM to the person who wrote the comment (once per comment, within 7 days)
export async function privateReply(userId: string, token: string, commentId: string, text: string) {
  return http(`${B(token)}/${userId}/messages?${tq(token)}`, json({ recipient: { comment_id: commentId }, message: { text } }));
}

// Same private reply, but the link goes in a button card (Instagram refuses some raw links in text)
export async function privateReplyCard(userId: string, token: string, commentId: string, p: { title: string; subtitle: string; url: string; button: string }) {
  const element = { title: p.title.slice(0, 80), subtitle: p.subtitle.slice(0, 80), buttons: [{ type: "web_url", url: p.url, title: p.button.slice(0, 20) }] };
  return http(`${B(token)}/${userId}/messages?${tq(token)}`, json({ recipient: { comment_id: commentId }, message: { attachment: { type: "template", payload: { template_type: "generic", elements: [element] } } } }));
}

export type QR = { title: string; payload: string };
const qrs = (q: QR[]) => q.map((x) => ({ content_type: "text", title: x.title.slice(0, 20), payload: x.payload }));
export type CardBtn = { title: string; url: string };
const card = (p: { title: string; subtitle?: string; image_url?: string; buttons: CardBtn[] }) => ({
  attachment: { type: "template", payload: { template_type: "generic", elements: [{
    title: p.title.slice(0, 80), ...(p.subtitle ? { subtitle: p.subtitle.slice(0, 80) } : {}), ...(p.image_url ? { image_url: p.image_url } : {}),
    buttons: p.buttons.slice(0, 3).map((b) => ({ type: "web_url", url: b.url, title: b.title.slice(0, 20) })),
  }] } },
});
// private reply (to a comment) with quick-reply buttons; a tap comes back as a normal DM we can read
export async function privateReplyQR(userId: string, token: string, commentId: string, text: string, q: QR[]) {
  return http(`${B(token)}/${userId}/messages?${tq(token)}`, json({ recipient: { comment_id: commentId }, message: { text, quick_replies: qrs(q) } }));
}
export async function sendQR(userId: string, token: string, recipientId: string, text: string, q: QR[]) {
  return http(`${B(token)}/${userId}/messages?${tq(token)}`, json({ recipient: { id: recipientId }, message: { text, quick_replies: qrs(q) } }));
}
// Several cards in one DM (Instagram shows them as a swipeable row, max 10), each with its own button
export type CardEl = { title: string; subtitle?: string; image_url?: string; url: string; button: string };
const cardsMsg = (els: CardEl[]) => ({ attachment: { type: "template", payload: { template_type: "generic", elements: els.slice(0, 10).map((e) => ({
  title: e.title.slice(0, 80), ...(e.subtitle ? { subtitle: e.subtitle.slice(0, 80) } : {}), ...(e.image_url ? { image_url: e.image_url } : {}),
  buttons: [{ type: "web_url", url: e.url, title: e.button.slice(0, 20) }],
})) } } });
export async function privateReplyCards(userId: string, token: string, commentId: string, els: CardEl[]) {
  return http(`${B(token)}/${userId}/messages?${tq(token)}`, json({ recipient: { comment_id: commentId }, message: cardsMsg(els) }));
}
export async function sendCards(userId: string, token: string, recipientId: string, els: CardEl[]) {
  return http(`${B(token)}/${userId}/messages?${tq(token)}`, json({ recipient: { id: recipientId }, message: cardsMsg(els) }));
}
export async function sendCard(userId: string, token: string, recipientId: string, p: Parameters<typeof card>[0]) {
  return http(`${B(token)}/${userId}/messages?${tq(token)}`, json({ recipient: { id: recipientId }, message: card(p) }));
}
// does this person (who messaged us) follow the account?
export async function followsUs(igsid: string, token: string): Promise<boolean> {
  const b = await http(`${B(token)}/${igsid}?fields=is_user_follow_business&${tq(token)}`);
  return !!b.is_user_follow_business;
}

export async function userName(igsid: string, token: string): Promise<string | undefined> {
  try { return (await http(`${B(token)}/${igsid}?fields=username&${tq(token)}`)).username; } catch { return undefined; }
}

export async function sendDM(userId: string, token: string, recipientId: string, text: string) {
  return http(`${B(token)}/${userId}/messages?${tq(token)}`, json({ recipient: { id: recipientId }, message: { text } }));
}

export type IgMsg = { id: string; message?: string; created_time: string; from?: { id: string; username?: string }; to?: { data: { id: string; username?: string }[] } };
export type IgConvo = { id: string; updated_time: string; participants?: { data: { id: string; username?: string }[] }; messages?: { data: IgMsg[] } };
export async function conversations(userId: string, token: string, limit = 25): Promise<IgConvo[]> {
  const f = encodeURIComponent("id,updated_time,participants,messages.limit(8){id,message,created_time,from,to}");
  const b = await http(`${B(token)}/${userId}/conversations?platform=instagram&fields=${f}&limit=${limit}&${tq(token)}`);
  return b.data || [];
}

// Every DM thread (paged), with up to `perConvo` latest messages each; used to import old repo links
export async function allConversations(userId: string, token: string, maxPages = 10, perConvo = 40): Promise<IgConvo[]> {
  const f = encodeURIComponent(`id,updated_time,participants,messages.limit(${perConvo}){id,message,created_time,from,to}`);
  let url: string | undefined = `${B(token)}/${userId}/conversations?platform=instagram&fields=${f}&limit=25&${tq(token)}`;
  const out: IgConvo[] = [];
  for (let i = 0; url && i < maxPages; i++) { const b = await http(url); out.push(...(b.data || [])); url = b.paging?.next; }
  return out;
}

// One page of DM threads; pass the returned `next` url to get the following page
export async function conversationsPage(userId: string, token: string, next?: string, perConvo = 40): Promise<{ data: IgConvo[]; next?: string }> {
  const f = encodeURIComponent(`id,updated_time,participants,messages.limit(${perConvo}){id,message,created_time,from,to}`);
  const b = await http(next || `${B(token)}/${userId}/conversations?platform=instagram&fields=${f}&limit=20&${tq(token)}`);
  return { data: b.data || [], next: b.paging?.next };
}

export async function mediaThumb(mediaId: string, token: string): Promise<string | undefined> {
  try {
    const b = await http(`${B(token)}/${mediaId}?fields=thumbnail_url,media_url&access_token=${encodeURIComponent(token)}`);
    return b.thumbnail_url || b.media_url;
  } catch { return undefined; }
}

// Latest messages of the DM thread with one person (newest first), for the AI replies.
// Facebook-Graph (EAA) tokens can ignore user_id and answer with the newest thread of SOMEBODY ELSE, so a thread is
// only used when this person is in it; otherwise the newest threads are searched. null = not found.
export async function convoWith(userId: string, token: string, igsid: string, n = 20): Promise<IgMsg[] | null> {
  const f = encodeURIComponent(`id,updated_time,participants,messages.limit(${n}){id,message,created_time,from}`);
  const mine = (list: IgConvo[] = []) => list.find((c) => c.participants?.data?.some((p) => p.id === igsid) || c.messages?.data?.some((m) => m.from?.id === igsid));
  const b = await http(`${B(token)}/${userId}/conversations?platform=instagram&user_id=${igsid}&fields=${f}&${tq(token)}`);
  let hit = mine(b.data), next: string | undefined;
  for (let page = 0; !hit && page < 3; page++) {
    const p = await conversationsPage(userId, token, next, n);
    hit = mine(p.data); next = p.next;
    if (!next) break;
  }
  return hit ? hit.messages?.data || [] : null;
}
