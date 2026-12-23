import QRCode from "qrcode";
import type { Order, Settings } from "./types";

// Payment for buyers in India (PayPal cannot take India-to-India payments). Settings > "India payment" holds
// either a UPI ID (name@bank: we show a QR + "open UPI app" button with the exact amount) or an https payment link.
export const UPI_ID = /^[\w.-]{2,60}@[a-z][a-z0-9]{1,30}$/i;
export async function indiaPay(o: Order, s: Settings): Promise<{ link: string; inr: number; qr?: string; upi?: string } | null> {
  const to = (s.indiaPay || "").trim(), inr = Math.round(o.amount * (s.inrRate || 0));
  if (!to || !inr) return null;
  if (/^https:\/\//.test(to)) return { link: to, inr };
  if (!UPI_ID.test(to)) return null;
  const link = `upi://pay?pa=${encodeURIComponent(to).replace("%40", "@")}&pn=${encodeURIComponent("git.mate")}&am=${inr}.00&cu=INR&tn=${encodeURIComponent(o.id)}`;
  return { link, inr, upi: to, qr: await QRCode.toString(link, { type: "svg", margin: 2, errorCorrectionLevel: "M" }) };
}
