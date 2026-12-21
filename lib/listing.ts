// Owner rule 2026-12-21: never share a GitHub link in DMs/comments; share the repo's git.mate listing page
// (www.gitmate.site/r/<slug>) instead. Falls back to the original link only when the site has no live listing yet.
import { siteHash } from "./store";

const SITE = (process.env.SITE_URL || "https://www.gitmate.site").replace(/\/$/, "");
type SiteRepo = { slug: string; repo: string; status: string };
let cache: { at: number; map: Map<string, string> } | null = null;

const key = (u: string) => {
  const m = /github\.com\/([\w.-]+)\/([\w.-]+)/i.exec(u || "");
  return m ? `${m[1]}/${m[2].replace(/\.git$/i, "")}`.toLowerCase() : "";
};

async function listings() {
  if (cache && Date.now() - cache.at < 5 * 60e3) return cache.map;
  const map = new Map<string, string>();
  try {
    for (const r of Object.values(await siteHash<SiteRepo>("repos"))) {
      if (r?.status === "live" && r.slug && r.repo) map.set(r.repo.toLowerCase().replace(/\.git$/, ""), `${SITE}/r/${r.slug}`);
    }
  } catch {}
  cache = { at: Date.now(), map };
  return map;
}

// GitHub repo url -> its git.mate listing url (or the same url when there is none)
export async function toListing(url: string) {
  const k = key(url);
  if (!k) return url;
  return (await listings()).get(k) || url;
}
export const isListing = (u: string) => u.startsWith(SITE) || /gitmate\.site/i.test(u);
export const buttonFor = (u: string) => (isListing(u) ? "Open on git.mate" : /github\.com/.test(u) ? "Open on GitHub" : "Open link");
