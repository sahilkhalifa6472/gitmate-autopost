// Posted git.mate reels -> site listings. Reads the dashboard queue (read-only) and builds a live
// listing for each repo that has a posted reel: GitHub numbers + README screenshots, the reel link,
// its real view count, and the reel's hook. The developer is the GitHub owner (shown as "by @owner").
import { allRepos, dashQueue, getReelSkip, saveReelSkip, saveRepo } from "./db";
import { draftFromLink } from "./build";
import { parseRepo } from "./github";
import { CATEGORIES, type Repo } from "./types";
import { k } from "./format";

export type ReelCand = { repo: string; url: string; name: string; hook: string; problem: string; caption: string; reelUrl: string; views?: number; postedAt: string };

const clean = (s: string) => s.replace(/\s*\([^)]*\)\s*/g, " ").replace(/[\u{1F000}-\u{1FFFF}⌀-⏿☀-➿️‍]/gu, "").replace(/\s+/g, " ").trim();
const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).replace(/[\s,;:.-]+\S*$/, "") + "…" : s);

export async function reelCandidates(): Promise<ReelCand[]> {
  const q = await dashQueue();
  const out = new Map<string, ReelCand>();
  for (const it of q) {
    if (it?.status !== "posted" || !it.permalink) continue;
    const views = typeof it.latest?.views === "number" ? it.latest.views : undefined;
    const firstLine = clean(String(it.caption || "").split("\n")[0] || "");
    const add = (url: string, title: string, single: boolean) => {
      const repo = parseRepo(url); if (!repo) return;
      const key = repo.toLowerCase(); if (out.has(key)) return;
      const t = clean(title); const [a, ...b] = t.split(":");
      out.set(key, {
        repo, url: "https://github.com/" + repo,
        name: single && b.length ? a.trim() : (t.split(/[:—-]/)[0] || "").trim(),
        hook: cut(single && b.length ? b.join(":").trim() : t, 60),
        problem: single ? cut(firstLine, 140) : "",
        caption: single ? String(it.caption || "") : t,
        reelUrl: it.permalink, views: single ? views : undefined, postedAt: it.posted_at || it.added_at || "",
      });
    };
    if (it.link) add(it.link, it.title || "", true);
    for (const l of it.links || []) if (l?.url) add(l.url, l.title || "", false);
  }
  return [...out.values()].sort((a, b) => a.postedAt.localeCompare(b.postedAt));
}

const PLAT: [RegExp, string][] = [[/\bwindows\b/i, "Windows"], [/\b(mac|macos)\b/i, "Mac"], [/\blinux\b/i, "Linux"], [/\bandroid tv|google tv\b/i, "Android TV"], [/\bandroid\b/i, "Android"], [/\b(ios|iphone)\b/i, "iOS"], [/\b(browser|web app|self-hosted)\b/i, "Web"], [/\b(cli|terminal|npx|pip install|brew install)\b/i, "CLI"]];
const CAT: [RegExp, string][] = [[/\b(ai|agent|llm|claude|codex|gpt|model)s?\b/i, "AI tools"], [/\b(security|cve|exploit|vulnerab|audit|sandbox)\b/i, "Security"], [/\b(download)/i, "Downloads"], [/\b(screenshot)/i, "Screenshots"], [/\b(tv|video|music|stream|podcast)\b/i, "TV & media"], [/\b(file|zip|archive|explorer)\b/i, "Files"], [/\b(share|airdrop|transfer)\b/i, "Sharing"], [/\b(sync|backup)\b/i, "Sync"], [/\b(remote|kvm|teamviewer)\b/i, "Remote access"], [/\b(audio|sound|mic)\b/i, "Audio"], [/\b(clean|debloat|junk)\b/i, "Cleanup"], [/\b(design|figma|icon|ui)\b/i, "Design"], [/\b(code|developer|github|api|git)\b/i, "Dev tools"]];
const guessCat = (s: string) => CAT.find(([re]) => re.test(s))?.[1] || "Productivity";

export function applyReel(r: Repo, c: ReelCand): Repo {
  const txt = c.caption + " " + (r.about || "");
  return {
    ...r,
    name: r.name && r.hook ? r.name : c.name || r.name,
    hook: r.hook || c.hook,
    problem: r.problem || c.problem,
    category: r.category && r.category !== "Other" ? r.category : CATEGORIES.includes(guessCat(txt)) ? guessCat(txt) : "Other",
    platforms: r.platforms?.length ? r.platforms : PLAT.filter(([re]) => re.test(txt)).map(([, p]) => p),
    reelUrl: c.reelUrl,
    reelViews: c.views ? k(c.views) : r.reelViews,
  };
}

// repo -> reel mp4 from the dashboard queue (made reels, posted or still waiting for their Instagram date)
export async function reelVideos(): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (const it of await dashQueue()) {
    if (!it?.link || !it.video_url || it.blob_deleted || it.kind === "carousel" || !["queued", "posted"].includes(it.status)) continue;
    const repo = parseRepo(String(it.link)); if (repo) out.set(repo.toLowerCase(), String(it.video_url));
  }
  return out;
}

// Adds up to `max` missing listings (each one costs ~8 GitHub calls) and refreshes reel links/views on the rest.
export async function importReels(max = 4) {
  const [cands, repos, skip, vids] = await Promise.all([reelCandidates(), allRepos(), getReelSkip(), reelVideos()]);
  const have = new Map(repos.map((r) => [r.repo.toLowerCase(), r]));
  let updated = 0, added = 0, videos = 0;
  // reel video on the page as soon as the reel is made (paid orders: before its Instagram date)
  for (const r of repos) {
    const v = vids.get(r.repo.toLowerCase());
    if (v && v !== r.reelVideo) { r.reelVideo = v; await saveRepo(r); updated++; videos++; }
    else if (!v && r.reelVideo && r.reelUrl) { r.reelVideo = undefined; await saveRepo(r); updated++; videos++; } // blob gone after posting: the Instagram link stays
  } const errors: string[] = []; const addedNames: string[] = [];
  for (const c of cands) {
    const r = have.get(c.repo.toLowerCase());
    if (r) { const n = applyReel(r, c); if (n.reelUrl !== r.reelUrl || n.reelViews !== r.reelViews) { await saveRepo(n); updated++; } }
  }
  const missing = cands.filter((c) => !have.has(c.repo.toLowerCase()) && !skip.includes(c.repo.toLowerCase())).reverse(); // newest reels first
  for (const c of missing.slice(0, max)) {
    try {
      const d = await draftFromLink(c.url);
      const r = applyReel({ ...d, status: "live", addedAt: c.postedAt || d.addedAt }, c);
      await saveRepo(r); added++; addedNames.push(r.name);
    } catch (e: any) {
      errors.push(`${c.repo}: ${e.message}`);
      if (/GitHub 404|not a GitHub/i.test(e.message)) { skip.push(c.repo.toLowerCase()); await saveReelSkip(skip); }
      if (/rate limit|403/i.test(e.message)) break; // GitHub limit: stop, try again later
    }
  }
  return { added, addedNames, updated, videos, pending: missing.length - added - errors.filter((x) => /404/.test(x)).length, total: cands.length, errors };
}

export async function pendingReels() {
  const [cands, repos, skip] = await Promise.all([reelCandidates(), allRepos(), getReelSkip()]);
  const have = new Set(repos.map((r) => r.repo.toLowerCase()));
  return cands.filter((c) => !have.has(c.repo.toLowerCase()) && !skip.includes(c.repo.toLowerCase())).length;
}

// Background drip: at most once an hour (any page render triggers it), add up to 7 reel listings.
// GitHub allows 60 calls/hour without a token and each listing needs ~8.
// Each server instance asks the database for the lock at most every 10 minutes (not on every render).
// Pages are refreshed only for a new listing or a reel video that appeared/went; view counts wait for the daily cron.
let dripAskedAt = 0;
export async function dripReels() {
  if (process.env.NEXT_PHASE === "phase-production-build" || !process.env.VERCEL) return;
  if (Date.now() - dripAskedAt < 10 * 60e3) return;
  dripAskedAt = Date.now();
  try {
    const { tryLock } = await import("./db");
    if (!(await tryLock("reels-drip", 3600))) return;
    const r = await importReels(process.env.GITHUB_TOKEN ? 6 : 7);
    if (r.added || r.videos) { const { revalidateAll } = await import("./build"); revalidateAll(); }
  } catch {}
}
