import fs from "fs";
import path from "path";
import { getRepo, pubCollections, pubRepos, pubSettings, waitlistCount } from "./db";
import type { Collection, Repo } from "./types";
import { isBadge, isGif } from "./format";
import { staticCover } from "./covers";

// Until the owner presses "Import starter repos", show the starter set so the site is never empty.
let seedCache: { repos: Repo[]; collections: Collection[] } | null = null;
export function seed() {
  if (!seedCache) { try { seedCache = JSON.parse(fs.readFileSync(path.join(process.cwd(), "public", "seed", "seed.json"), "utf8")); } catch { seedCache = { repos: [], collections: [] }; } }
  return seedCache!;
}
// a repo with no picture gets its ready-made cover (public/covers, colorful git.mate style), or the auto cover
// (/cv/<slug>) when none was made yet; first screenshot becomes the cover
export const withCover = (r0: Repo): Repo => {
  const r = { ...r0, images: (r0.images || []).filter((u) => !isBadge(u)), cover: isBadge(r0.cover) ? "" : r0.cover };
  return r.cover && !isGif(r.cover) && !r.cover.startsWith("/cv/") ? r : { ...r, cover: r.images.find((u) => !isGif(u)) || staticCover(r.slug) || `/cv/${r.slug}` };
};
export async function base() {
  const [dbRepos, settings] = await Promise.all([pubRepos(), pubSettings()]);
  const repos = dbRepos.length ? dbRepos : seed().repos.filter((r) => r.status === "live");
  return { repos: repos.map(withCover), settings, totalStars: repos.reduce((a, r) => a + (r.gh?.stars || 0), 0) };
}
export async function collections(repos: Repo[]) {
  let cols = await pubCollections();
  if (!cols.length) cols = seed().collections;
  const by = new Map(repos.map((r) => [r.slug, r]));
  return cols.map((c) => ({ ...c, items: c.slugs.map((s) => by.get(s)).filter(Boolean) as Repo[] })).filter((c) => c.items.length);
}
export { waitlistCount };
export const views = (v?: string) => { const m = /^([\d.]+)\s*(k|m)?$/i.exec((v || "").trim()); return m ? +m[1] * (m[2]?.toLowerCase() === "m" ? 1e6 : m[2] ? 1e3 : 1) : 0; };
// best reels for social proof (falls back to the Atlas reel, 111k)
export function topReels(repos: Repo[], n = 3) {
  const t = repos.filter((r) => views(r.reelViews) > 0).sort((a, b) => views(b.reelViews) - views(a.reelViews)).slice(0, n);
  return t.length ? t.map((r) => ({ v: r.reelViews!, name: r.name, dm: r.fromDm })) : [{ v: "111k", name: "Atlas", dm: false }];
}
// people who already DM'd us a repo (dashboard count on 13 Dec 2026), shown on the teaser until real submits pass it
export const DM_BUILDERS = 96;

// repo page lookup: the database first, the starter set while the database is still empty
export async function findRepo(slug: string): Promise<Repo | null> {
  // database errors are NOT swallowed: the page then keeps its last good version instead of turning into a 404
  const live = await pubRepos();
  const r = live.find((x) => x.slug === slug) || (await getRepo(slug)); // not live (draft/hidden) or brand new
  if (r) return withCover(r);
  if (live.length) return null;
  const s = seed().repos.find((x) => x.slug === slug && x.status === "live");
  return s ? withCover(s) : null;
}

// listing-page templates: built-in presets + the owner's custom ones
import { PRESETS, type Template } from "./tpl";
import { pubTemplates } from "./db";
export async function allTemplates(): Promise<Template[]> {
  const custom = await pubTemplates();
  return [...PRESETS, ...custom.filter((c) => !PRESETS.some((p) => p.id === c.id))];
}

// blog: automatic posts (repo guides, weekly tops, roundups) + hand-written ones from Redis
import { allPostsFrom, pubPosts } from "./blog";
export async function blog() {
  const b = await base();
  const stored = await pubPosts();
  return { ...b, posts: allPostsFrom(b.repos, stored) };
}
