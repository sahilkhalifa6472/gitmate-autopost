import { getSettings } from "@/lib/db";

// ads.txt for Google AdSense. Filled from Admin -> Settings -> AdSense publisher ID.
export const revalidate = 3600;
export async function GET() {
  const id = (await getSettings().catch(() => null))?.adsense?.replace(/^ca-/, "");
  if (!id) return new Response("# No ad sellers yet.\n", { headers: { "content-type": "text/plain; charset=utf-8" } });
  return new Response(`google.com, ${id}, DIRECT, f08c47fec0942fa0\n`, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
