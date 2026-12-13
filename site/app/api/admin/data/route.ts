import { allOrders, allRepos, getCollections, getSettings, getTemplates, storeKind, waitlist } from "@/lib/db";
import { pendingReels } from "@/lib/reels";
import { paypalEmail } from "@/lib/pay";
export const dynamic = "force-dynamic";
export async function GET() {
  const [repos, orders, wl, settings, collections, templates] = await Promise.all([allRepos(), allOrders(), waitlist(), getSettings(), getCollections(), getTemplates()]);
  const reelsPending = await pendingReels().catch(() => 0);
  const paypal = await paypalEmail({ ...settings, paypalEmail: "" }).catch(() => "");
  return Response.json({ paypal, repos, orders, waitlist: wl, settings, collections, templates, reelsPending, storeKind, githubToken: !!process.env.GITHUB_TOKEN });
}
