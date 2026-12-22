import { blog } from "@/lib/site";
import { SITE } from "@/lib/url";
export const revalidate = 86400; // a day: every data change (admin save, daily cron, new reel listing, blog API) refreshes it at once
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export async function GET() {
  const { posts } = await blog();
  const items = posts.slice(0, 50).map((p) => `<item><title>${esc(p.title)}</title><link>${SITE}/blog/${p.slug}</link><guid>${SITE}/blog/${p.slug}</guid><pubDate>${new Date(p.publishedAt).toUTCString()}</pubDate><description>${esc(p.description)}</description></item>`).join("");
  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>git.mate blog</title><link>${SITE}/blog</link><description>Weekly top GitHub repos and plain-English guides to free open-source apps.</description><language>en</language>${items}</channel></rss>`;
  return new Response(xml, { headers: { "content-type": "application/rss+xml; charset=utf-8" } });
}
