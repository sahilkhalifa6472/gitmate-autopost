import { allowed, deny } from "@/lib/guard";
import { dmDays, getGuard } from "@/lib/dmguard";
import { getLeads, getNeeds } from "@/lib/salesai";
import { getOrders } from "@/lib/orders";
import { siteHash } from "@/lib/store";

export const dynamic = "force-dynamic";

// the owner's own accounts: they write to the page to test, never count them
const OWN = ["ai.herald", "3dillustrationmuseum", "insidedasystem"];
const PAID = ["paid", "approved", "live"];

// Phone app, Messages: DMs sent today (India day), open chats, who is interested, who paid, who waits for the owner.
export async function GET(req: Request) {
  if (!(await allowed(req))) return deny();
  const [leads, needs, days, guard, orders, site] = await Promise.all([getLeads(), getNeeds(), dmDays(7), getGuard(), getOrders(), siteHash<{ id: string; status: string }>("orders")]);
  const own = (u?: string) => !!u && OWN.includes(u.toLowerCase());
  const all = Object.values(leads).filter((l) => !own(l.user));
  const since = new Date(Date.now() - 864e5).toISOString();
  const active = all.filter((l) => (l.last_in || "") >= since);
  const row = (l: (typeof all)[number]) => ({ igsid: l.igsid, user: l.user, at: l.last_in || l.first_at, interest: l.interest, note: l.note, link: l.link });
  // website orders + DM orders the owner confirmed (site orders are copied into orders as "site:...": counted once)
  const paid = Object.values(site).filter((o) => PAID.includes(o.status)).length
    + orders.filter((o) => !o.id.startsWith("site:") && ["confirmed", "made", "live"].includes(o.status)).length;
  const need = Object.values(needs).map((n) => ({ igsid: n.igsid, user: n.user || leads[n.igsid]?.user, said: n.said, why: n.why, at: n.at })).filter((n) => !own(n.user))
    .sort((a, b) => b.at.localeCompare(a.at));
  return Response.json({
    sent_today: days[days.length - 1].n, limit: guard.dm_per_day, days,
    active: active.length, yes: all.filter((l) => l.interest === "yes").length, maybe: all.filter((l) => l.interest === "maybe").length,
    total: all.length, paid, needs: need,
    chats: active.sort((a, b) => (b.last_in || "").localeCompare(a.last_in || "")).slice(0, 100).map(row),
    interested: all.filter((l) => l.interest === "yes").sort((a, b) => (b.last_in || "").localeCompare(a.last_in || "")).slice(0, 100).map(row),
  });
}
