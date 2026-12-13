import { allOrders, allRepos, getCollections, getSettings, getTemplates, storeKind, waitlist } from "@/lib/db";
export const dynamic = "force-dynamic";
export async function GET() {
  const [repos, orders, wl, settings, collections, templates] = await Promise.all([allRepos(), allOrders(), waitlist(), getSettings(), getCollections(), getTemplates()]);
  return Response.json({ repos, orders, waitlist: wl, settings, collections, templates, storeKind, githubToken: !!process.env.GITHUB_TOKEN });
}
