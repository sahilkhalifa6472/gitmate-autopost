import { redis } from "@/lib/db";
import type { Order, Settings } from "@/lib/types";

// PayPal email: the site's own setting first, else the one already saved on the dashboard
// (Orders > Offer settings, "gm:order_cfg"). READ-ONLY: the site never writes any "gm:" key.
export async function paypalEmail(s: Settings): Promise<string> {
  if (s.paypalEmail) return s.paypalEmail;
  if (!redis) return "";
  try { const c = await redis.get<{ paypal?: string }>("gm:order_cfg"); return /@/.test(c?.paypal || "") ? c!.paypal!.trim() : ""; } catch { return ""; }
}

// Pay button URL for one order, with the exact amount and the order code filled in.
export async function payUrl(o: Order, s: Settings, base: string): Promise<string> {
  const link = (s.payLink || "").trim();
  if (link) return /paypal\.me\//i.test(link) ? `${link.replace(/\/+$/, "")}/${o.amount}USD` : link;
  const email = await paypalEmail(s);
  if (!email) return "";
  const q = new URLSearchParams({
    cmd: "_xclick", business: email, amount: String(o.amount), currency_code: "USD",
    item_name: `git.mate feature ${o.id} (${o.repos.length} repo${o.repos.length > 1 ? "s" : ""})`,
    item_number: o.id, invoice: o.id, custom: o.id, no_shipping: "1", charset: "utf-8",
    return: `${base}/thanks/${o.id}?paid=1`, cancel_return: `${base}/thanks/${o.id}`,
  });
  return `https://www.paypal.com/cgi-bin/webscr?${q}`;
}
