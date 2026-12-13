import { getCollections, getSettings, liveRepos, waitlistCount } from "./db";
import type { Repo } from "./types";

export async function base() {
  const [repos, settings] = await Promise.all([liveRepos(), getSettings()]);
  return { repos, settings, totalStars: repos.reduce((a, r) => a + (r.gh?.stars || 0), 0) };
}
export async function collections(repos: Repo[]) {
  const cols = await getCollections();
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
