import type { Settings } from "./types";

// The launch price is real: it stops at the end date, or once the first `offerSpots` paid orders are in.
// After that everyone sees and pays the regular price, with no free second repo.
export const isSold = (status: string) => status === "paid" || status === "approved" || status === "live";
export function applyOffer(s: Settings, sold: number, now = Date.now()): Settings {
  const left = s.offerSpots > 0 ? Math.max(0, s.offerSpots - sold) : undefined;
  const on = now < Date.parse(s.offerEndsAt) && left !== 0;
  return on ? { ...s, spotsLeft: left } : { ...s, price: Math.max(s.price, s.regular), bogo: false, spotsLeft: undefined };
}
