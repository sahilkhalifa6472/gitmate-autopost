// Anti-block guard: GET = status (caps used, cooldown, lockdown), PUT = change caps / pause / reset.
// Auth: dashboard login or header x-upload-token: QUEUE_KEY.
import { allowed, deny } from "@/lib/guard";
import { getGuard, saveGuard, guardStatus, resetGuard, setDmBlocked, DEFAULT_GUARD, GuardConfig } from "@/lib/dmguard";
import { log } from "@/lib/data";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!(await allowed(req))) return deny();
  return Response.json(await guardStatus());
}

export async function PUT(req: Request) {
  if (!(await allowed(req))) return deny();
  const b = await req.json().catch(() => ({}));
  if (b.reset === true) await resetGuard();
  // Instagram's own DM ban: {"dm_blocked": true, "dm_blocked_until": "2027-01-27"} / {"dm_blocked": false}
  if (typeof b.dm_blocked === "boolean") await setDmBlocked(b.dm_blocked, /^\d{4}-\d\d-\d\d$/.test(b.dm_blocked_until) ? b.dm_blocked_until : undefined);
  const c = await getGuard();
  for (const k of Object.keys(DEFAULT_GUARD) as (keyof GuardConfig)[]) {
    const v = b[k], d = DEFAULT_GUARD[k];
    if (typeof d === "number" && typeof v === "number" && v >= 0 && v <= 1000) (c as any)[k] = v;
    if (typeof d === "boolean" && typeof v === "boolean") (c as any)[k] = v;
  }
  // start a warm-up period (new or just-unblocked account): {"warmup_days": 14}
  if (typeof b.warmup_days === "number" && b.warmup_days >= 0 && b.warmup_days <= 60) c.warmup_until = Date.now() + b.warmup_days * 864e5;
  if (Array.isArray(b.quiet_hours) && b.quiet_hours.length === 2) c.quiet_hours = [Number(b.quiet_hours[0]) % 24, Number(b.quiet_hours[1]) % 24];
  if (b.quiet_hours === null) c.quiet_hours = undefined;
  await saveGuard(c);
  await log("info", `Anti-block guard settings changed${c.paused ? " (PAUSED)" : ""}`);
  return Response.json(await guardStatus());
}
