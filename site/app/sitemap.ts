import type { MetadataRoute } from "next";
import { blog, collections } from "@/lib/site";
import { abs } from "@/lib/seo";
import { SITE } from "@/lib/url";

export const revalidate = 86400; // a day: every data change (admin save, daily cron, new reel listing, blog API) refreshes it at once

const isPic = (u?: string) => !!u && !/\.(gif|mp4|webm|mov)(\?|#|$)/i.test(u);
const xml = (u: string) => u.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
const t = (s?: string) => (s && !isNaN(Date.parse(s)) ? new Date(s) : undefined);

// Public pages only (admin, api, thanks pages are left out on purpose).
// /explore is left out while the site is live: it shows the same feed as home and its canonical points to "/".
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { repos, posts, settings } = await blog();
  const cols = await collections(repos).catch(() => []);
  const newest = repos.map((r) => t(r.addedAt)).filter(Boolean).sort((a, b) => +b! - +a!)[0] || new Date();
  const newestPost = posts.map((p) => t(p.updatedAt || p.publishedAt)).filter(Boolean).sort((a, b) => +b! - +a!)[0] || newest;
  const main: [string, number, "daily" | "weekly" | "monthly"][] = [
    ["", 1, "daily"], ...(settings.mode === "live" ? [] : [["/explore", 0.7, "daily"] as [string, number, "daily"]]),
    ["/blog", 0.8, "daily"], ["/collections", 0.7, "weekly"], ["/search", 0.6, "daily"], ["/feature", 0.6, "monthly"], ["/submit", 0.5, "monthly"], ["/about", 0.4, "monthly"], ["/contact", 0.3, "monthly"], ["/privacy", 0.2, "monthly"], ["/terms", 0.2, "monthly"], ["/disclaimer", 0.2, "monthly"],
  ];
  const pages = main.map(([p, priority, changeFrequency]) => ({ url: `${SITE}${p}`, lastModified: p === "/blog" ? newestPost : p === "" || p === "/explore" ? newest : undefined, changeFrequency, priority }));
  const repoPages = repos.map((r) => ({
    url: `${SITE}/r/${r.slug}`,
    lastModified: t(r.ghAt) || t(r.addedAt) || newest,
    changeFrequency: "weekly" as const,
    priority: r.featured ? 0.9 : 0.8,
    // Next writes image URLs into the XML as they are: a raw "&" broke the whole sitemap for Google, so escape it here
    images: [...new Set([r.art?.og || "", r.cover, ...r.images].filter(isPic))].slice(0, 5).map(abs).map(xml),
  }));
  const colPages = cols.map((c) => ({ url: `${SITE}/c/${c.id}`, lastModified: newest, changeFrequency: "weekly" as const, priority: 0.6 }));
  const blogPages = posts.filter((p) => !(p.auto && p.kind === "repo")).map((p) => ({ url: `${SITE}/blog/${p.slug}`, lastModified: new Date(p.updatedAt || p.publishedAt), changeFrequency: (p.kind === "list" ? "weekly" : "monthly") as "weekly" | "monthly", priority: p.kind === "weekly" || p.kind === "list" ? 0.8 : 0.7 }));
  return [...pages, ...repoPages, ...colPages, ...blogPages];
}
