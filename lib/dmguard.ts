// DM / comment anti-block guard. EVERY automated send (private reply, DM, quick reply, card,
// public comment reply, link comment) passes through before() first, and ok()/fail() after.
//
// What it enforces (defaults below, change with PUT /api/guard):
//  - hourly + daily caps per kind (dm / comment), with a lower "warm-up" cap for new accounts
//  - a random human-like gap between sends (never two sends back to back)
//  - per-recipient cap (max N automated messages to one person per 24h)
//  - no identical text blasted to many people in one hour (duplicate-text cap)
//  - commercial words (payment, crypto, wallet, price) blocked in automated DMs unless allowed
//    (git.mate got "prohibited commercial practices" restriction from automated paid offers + crypto address)
//  - error backoff: rate-limit errors -> cooldown that doubles each time (30m, 1h, 2h... max 24h)
//  - Instagram refuses a DM as blocked/restricted -> DM BLOCK: only DMs stop, comment replies carry the link instead
//    (lib/autoreply.ts); stays on until someone turns it off (dashboard Inbox page or PUT /api/guard {dm_blocked:false})
//  - Instagram refuses a comment as blocked/restricted -> LOCKDOWN: everything automated stops until a human resets it
//  - kill switch: paused = true stops every automated send at once
import { get, set, incr, lock } from "./store";
import { log } from "./data";

export type Kind = "dm" | "comment";
export type GuardConfig = {
  paused: boolean;
  warmup_until?: number;            // ms; until then the warm-up caps apply
  dm_per_hour: number; dm_per_day: number;
  comment_per_hour: number; comment_per_day: number;
  warm_dm_per_hour: number; warm_dm_per_day: number;
  warm_comment_per_hour: number; warm_comment_per_day: number;
  gap_min_s: number; gap_max_s: number;   // random wait between two sends of the same kind
  per_recipient_day: number;
  same_text_per_hour: number;
  allow_commercial: boolean;
  quiet_hours?: [number, number];   // UTC hours [from, to) with no automated DMs, e.g. [3, 9]
};
export type GuardState = { cooldown_until?: number; strikes?: number; last_strike_at?: number; lockdown?: boolean; reason?: string; dm_blocked?: boolean; dm_blocked_until?: string; dm_blocked_reason?: string };

export const DEFAULT_GUARD: GuardConfig = {
  paused: false,
  // careful numbers: the account had a DM ban (20 Nov - 20 Dec 2026). Raise later with PUT /api/guard.
  dm_per_hour: 15, dm_per_day: 100,
  comment_per_hour: 30, comment_per_day: 200,
  warm_dm_per_hour: 10, warm_dm_per_day: 40,
  warm_comment_per_hour: 20, warm_comment_per_day: 100,
  gap_min_s: 8, gap_max_s: 20,
  per_recipient_day: 10, // a real back-and-forth chat needs a few replies
  same_text_per_hour: 12,
  allow_commercial: false,
};

// money words: an automated DM with any of these is never sent (git.mate rule: no payment talk in DMs at all)
export const COMMERCIAL = /\b(usdc|usdt|btc|bitcoin|eth|solana|wallet|crypto|paypal|upi|gpay|venmo|cashapp|bank transfer|pay|pays|paying|paid|payment|payments|invoice|discount|buy|buy now|price|prices|pricing|cost|costs|fee|fees|charge|charges|money|dollars?|usd|inr|rupees?|paise|paisa|kharcha|daam|keemat|checkout|refund)\b|[$₹€£]\s?\d|\d\s?(\$|usd|rs|inr)\b|\brs\.?\s?\d/i;
const RATE_CODES = [4, 17, 32, 613, 80002, 80006];
const BLOCK_RE = /\b368\b|temporar(il)?y blocked|restricted|action.?block|spam|prohibited|policy|abusive|2534022|2018278/i;

export async function getGuard(): Promise<GuardConfig> { return { ...DEFAULT_GUARD, ...(await get<Partial<GuardConfig>>("guard_cfg", {})) }; }
export async function saveGuard(c: GuardConfig) { await set("guard_cfg", c); }
export async function guardState(): Promise<GuardState> { return get<GuardState>("guard_state", {}); }
// Instagram doesn't let us send DMs right now (comments still work). `until` is only shown, it never turns DMs back on by itself.
export async function dmBlocked(): Promise<boolean> { return !!(await guardState()).dm_blocked; }
export async function setDmBlocked(on: boolean, until?: string, reason?: string) {
  const s = await guardState();
  s.dm_blocked = on || undefined;
  s.dm_blocked_until = on ? until || s.dm_blocked_until : undefined;
  s.dm_blocked_reason = on ? reason || s.dm_blocked_reason : undefined;
  await saveState(s);
  await log("info", on ? `DMs marked as blocked by Instagram${until ? ` until ${until}` : ""}: links go in comment replies, no DM is sent` : "DM block turned off: DMs can go out again");
}
async function saveState(s: GuardState) { await set("guard_state", s); }

const hourKey = () => new Date().toISOString().slice(0, 13);
const dayKey = () => new Date().toISOString().slice(0, 10);
const hash = (s: string) => [...s.replace(/@\w[\w.]*/g, "@u").toLowerCase()].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// DMs per India day, for the numbers in the phone app (the caps above use the UTC day)
const istDay = (ms = Date.now()) => new Date(ms + 330 * 60e3).toISOString().slice(0, 10);
export const countDm = () => incr(`dmcount:${istDay()}`, 40 * 86400).catch(() => 0); // a missed count must never fail a DM that was sent
export async function dmDays(n: number): Promise<{ day: string; n: number }[]> {
  const out = await Promise.all(Array.from({ length: n }, async (_, i) => { const day = istDay(Date.now() - (n - 1 - i) * 864e5); return { day, n: await get<number>(`dmcount:${day}`, 0) }; }));
  // on the day this counter starts it misses the morning: the UTC-day cap counter (from 5:30 AM India time) can only be lower or equal later on
  const today = out[out.length - 1];
  if (today.day === dayKey()) today.n = Math.max(today.n, await get<number>(`g:dm:d:${dayKey()}`, 0));
  return out;
}

export class GuardStop extends Error {
  constructor(msg: string) { super("GUARD " + msg); }
}

// Throws GuardStop when the send must not happen now (the caller leaves the item unanswered for a later run).
export async function before(kind: Kind, p: { recipient?: string; text?: string }) {
  const c = await getGuard();
  const s = await guardState();
  if (c.paused) throw new GuardStop("paused (kill switch on)");
  if (kind === "dm" && s.dm_blocked) throw new GuardStop(`DMs are blocked by Instagram${s.dm_blocked_until ? ` until ${s.dm_blocked_until}` : ""}`);
  if (s.lockdown) throw new GuardStop(`lockdown: ${s.reason || "Instagram block detected"}; reset it by hand after checking the app`);
  if (s.cooldown_until && Date.now() < s.cooldown_until) throw new GuardStop(`cooling down until ${new Date(s.cooldown_until).toISOString()}`);
  const h = new Date().getUTCHours();
  if (kind === "dm" && c.quiet_hours && (c.quiet_hours[0] <= c.quiet_hours[1] ? h >= c.quiet_hours[0] && h < c.quiet_hours[1] : h >= c.quiet_hours[0] || h < c.quiet_hours[1])) throw new GuardStop("quiet hours");
  if (kind === "dm" && p.text && !c.allow_commercial && COMMERCIAL.test(p.text)) throw new GuardStop("commercial words in an automated DM (payment/crypto/price): send it by hand");

  const warm = !!c.warmup_until && Date.now() < c.warmup_until;
  const perH = kind === "dm" ? (warm ? c.warm_dm_per_hour : c.dm_per_hour) : (warm ? c.warm_comment_per_hour : c.comment_per_hour);
  const perD = kind === "dm" ? (warm ? c.warm_dm_per_day : c.dm_per_day) : (warm ? c.warm_comment_per_day : c.comment_per_day);
  if ((await get<number>(`g:${kind}:h:${hourKey()}`, 0)) >= perH) throw new GuardStop(`${kind} hourly cap ${perH} reached`);
  if ((await get<number>(`g:${kind}:d:${dayKey()}`, 0)) >= perD) throw new GuardStop(`${kind} daily cap ${perD} reached`);
  if (p.recipient && (await get<number>(`g:r:${p.recipient}:${dayKey()}`, 0)) >= c.per_recipient_day) throw new GuardStop(`recipient cap ${c.per_recipient_day}/day`);
  if (p.text && (await get<number>(`g:t:${hash(p.text)}:${hourKey()}`, 0)) >= c.same_text_per_hour) throw new GuardStop("same text sent too often this hour: add more variants");

  // human-like spacing: wait a random gap since the last send of this kind (max 25s inside one run)
  const gap = (c.gap_min_s + Math.random() * Math.max(0, c.gap_max_s - c.gap_min_s)) * 1000;
  const last = await get<number>(`g:${kind}:last`, 0);
  const wait = last + gap - Date.now();
  if (wait > 25e3) throw new GuardStop("spacing: next send later");
  if (wait > 0) await sleep(wait);
  if (!(await lock(`g:${kind}:send`, 5))) throw new GuardStop("another send in progress");
}

export async function ok(kind: Kind, p: { recipient?: string; text?: string }) {
  await set(`g:${kind}:last`, Date.now());
  await incr(`g:${kind}:h:${hourKey()}`, 2 * 3600);
  await incr(`g:${kind}:d:${dayKey()}`, 2 * 86400);
  if (kind === "dm") await countDm();
  if (p.recipient) await incr(`g:r:${p.recipient}:${dayKey()}`, 2 * 86400);
  if (p.text) await incr(`g:t:${hash(p.text)}:${hourKey()}`, 2 * 3600);
  const s = await guardState();
  if (s.strikes && s.last_strike_at && Date.now() - s.last_strike_at > 24 * 3600e3) { s.strikes = 0; await saveState(s); }
}

// An Instagram error on a send: rate limit -> doubling cooldown; block/restriction -> lockdown.
export async function fail(kind: Kind, msg: string) {
  await set(`g:${kind}:last`, Date.now());
  const code = Number(/"code":\s*(\d+)/.exec(msg)?.[1] || 0);
  const sub = Number(/"error_subcode":\s*(\d+)/.exec(msg)?.[1] || 0);
  const s = await guardState();
  if (BLOCK_RE.test(msg) || code === 368 || [2534022, 2018278].includes(sub)) {
    if (kind === "dm") { await setDmBlocked(true, undefined, `code ${code}/${sub}`); return; } // a DM ban doesn't stop comment replies
    s.lockdown = true; s.reason = `${kind} send blocked by Instagram (code ${code}/${sub})`; await saveState(s);
    await log("error", `ANTI-BLOCK: Instagram refused a ${kind} as blocked/restricted. ALL automated sends stopped (lockdown). Follow the ban-recovery plan, then PUT /api/guard {reset:true}.`);
    return;
  }
  if (RATE_CODES.includes(code) || /rate|limit|too many/i.test(msg)) {
    s.strikes = (s.strikes || 0) + 1; s.last_strike_at = Date.now();
    const mins = Math.min(24 * 60, 30 * 2 ** (s.strikes - 1));
    s.cooldown_until = Date.now() + mins * 60e3; s.reason = `rate limit (code ${code})`;
    await saveState(s);
    await log("warn", `ANTI-BLOCK: rate limit on ${kind} (strike ${s.strikes}), pausing automated sends for ${mins} min`);
    if (s.strikes >= 4) { s.lockdown = true; s.reason = "4 rate-limit strikes in 24h"; await saveState(s); await log("error", "ANTI-BLOCK: 4 rate-limit strikes in 24h, lockdown until a human resets it"); }
  }
}

// clears lockdown + cooldown; a DM block stays until it is turned off on purpose
export async function resetGuard() { const { dm_blocked, dm_blocked_until, dm_blocked_reason } = await guardState(); await saveState({ dm_blocked, dm_blocked_until, dm_blocked_reason }); await log("info", "Anti-block guard reset by hand"); }

export async function guardStatus() {
  const c = await getGuard(), s = await guardState();
  return {
    config: c, state: s,
    warmup: !!c.warmup_until && Date.now() < c.warmup_until,
    used: {
      dm_hour: await get<number>(`g:dm:h:${hourKey()}`, 0), dm_day: await get<number>(`g:dm:d:${dayKey()}`, 0),
      comment_hour: await get<number>(`g:comment:h:${hourKey()}`, 0), comment_day: await get<number>(`g:comment:d:${dayKey()}`, 0),
    },
  };
}
