import type { MetadataRoute } from "next";
import { blog, collections } from "@/lib/site";
import { SITE } from "@/lib/url";

export const revalidate = 3600;

// Public pages only (admin, api, thanks pages are left out on purpose).
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { repos, posts } = await blog();
  const cols = await collections(repos).catch(() => []);
  const now = new Date();
  const pages = ["", "/explore", "/collections", "/search", "/feature", "/submit", "/blog", "/privacy", "/terms"].map((p) => ({
    url: `${SITE}${p}`, lastModified: now, changeFrequency: "daily" as const, priority: p === "" ? 1 : 0.7,
  }));
  const repoPages = repos.map((r) => ({
    url: `${SITE}/r/${r.slug}`, lastModified: r.addedAt ? new Date(r.addedAt) : now, changeFrequency: "weekly" as const, priority: 0.8,
  }));
  const colPages = cols.map((c) => ({ url: `${SITE}/c/${c.id}`, lastModified: now, changeFrequency: "weekly" as const, priority: 0.6 }));
  const blogPages = posts.map((p) => ({ url: `${SITE}/blog/${p.slug}`, lastModified: new Date(p.updatedAt || p.publishedAt), changeFrequency: (p.kind === "list" ? "weekly" : "monthly") as "weekly" | "monthly", priority: p.kind === "weekly" || p.kind === "list" ? 0.8 : 0.7 }));
  return [...pages, ...repoPages, ...colPages, ...blogPages];
}
