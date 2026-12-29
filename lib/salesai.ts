// AI lead chat for Instagram DMs (Gemini). SAFE MODE since 2026-12-20 (after the Nov DM ban for
// "prohibited commercial practices"): the AI NEVER talks about price, payment or money. It chats like a
// friendly team member, learns about the person's project, tells them what's coming at our website launch
// (a lifetime listing page they can share + a reel featuring their project) and asks if they want in.
// Every chat is saved (lchat:<igsid>) and every person gets a lead status (yes / maybe / no) for the owner.
// Replies are NOT instant: they wait a few minutes and go out slowly from the cron (human pace, inside the
// anti-block guard caps), and only inside Instagram's 24h window after the person's last message.
import * as ig from "./ig";
import { get, set, lock, unlock, pushList, getList } from "./store";
import { getConfig, getQueue, log } from "./data";
import { getOrders, Order } from "./orders";
import { COMMERCIAL, dmBlocked } from "./dmguard";
import { toListing, buttonFor } from "./listing";
import { isOpen, OPEN_CARD, SITE_URL } from "./launch";

export type SalesCfg = { enabled: boolean; followup: boolean; discount: number; notes: string };
export const DEFAULT_SALES: SalesCfg = { enabled: false, followup: false, discount: 0, notes: "" };
export type Need = { igsid: string; user?: string; said: string; why: string; at: string };
export type SalesLog = { at: string; igsid: string; user?: string; said: string; reply: string; kind: "reply" | "followup" | "classify" | "blocked"; buttons?: boolean; needs?: string; interest?: Interest };
export type Interest = "yes" | "maybe" | "no" | "unknown";
export type Lead = {
  igsid: string; user?: string;
  interest: Interest; note?: string; link?: string;
  first_at: string; last_in?: string; last_out?: string;   // their last message / our last message
  due_at?: number; due_mid?: string;                       // a reply is waiting to go out (slow pace)
  day?: string; n?: number;                                 // AI replies sent today
  wait?: boolean;                                           // asked to be told first (🎁 story reply): gets the "open" card at launch
  check?: boolean;                                          // chat changed: re-sort the interest (no message sent)
  sorted_at?: string;
  card?: { title: string; subtitle: string; url: string; button: string }; // a message waiting for their 24h window (e.g. reel date)
};
export type ChatMsg = { id: string; at: string; from: "them" | "us"; text: string; by?: "ai" };

// key: pasted on the Orders page (Redis), or Vercel env GEMINI_API_KEY
export const getKey = async () => process.env.GEMINI_API_KEY || (await get<string>("sales_key", "")) || "";
export const hasKey = async () => !!(await getKey());
export const keyHint = async () => { const k = await getKey(); return k ? "…" + k.slice(-4) : ""; };
export async function testKey(k: string) {
  try {
    const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1", { headers: { "x-goog-api-key": k }, cache: "no-store", signal: AbortSignal.timeout(15_000) });
    if (r.ok) return { ok: true };
    const j = await r.json().catch(() => ({}));
    return { ok: false, error: String(j?.error?.message || `Google said ${r.status}`).slice(0, 200) };
  } catch (e: any) { return { ok: false, error: e.message.slice(0, 200) }; }
}
export async function getSales(): Promise<SalesCfg> { return { ...DEFAULT_SALES, ...(await get<Partial<SalesCfg>>("sales_ai", {})), followup: false }; }
export const saveSales = (c: SalesCfg) => set("sales_ai", { ...c, followup: false });
export const getPaused = () => get<string[]>("sales_paused", []);
export const getNeeds = () => get<Record<string, Need>>("sales_needs", {});
export const saveNeeds = (n: Record<string, Need>) => set("sales_needs", n);
export const getSalesLog = (n = 40) => getList("sales_log", n) as Promise<SalesLog[]>;
export const getLeads = () => get<Record<string, Lead>>("leads", {});
const saveLeads = (l: Record<string, Lead>) => set("leads", l);
async function patchLead(igsid: string, f: (l: Lead) => void) {
  const all = await getLeads();
  const l = all[igsid] || { igsid, interest: "unknown", first_at: new Date().toISOString() };
  f(l); all[igsid] = l; await saveLeads(all); return l;
}

// ---------- chat history (every message, both sides, kept for good) ----------
export const getChat = (igsid: string) => get<ChatMsg[]>("lchat:" + igsid, []);
const same = (a: ChatMsg, b: ChatMsg) => a.id === b.id || (a.from === b.from && a.text.trim() === b.text.trim() && Math.abs(Date.parse(a.at) - Date.parse(b.at)) < 10 * 60e3);
export async function addChat(igsid: string, msgs: ChatMsg[]) {
  if (!msgs.length) return getChat(igsid);
  const cur = await getChat(igsid);
  for (const m of msgs) {
    const k = cur.findIndex((c) => same(c, m));
    if (k < 0) cur.push(m);
    else if (cur[k].id.startsWith("local:") && !m.id.startsWith("local:")) cur[k] = { ...m, by: cur[k].by || m.by }; // real Instagram id replaces ours
  }
  cur.sort((a, b) => a.at.localeCompare(b.at));
  const out = cur.slice(-400);
  await set("lchat:" + igsid, out);
  return out;
}
// Replace the part of the saved chat that Instagram's real thread covers. Until 23 Dec 2026 a wrong lookup saved other
// people's messages in here ("already answered" was then true for everybody), so anything not in the real thread goes.
export async function syncChat(igsid: string, real: ChatMsg[], full: boolean) {
  if (!real.length) return getChat(igsid);
  const from = full ? "" : real.reduce((a, m) => (m.at < a ? m.at : a), real[0].at);
  const cur = await getChat(igsid);
  const keep = cur.filter((m) => m.at < from || m.by === "ai" || m.id.startsWith("local:") || real.some((r) => same(r, m)) || (m.from === "them" && Date.now() - Date.parse(m.at) < 10 * 60e3));
  if (keep.length !== cur.length) await set("lchat:" + igsid, keep);
  return addChat(igsid, real);
}
const fromIg = (igsid: string, msgs: ig.IgMsg[]): ChatMsg[] => msgs.map((m) => ({ id: m.id, at: new Date(m.created_time).toISOString(), from: m.from?.id === igsid ? "them" : "us", text: m.message || "[photo/attachment]" }));

// tried in order: Google often answers "high demand" (503) on one model while another is free
const MODELS = [...(process.env.GEMINI_MODEL ? [process.env.GEMINI_MODEL] : []), "gemini-3.5-flash-lite", "gemini-flash-lite-latest", "gemini-3.1-flash-lite", "gemini-3.8-flash"];
const MAX_AI_PER_DAY = 8;          // per person
const WINDOW_MS = 23 * 3600e3;     // Instagram: replies only within 24h of their last message (we keep 1h spare)
const PER_RUN = 2;                 // replies per cron run (cron = every 5 min) -> slow, human pace

type Out = { reply: string; interest: Interest; note: string; project_link: string; needs_owner: boolean; owner_note: string; send_repos?: string[] };
const SCHEMA = {
  type: "OBJECT",
  properties: {
    reply: { type: "STRING", description: "The DM to send, plain text. Empty string if no reply is needed (they just said thanks/ok, or the chat is over)." },
    interest: { type: "STRING", enum: ["yes", "maybe", "no", "unknown"], description: "yes = they clearly want their project on our website listing + reel. maybe = curious / asking questions / not decided. no = said no or not interested. unknown = no signal yet (e.g. only asked for a repo link from a reel)." },
    note: { type: "STRING", description: "One short line for the owner: what they build and where they stand (e.g. 'Flutter habit app, wants in at launch, sent link')." },
    project_link: { type: "STRING", description: "Their own project link (GitHub, website, app store) if it appears anywhere in the chat, else empty." },
    needs_owner: { type: "BOOLEAN", description: "true when a human must step in: they say they already paid / talk about an old payment or order, complaint, refund, partnership, press, anything unclear." },
    owner_note: { type: "STRING", description: "If needs_owner: one short line on what they need. Otherwise empty." },
    send_repos: { type: "ARRAY", items: { type: "STRING" }, description: "URLs copied exactly from OUR RECENT REELS to send as link cards (max 3). Only when they ask for a repo from one of our reels." },
  },
  required: ["reply", "interest", "note", "project_link", "needs_owner", "owner_note"],
};

const SYSTEM = (s: SalesCfg, open = isOpen()) => `You are the DM voice of @git.mate, an Instagram page that makes dark motion-design reels about GitHub repos and side projects built by developers. You chat with people who DM us: mostly developers who want their project seen. Write like a friendly developer from the git.mate team texting, never like a salesperson or a bot.

${open ? "OUR WEBSITE (it is OPEN now)" : "WHAT IS COMING (our website launch)"}. Right now it is ${new Date().toUTCString()}; India time is 5:30 hours ahead.
${open ? `- The git.mate website is ALREADY OPEN (since Friday 25 December 2026, 8:00 PM India time). Talk about it in the present. NEVER tell anyone to wait, to come back later or to send an emoji after 8:00 PM, even if our older messages in this chat said so.
- When they want in, ask about the website, or answer our launch messages with an emoji (🎁 or any other): say it is open and put the git.mate website URL from OUR RECENT REELS in send_repos so they get the link card. Once per chat is enough.` : `- The git.mate website opens on Friday 25 December 2026, 8:00 PM India time (9:30 AM New York). You may tell people this date and time. After that moment the website is OPEN: say so, and put the git.mate website URL from OUR RECENT REELS in send_repos so they get the link card.
- Some people reply with 🎁 (or a short "me", "yes", "want") to our story "Want it first?". They want to be told first when it opens. Before the opening: thank them, say they're on the list, tell them to send any emoji here on Friday after 8:00 PM India time to get the link, and ask what they are building.`}
- If they only sent a photo, sticker or shared post, you can't see it: answer friendly in one line and ask what it's about.
- Never mention Christmas; if you want a theme, it is our last drop before 2027.
${open ? "- Instagram only lets us message people within 24 hours of their last message, so never promise to message them later." : `- Instagram only lets us message people within 24 hours of their last message. So before the opening NEVER promise "we'll message you first" or "we'll send the link the second it opens" on its own: when they want in or want to be told, ask them to send us any emoji here on Friday after 8:00 PM India time, and the link comes right back.`}
- Projects that join get: (1) their own proper listing page on our website, made from their repo (screenshots, what it does, links), which stays up for lifetime and they can share anywhere (portfolio, LinkedIn, X, README); (2) we make a motion video/reel about their project and feature it on @git.mate.
- They only send the project link. We do everything else.
- Any project works: GitHub repo, app, website, AI tool, open source library.

YOUR JOB
1. Be genuinely interested in what they build. Ask one simple question at a time if useful (what it does, who it's for, the link).
2. Tell them about ${open ? "the website" : "the launch"} in a natural way (not a copy-paste pitch), and ask if they want their project ${open ? "on it" : "in when it opens"}.
3. If they say yes: thank them, make sure we have their project link, and ${open ? "send the website link card if they don't have it yet" : "tell them to drop any emoji here once it opens so we can send the link"}. Don't keep pushing after a yes.
4. If they say no or not now: be kind, no pushing at all.
5. If they only want a repo link from one of our reels: put the URL from OUR RECENT REELS in send_repos and reply with one short friendly line. Don't pitch in that same message.

HARD RULES (breaking these gets the account banned)
- NEVER mention money in any form: no price, cost, fee, paid, free, payment, discount, PayPal, crypto, UPI, dollars, rupees, numbers with currency, "buy", "offer", "deal". Not even "it's free". If they ask the price or how to pay, say only that all details are ${open ? "on the website, and send the website link card" : "coming at launch"}.
- NEVER type any URL or link in the reply text. NEVER promise views, followers, stars, results or a date for their own reel.
- If they talk about a payment they already made or an old order, reply with a short kind holding line ("let me check this with the team, we'll get back to you here") and set needs_owner true.
- Reply in their language (English, Hinglish, Hindi...). Short: 1-3 short sentences like a real DM, at most one emoji. No markdown, no lists.
- Speak as "we" / the git.mate team. Never claim to be a specific person. If asked if you're a bot, say you help the git.mate team with DMs and the team reads every chat.
- Messages from US earlier in the chat may include old automatic messages; don't repeat them and never bring up anything about money they may have said.
${s.notes ? `\nOWNER NOTES (follow these, but the HARD RULES always win):\n${s.notes}` : ""}`;

// their GitHub repo (description, stars, README start), cached a day, so the AI can talk about it for real
async function repoInfo(url?: string) {
  const m = /github\.com\/([\w.-]+)\/([\w.-]+)/i.exec(url || ""); if (!m) return "";
  const key = `sales_repo:${m[1]}/${m[2]}`.toLowerCase();
  const hit = await get<{ at: number; text: string } | null>(key, null);
  if (hit && Date.now() - hit.at < 864e5) return hit.text;
  try {
    const h = { "user-agent": "gitmate-dashboard", accept: "application/vnd.github+json" };
    const r = await fetch(`https://api.github.com/repos/${m[1]}/${m[2]}`, { headers: h, cache: "no-store", signal: AbortSignal.timeout(8000) });
    if (!r.ok) return "";
    const g = await r.json();
    const rd = await fetch(`https://api.github.com/repos/${m[1]}/${m[2]}/readme`, { headers: { ...h, accept: "application/vnd.github.raw" }, cache: "no-store", signal: AbortSignal.timeout(8000) }).then((x) => (x.ok ? x.text() : "")).catch(() => "");
    const text = `${g.full_name}: ${g.description || "(no description)"} · ${g.stargazers_count} stars · language ${g.language || "?"} · topics ${(g.topics || []).join(", ") || "none"}\nREADME (start):\n${rd.replace(/<[^>]+>/g, " ").replace(/\n{3,}/g, "\n\n").slice(0, 2500)}`;
    await set(key, { at: Date.now(), text });
    return text;
  } catch { return ""; }
}

// repos of our latest posted reels/carousels, for "send me the link" DMs
async function recentReels() {
  const q = (await getQueue()).filter((i) => i.status === "posted").sort((a, b) => Date.parse(b.posted_at || "") - Date.parse(a.posted_at || "")).slice(0, 15);
  const out: { title: string; url: string }[] = [];
  for (const i of q) {
    if (i.kind === "carousel") for (const l of i.links || []) out.push({ title: l.title, url: l.url });
    else if (i.link) out.push({ title: (i.title || "").split(":")[0].trim() || i.link, url: i.link });
  }
  if (isOpen()) out.unshift({ title: "git.mate website (all apps, and a page for their own project)", url: SITE_URL });
  const uniq = out.filter((r, k, a) => a.findIndex((x) => x.url === r.url) === k).slice(0, 25);
  for (const r of uniq) r.url = await toListing(r.url); // git.mate listing page, not GitHub (owner rule 2026-12-21)
  return uniq;
}

async function gemini(system: string, prompt: string) {
  const key = await getKey(); const t0 = Date.now();
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: { temperature: 0.6, maxOutputTokens: 2000, responseMimeType: "application/json", responseSchema: SCHEMA },
  });
  let err = "";
  for (const model of MODELS) {
    const left = 45_000 - (Date.now() - t0); if (left < 5_000) break;
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST", cache: "no-store", signal: AbortSignal.timeout(Math.min(12_000, left)),
        headers: { "content-type": "application/json", "x-goog-api-key": key }, body,
      });
      const b = await r.json().catch(() => ({}));
      const txt = b?.candidates?.[0]?.content?.parts?.map((p: any) => p.text || "").join("");
      if (r.ok && txt) return JSON.parse(txt) as Out;
      err = `${model} ${r.status}: ${String(b?.error?.message || "empty answer").slice(0, 120)}`;
      if (r.status === 400 || r.status === 401 || r.status === 403) break;
    } catch (e: any) { err = `${model}: ${e.message.slice(0, 120)}`; }
  }
  throw new Error(`Gemini: ${err}`);
}

const clean = (o: Out, okUrls: Set<string>): Out => ({
  reply: String(o.reply || "").trim(),
  interest: (["yes", "maybe", "no", "unknown"] as Interest[]).includes(o.interest) ? o.interest : "unknown",
  note: String(o.note || "").slice(0, 200), project_link: String(o.project_link || "").slice(0, 300),
  needs_owner: !!o.needs_owner, owner_note: String(o.owner_note || "").slice(0, 200),
  send_repos: (Array.isArray(o.send_repos) ? o.send_repos : []).map(String).filter((u, k, a) => okUrls.has(u) && a.indexOf(u) === k).slice(0, 3),
});
const unsafe = (t: string) => COMMERCIAL.test(t) || /https?:\/\/|www\.|\.(com|site|io|dev|app)\b/i.test(t) || /\bfree\b|\bmuft\b|\bfree of\b/i.test(t);

// Read the whole saved chat and write the next reply (mode "reply") or only sort their interest (mode "sort").
async function think(igsid: string, mode: "reply" | "sort") {
  const cfg = await getConfig(); const tok = ig.replyTokenFor(cfg);
  let verified = false;
  try {
    const real = await ig.convoWith(cfg.ig_user_id!, tok, igsid, 30);
    if (real?.length) { await syncChat(igsid, fromIg(igsid, real), real.length < 30); verified = true; }
  } catch (e: any) { await log("warn", `AI chat: could not read chat: ${e.message.slice(0, 120)}`); }
  // thread not found: only trust what the webhook and the AI itself saved
  const chat = (await getChat(igsid)).filter((m) => verified || m.from === "them" || m.by === "ai");
  const [s, orders, leads] = await Promise.all([getSales(), getOrders(), getLeads()]);
  const o: Order | undefined = orders.find((x) => x.igsid === igsid);
  const lead = leads[igsid];
  const link = lead?.link || o?.repo;
  const proj = await repoInfo(link);
  const reels = mode === "reply" ? await recentReels() : [];
  const lines = chat.slice(-40).map((m) => `${m.from === "them" ? "THEM" : "US"} (${m.at.slice(0, 16).replace("T", " ")}): ${m.text.slice(0, 600)}`);
  const task = mode === "reply"
    ? "Write our next reply to their latest message, and sort their interest."
    : "Do NOT write a message (reply must be an empty string). Only read the chat and fill interest, note, project_link, needs_owner.";
  const prompt = `Instagram user: @${lead?.user || o?.user || "unknown"}\n${link ? `Their project link: ${link}\n` : ""}${proj ? `\nTHEIR PROJECT (from GitHub):\n${proj}\n` : ""}${reels.length ? `\nOUR RECENT REELS (newest first):\n${reels.map((r) => `- ${r.title}: ${r.url}`).join("\n")}\n` : ""}\nChat so far (oldest first):\n${lines.join("\n") || "(empty)"}\n\n${task}`;
  const ok = new Set(reels.map((r) => r.url));
  let out = clean(await gemini(SYSTEM(s), prompt), ok);
  if (mode === "sort") out.reply = "";
  out.reply = launchTime(out.reply);
  if (out.reply && unsafe(out.reply)) {
    // one retry with a hard reminder, then give up and hand it to the owner
    out = clean(await gemini(SYSTEM(s), prompt + `\n\nYour previous draft broke a HARD RULE (it mentioned money/free/price or had a link): "${out.reply}". Rewrite it with no money words, no "free", and no links.`), ok);
    out.reply = launchTime(out.reply);
    if (unsafe(out.reply)) { out.needs_owner = true; out.owner_note = out.owner_note || "AI reply had money words, not sent"; out.reply = ""; }
  }
  return { out, chat, user: lead?.user || o?.user };
}

// The AI once mixed 8:00 PM India with 9:30 AM New York and told someone "8:30 PM". The launch is at 8:00 PM India time.
const launchTime = (t: string) => t.replace(/\b8[:.]30(\s*p\.?m)/gi, "8:00$1");

// save what the AI learned about this person
async function learn(igsid: string, user: string | undefined, out: Out, said: string) {
  await patchLead(igsid, (l) => {
    if (user) l.user = user;
    // a "yes" stays a yes unless they clearly say no later
    if (out.interest !== "unknown" && !(l.interest === "yes" && out.interest === "maybe")) l.interest = out.interest;
    if (out.note) l.note = out.note;
    if (out.project_link && !/git\.?mate/i.test(out.project_link)) l.link = out.project_link;
    l.sorted_at = new Date().toISOString(); l.check = false;
  });
  if (out.needs_owner) { const n = await getNeeds(); n[igsid] = { igsid, user, said: said.slice(0, 300), why: out.owner_note || "needs you", at: new Date().toISOString() }; await saveNeeds(n); }
}

export async function findLeadByUser(user: string) {
  return Object.values(await getLeads()).find((l) => (l.user || "").toLowerCase() === user.toLowerCase());
}
// Send a card now if their 24h window is open, else keep it and send it when they next write.
export async function queueCard(igsid: string, card: NonNullable<Lead["card"]>) {
  const l = (await getLeads())[igsid];
  if (l?.last_in && Date.now() - Date.parse(l.last_in) < WINDOW_MS) {
    try { await sendLeadCard(igsid, card); return "sent"; } catch (e: any) { if (!String(e?.message).startsWith("GUARD ")) await log("warn", `card DM: ${String(e?.message).slice(0, 120)}`); }
  }
  await patchLead(igsid, (x) => { x.card = card; });
  return "waiting for their next DM (24h window)";
}
async function sendLeadCard(igsid: string, card: NonNullable<Lead["card"]>) {
  const cfg = await getConfig();
  await ig.sendCard(cfg.ig_user_id!, ig.replyTokenFor(cfg), igsid, { title: card.title, subtitle: card.subtitle, buttons: [{ title: card.button, url: card.url }] });
  const at = new Date().toISOString();
  await addChat(igsid, [{ id: "local:" + Date.now(), at, from: "us", text: `[card] ${card.title} · ${card.subtitle} · ${card.url}`, by: "ai" }]);
  await patchLead(igsid, (x) => { x.card = undefined; x.last_out = at; });
}

// every incoming DM (webhook): save it to the history and remember the time (24h window)
export async function noteInbound(igsid: string, mid: string, text = "") {
  const at = new Date().toISOString();
  await addChat(igsid, [{ id: mid, at, from: "them", text: text || "[photo/attachment]" }]);
  await patchLead(igsid, (l) => { l.last_in = at; l.check = true; if (/🎁/u.test(text) && !isOpen()) l.wait = true; });
}

// A DM none of the fixed flows handled (or a FEATURE / repo-link DM in safe mode): schedule a slow AI reply.
// Returns true when the AI will answer it.
export async function salesReply(m: { igsid: string; mid: string; text: string }) {
  if (!m.text.trim() || !(await hasKey())) return false;
  const s = await getSales();
  if (!s.enabled || (await getPaused()).includes(m.igsid)) return false;
  // wait 3-9 minutes like a person would (the cron sends it); a newer message from them replaces this one
  const due = Date.now() + (3 + Math.random() * 6) * 60e3;
  await patchLead(m.igsid, (l) => { l.due_at = l.due_at && l.due_mid ? Math.min(l.due_at + 60e3, due) : due; l.due_mid = m.mid; });
  return true;
}

// Once, when the website opens: everyone who said yes (or replied 🎁) gets the "it's open" card. leadTick sends it at the
// guard's pace to people inside Instagram's 24h window; the others get it when they next write to us.
async function launchCards() {
  if (!isOpen() || (await get<boolean>("launch_cards", false))) return;
  const all = await getLeads(); let n = 0;
  const paused = await getPaused();
  for (const l of Object.values(all)) if ((l.interest === "yes" || l.wait) && !l.card && !paused.includes(l.igsid)) { l.card = OPEN_CARD; l.wait = undefined; n++; }
  await saveLeads(all); await set("launch_cards", true);
  await log("info", `Launch: ${n} people who asked to hear first get the "git.mate is open" card (now if they wrote in the last 24h, else on their next DM)`);
}

// Cron (every 5 min): send the replies that are due, a couple per run, inside the 24h window and the guard caps.
export async function leadTick(opts: { until?: number } = {}) {
  if (await dmBlocked()) return { skipped: "DMs blocked by Instagram" }; // don't spend AI calls on replies that can't go out
  // waiting cards (reel date etc.) go out first, whenever the person's 24h window is open (AI on or off)
  for (const l of Object.values(await getLeads()).filter((x) => x.card && x.last_in && Date.now() - Date.parse(x.last_in) < WINDOW_MS)
    .sort((a, b) => a.last_in!.localeCompare(b.last_in!)).slice(0, 2)) {
    // a card that failed waits an hour (it was re-sent and logged every 5 min for up to 24h)
    if (!(await lock("card_try:" + l.igsid, 3600))) continue;
    try { await sendLeadCard(l.igsid, l.card!); await unlock("card_try:" + l.igsid); } catch (e: any) { if (String(e?.message).startsWith("GUARD ")) { await unlock("card_try:" + l.igsid); break; } await log("warn", `card DM failed, trying again in 1h: ${String(e?.message).slice(0, 120)}`); }
  }
  await launchCards();
  if (!(await hasKey())) return { skipped: "no key" };
  const s = await getSales();
  if (!s.enabled) return { skipped: "off" };
  if (!(await lock("lead_tick", 240))) return { skipped: "busy" };
  const until = opts.until || Date.now() + 40e3;
  const paused = await getPaused();
  const due = Object.values(await getLeads()).filter((l) => l.due_at && l.due_at <= Date.now()).sort((a, b) => a.due_at! - b.due_at!);
  let sent = 0, sorted = 0; const skipped: string[] = [];
  const day = new Date().toISOString().slice(0, 10);
  for (const l of due) {
    if (sent >= PER_RUN || Date.now() > until - 15e3) break;
    const drop = async (why: string) => { skipped.push(`@${l.user || l.igsid}: ${why}`); await patchLead(l.igsid, (x) => { x.due_at = undefined; x.due_mid = undefined; }); };
    if (paused.includes(l.igsid)) { await drop("paused"); continue; }
    if (!l.last_in || Date.now() - Date.parse(l.last_in) > WINDOW_MS) { await drop("24h window closed"); continue; }
    if (l.day === day && (l.n || 0) >= MAX_AI_PER_DAY) { await drop("daily AI limit for this person"); continue; }
    try {
      const { out, chat, user } = await think(l.igsid, "reply");
      const last = chat[chat.length - 1];
      if (last && last.from === "us") { await drop("already answered"); continue; } // the owner (or we) answered meanwhile
      const said = [...chat].reverse().find((c) => c.from === "them")?.text || "";
      await learn(l.igsid, user, out, said);
      const cfg = await getConfig(); const tok = ig.replyTokenFor(cfg);
      if (out.reply) {
        await ig.sendDM(cfg.ig_user_id!, tok, l.igsid, out.reply.slice(0, 1000));
        const at = new Date().toISOString();
        await addChat(l.igsid, [{ id: "local:" + Date.now(), at, from: "us", text: out.reply, by: "ai" }]);
        await patchLead(l.igsid, (x) => { x.last_out = at; x.due_at = undefined; x.due_mid = undefined; x.n = (x.day === day ? x.n || 0 : 0) + 1; x.day = day; });
        sent++;
      } else await patchLead(l.igsid, (x) => { x.due_at = undefined; x.due_mid = undefined; });
      if (out.send_repos?.length) {
        const reels = await recentReels();
        await ig.sendCards(cfg.ig_user_id!, tok, l.igsid, out.send_repos.map((u) => ({
          title: reels.find((r) => r.url === u)?.title || "Repo", subtitle: u.replace(/^https?:\/\/(www\.)?/, ""), url: u, button: buttonFor(u),
        })));
      }
      await pushList("sales_log", { at: new Date().toISOString(), igsid: l.igsid, user, said: said.slice(0, 300), reply: out.reply, kind: "reply", interest: out.interest, needs: out.needs_owner ? out.owner_note : undefined } satisfies SalesLog, 300);
    } catch (e: any) {
      const msg = String(e?.message || e);
      if (msg.startsWith("GUARD ")) { skipped.push(`guard: ${msg.slice(6, 120)}`); break; } // caps / cooldown: try again next run
      await log("error", `AI chat: ${msg.slice(0, 200)}`);
      await patchLead(l.igsid, (x) => { x.due_at = Date.now() + 15 * 60e3; }); // retry later (window check still applies)
    }
  }
  // spare time: sort chats that changed (no message is sent)
  for (const l of Object.values(await getLeads()).filter((x) => x.check && !x.due_at).slice(0, 3)) {
    if (Date.now() > until - 15e3) break;
    try { const { out, chat, user } = await think(l.igsid, "sort"); await learn(l.igsid, user, out, [...chat].reverse().find((c) => c.from === "them")?.text || ""); sorted++; }
    catch (e: any) { await patchLead(l.igsid, (x) => { x.check = false; }); await log("warn", `AI sort: ${String(e?.message || e).slice(0, 160)}`); }
  }
  return { sent, sorted, waiting: due.length - sent, skipped };
}

// Import every DM thread from Instagram into the history, mark them all for sorting, and schedule slow
// replies to people whose last message is still unanswered and inside the 24h window.
// Works in steps (a page of 20 threads at a time, ~35s per call): call again until done = true.
export async function importChats(opts: { restart?: boolean } = {}) {
  const t0 = Date.now();
  const cfg = await getConfig(); const tok = ig.replyTokenFor(cfg);
  const st = opts.restart ? { pages: 0, people: 0, replies: 0 } : await get<{ next?: string; pages: number; people: number; replies: number }>("lead_import", { pages: 0, people: 0, replies: 0 });
  let next = st.next; let done = false;
  while (Date.now() - t0 < 35e3) {
    const page = await ig.conversationsPage(cfg.ig_user_id!, tok, next);
    const leads = await getLeads();
    for (const cv of page.data) {
      const other = cv.participants?.data?.find((p) => p.id !== cfg.ig_user_id && p.username !== cfg.username);
      if (!other?.id) continue;
      const msgs = fromIg(other.id, cv.messages?.data || []);
      if (!msgs.length) continue;
      st.people++;
      await addChat(other.id, msgs);
      const sortedMsgs = msgs.slice().sort((a, b) => a.at.localeCompare(b.at));
      const lastIn = [...sortedMsgs].reverse().find((m) => m.from === "them")?.at;
      const lastOut = [...sortedMsgs].reverse().find((m) => m.from === "us")?.at;
      const l = leads[other.id] || { igsid: other.id, interest: "unknown" as Interest, first_at: sortedMsgs[0].at };
      l.user = other.username || l.user; l.last_in = lastIn || l.last_in; l.last_out = lastOut || l.last_out; l.check = true;
      if (Date.parse(sortedMsgs[0].at) < Date.parse(l.first_at)) l.first_at = sortedMsgs[0].at;
      const last = sortedMsgs[sortedMsgs.length - 1];
      if (last.from === "them" && Date.now() - Date.parse(last.at) < 20 * 3600e3 && !l.due_at) {
        l.due_at = Date.now() + (4 + st.replies * 6 + Math.random() * 4) * 60e3; l.due_mid = last.id; st.replies++; // spread out: ~1 every 6 min
      }
      leads[other.id] = l;
    }
    await saveLeads(leads);
    st.pages++; next = page.next;
    if (!next || st.pages >= 40) { done = true; break; }
  }
  await set("lead_import", done ? { pages: 0, people: 0, replies: 0 } : { ...st, next });
  if (done) await log("info", `AI chat: imported ${st.people} DM threads, ${st.replies} unanswered ones get a slow reply`);
  return { done, pages: st.pages, people: st.people, replies_scheduled: st.replies };
}

// Sort many chats at once (no message is sent), 4 at a time for ~40s; call again until left = 0.
export async function sortLeads() {
  if (!(await hasKey())) return { error: "no key" };
  const t0 = Date.now(); let sorted = 0;
  while (Date.now() - t0 < 38e3) {
    const batch = Object.values(await getLeads()).filter((x) => x.check && !x.due_at).slice(0, 4);
    if (!batch.length) break;
    // ask Gemini in parallel, but save one by one (the leads map is one Redis key)
    const res = await Promise.all(batch.map((l) => think(l.igsid, "sort").catch(() => null)));
    for (const [k, r] of res.entries()) {
      if (r) { await learn(batch[k].igsid, r.user, r.out, [...r.chat].reverse().find((c) => c.from === "them")?.text || ""); sorted++; }
      else await patchLead(batch[k].igsid, (x) => { x.check = false; });
    }
  }
  const left = Object.values(await getLeads()).filter((x) => x.check && !x.due_at).length;
  return { sorted, left };
}

// Old follow-up nudges are off for good in safe mode (unasked messages look like spam).
export async function salesFollowups() { return { skipped: "off in safe mode" }; }
