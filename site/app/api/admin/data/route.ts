import { allOrders, allRepos, getCollections, getSettings, storeKind, waitlist } from "@/lib/db";
export const dynamic = "force-dynamic";
export async function GET() {
  const [repos, orders, wl, settings, collections] = await Promise.all([allRepos(), allOrders(), waitlist(), getSettings(), getCollections()]);
  return Response.json({ repos, orders, waitlist: wl, settings, collections, storeKind, githubToken: !!process.env.GITHUB_TOKEN });
}
