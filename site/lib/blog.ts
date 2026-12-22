// git.mate blog. Three kinds of posts:
//  - "repo":   one article per listed repo (/blog/what-is-<slug>). Built from the listing data automatically,
//              so every new reel gets an article the moment its listing exists. A hand-written post with the
//              same slug (saved through /api/blog by the daily blog task) replaces the automatic one.
//  - "weekly": "Top GitHub repos of the week" for every finished week (Mon-Sun, IST) that added repos.
//  - "list":   evergreen roundups per platform and category ("Best free open-source apps for Windows").
//  - "guide":  anything else written by hand (stored only).
// Stored posts live in Redis hash gmsite:posts (same Upstash as the site, never a gm: key).
import { unstable_cache } from "next/cache";
import { redis, SITE_TAG } from "./db";
import type { Repo } from "./types";
import { EASE, k, n0, owner } from "./format";
import { STEPS } from "./steps";
import type { Kind } from "./blogk";

export type Faq = { q: string; a: string };
export type Post = {
  slug: string;
  kind: Kind;
  title: string;            // <h1> and <title>
  description: string;      // meta description, 140-160 chars
  body: string;             // markdown (## h2, ### h3, lists, > quote, ``` code, **b**, *i*, `c`, [a](u), ![i](u), ::repo slug, ::cta)
  repos: string[];          // repo slugs the post is about (first = main)
  cover?: string;
  tags: string[];
  faq: Faq[];
  publishedAt: string;
  updatedAt: string;
  author?: string;
  auto?: boolean;           // built from data, not written by hand
  status?: "live" | "draft";
};

const P = "gmsite:posts";
export async function storedPosts(): Promise<Post[]> {
  if (!redis) return [];
  const h = ((await redis.hgetall<Record<string, Post>>(P)) || {}) as Record<string, Post>;
  return Object.values(h);
}
// for the public pages: shared for an hour, cleared by revalidateAll()
export const pubPosts = redis ? unstable_cache(() => storedPosts(), ["posts"], { revalidate: 3600, tags: [SITE_TAG] }) : storedPosts;
export const savePost = async (p: Post) => { if (!redis) throw new Error("NO_DB"); await redis.hset(P, { [p.slug]: p }); };
export const deletePost = async (slug: string) => { if (!redis) throw new Error("NO_DB"); await redis.hdel(P, slug); };

// ---------- helpers ----------
const IST = 5.5 * 36e5;
export const repoPostSlug = (r: Repo) => `what-is-${r.slug}`;
const plat = (r: Repo) => r.platforms || [];
const list = (a: string[]) => (a.length <= 1 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]);
const lang = (r: Repo) => r.gh?.languages?.[0]?.[0] || "";
const yr = (t?: string) => (t ? new Date(t).getUTCFullYear() : new Date().getUTCFullYear());
const clean = (s = "") => s.replace(/\s+/g, " ").trim();
const sentence = (s = "") => { const t = clean(s); return t && !/[.!?…]$/.test(t) ? t + "." : t; };
const lower1 = (s = "") => (s ? s[0].toLowerCase() + s.slice(1) : s);
const trim = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).replace(/[\s,;:.-]+\S*$/, "") + "…" : s);
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
export const readMin = (p: Post) => Math.max(2, Math.round(words(p.body + " " + p.faq.map((f) => f.q + f.a).join(" ")) / 220));
const ver = (r: Repo) => (r.gh?.version || "").replace(/^.*?(v?\d[\w.]*).*$/, "$1");
const active = (r: Repo) => {
  const d = r.gh?.pushedAt ? (Date.now() - Date.parse(r.gh.pushedAt)) / 864e5 : 999;
  return d < 14 ? "very active (code pushed in the last two weeks)" : d < 60 ? "actively maintained" : d < 365 ? "maintained, with updates this year" : "quiet lately, so check the issues before you rely on it";
};
const safeLicense = (l?: string) => (l && l !== "NOASSERTION" && l !== "Other" ? l : "");

// ---------- repo article ----------
export function repoPost(r: Repo): Post {
  const g = r.gh;
  const P2 = plat(r);
  const pl = P2.length ? list(P2) : "your computer";
  const lic = safeLicense(g?.license);
  const hook = clean(r.hook || "");
  const about = sentence(r.about || g?.description || `${r.name} is an open-source ${r.category.toLowerCase()} project on GitHub`);
  // "What is X? ..." so the guide targets "what is X" searches and never shares a title with the /r/X listing page
  const nameRe = new RegExp("^" + r.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*[:\\-–—]?\\s*", "i");
  const hk = hook.replace(nameRe, "").trim();
  const what = hk && hk.toLowerCase() !== r.name.toLowerCase() ? hk : lower1(about.replace(nameRe, "").replace(/^(is|an?|the)\s+/i, "").replace(/\.$/, ""));
  const title = trim(`What is ${r.name}? ${what ? what.charAt(0).toUpperCase() + what.slice(1) : "Features, install and FAQ"}`, 62) + (P2.length && P2.length <= 2 ? ` (${P2.join(" & ")})` : "");
  const free = `Free and open source${P2.length ? " for " + pl : ""}`;
  const description = trim(`${about.startsWith(r.name) ? about : `${r.name}: ${about}`} ${free}, ★ ${k(g?.stars)} on GitHub. Features, install steps and FAQ.`, 158);
  const B: string[] = [];
  B.push(r.problem ? `${sentence(r.problem.replace(/^["“]([^"”]+)["”]/, "$1"))} That is the exact problem **${r.name}** fixes. ${about}` : `${about} It is one of the repos we featured on the @git.mate reels, and here is everything you need to know before you install it.`);
  B.push(`::repo ${r.slug}`);
  B.push(`## What is ${r.name}?`);
  B.push(`${r.name} is a free and open-source project by [@${owner(r.repo)}](https://github.com/${owner(r.repo)}) on GitHub${lang(r) ? `, written mostly in ${lang(r)}` : ""}. ${g?.createdAt ? `It started in ${yr(g.createdAt)} and today ` : "Today it "}has **${n0(g?.stars)} stars**, ${n0(g?.forks)} forks and ${g?.contributors ? n0(g.contributors) + " contributors" : "a growing community"}. ${lic ? `It is released under the **${lic}** license, so you can use it for free.` : "The code is public, so anyone can read exactly what it does."}`);
  if (g?.topics?.length) B.push(`Topics on GitHub: ${g.topics.slice(0, 8).map((t) => "`" + t + "`").join(" ")}`);
  if (r.features.length) {
    B.push(`## What ${r.name} can do`);
    B.push(r.features.slice(0, 8).map((f) => `- ${sentence(f.replace(/^[-*•\s]+/, ""))}`).join("\n"));
  }
  if (r.compare) {
    const c = r.compare;
    B.push(`## ${r.name} vs ${c.a}`);
    B.push(`> ${c.a}: **${c.av}** · ${c.b}: **${c.bv}**${c.pct ? ` · about ${c.pct}% better` : ""}\n\n${sentence(c.note)}`);
  }
  B.push(`## Key numbers`);
  B.push([
    `- **GitHub stars:** ${n0(g?.stars)}`,
    `- **Forks:** ${n0(g?.forks)}`,
    g?.contributors ? `- **Contributors:** ${n0(g.contributors)}` : "",
    g?.commits ? `- **Commits:** ${n0(g.commits)}` : "",
    ver(r) ? `- **Latest release:** ${ver(r)}` : "",
    lic ? `- **License:** ${lic}` : "",
    `- **Status:** ${active(r)}`,
    r.reelViews ? `- **Our reel:** ${r.reelViews} views on Instagram` : "",
  ].filter(Boolean).join("\n"));
  if (r.images.length > 1) B.push(`![${r.name} screenshot](${r.images.find((u) => u !== r.cover) || r.images[0]})`);
  B.push(`## How to install ${r.name}`);
  B.push(`Difficulty: **${EASE[r.ease] || "Some setup"}**. Always download from the official GitHub page: [github.com/${r.repo}](https://github.com/${r.repo}).`);
  for (const p of P2.length ? P2.slice(0, 4) : ["CLI"]) {
    const s = STEPS[p]; if (!s) continue;
    B.push(`### ${r.name} on ${p}`);
    B.push(s.map((x, i) => `${i + 1}. ${x.replace(/<\/?b>/g, "**").replace(/<\/?code>/g, "`")}`).join("\n"));
  }
  B.push(`## Who should use ${r.name}?`);
  B.push(`${r.name} is a good pick if you want ${hook ? lower1(hook.replace(/[.!]$/, "")) : "a free alternative to paid " + r.category.toLowerCase() + " apps"} without paying for a subscription. ${r.ease >= 4 ? "You don't need any coding skills to set it up." : "Some setup is needed, so it suits people who are fine with a terminal or a few config steps."} Because it is open source, you can check the code, report bugs and even suggest features on GitHub.`);
  if (r.reelUrl) B.push(`Want to see it in action? [Watch our ${r.name} reel on Instagram](${r.reelUrl}).`);
  B.push(`::cta`);
  const faq: Faq[] = [
    { q: `Is ${r.name} free?`, a: `Yes. ${r.name} is open source${lic ? ` under the ${lic} license` : ""} and free to download from GitHub.` },
    { q: `Which platforms does ${r.name} support?`, a: P2.length ? `${r.name} works on ${pl}.` : `Check the README on GitHub for the platforms ${r.name} supports.` },
    { q: `Is ${r.name} safe to use?`, a: `The full source code is public on GitHub (${n0(g?.stars)} stars, ${g?.contributors ? n0(g.contributors) + " contributors" : "community reviewed"}). Download only from the official releases page and you get exactly what the code builds.` },
    { q: `Is ${r.name} still maintained?`, a: `${r.name} is ${active(r)}.${ver(r) ? ` The latest release is ${ver(r)}.` : ""}` },
  ];
  const at = r.addedAt || new Date().toISOString();
  return {
    slug: repoPostSlug(r), kind: "repo", title, description, body: B.join("\n\n"), repos: [r.slug], cover: r.cover,
    tags: [r.category, ...P2].filter(Boolean), faq, publishedAt: at, updatedAt: r.ghAt || at, auto: true, author: "git.mate",
  };
}

// ---------- weekly top repos ----------
export const viewsN = (v?: string) => { const m = /^([\d.]+)\s*(k|m)?$/i.exec((v || "").trim()); return m ? +m[1] * (m[2]?.toLowerCase() === "m" ? 1e6 : m[2] ? 1e3 : 1) : 0; };
// Monday 00:00 IST of the week a time falls in, as a UTC ms value
export function weekStart(t: number) {
  const d = new Date(t + IST); const day = (d.getUTCDay() + 6) % 7;
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day) - IST;
}
const fmtDay = (t: number) => new Date(t + IST).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
export const weeklySlug = (ws: number) => { const d = new Date(ws + IST); return `top-github-repos-week-of-${d.toISOString().slice(0, 10)}`; };
const score = (r: Repo) => viewsN(r.reelViews) * 3 + (r.gh?.stars || 0);

export function weeklyPosts(repos: Repo[], now = Date.now()): Post[] {
  const cur = weekStart(now);
  const by = new Map<number, Repo[]>();
  for (const r of repos) { const t = Date.parse(r.addedAt); if (!t) continue; const w = weekStart(t); if (w >= cur) continue; by.set(w, [...(by.get(w) || []), r]); }
  return [...by.entries()].filter(([, rs]) => rs.length >= 2).sort((a, b) => b[0] - a[0]).map(([ws, rs]) => {
    const top = [...rs].sort((a, b) => score(b) - score(a)).slice(0, 10);
    const end = ws + 6 * 864e5;
    const range = `${fmtDay(ws)} – ${fmtDay(end)}, ${new Date(end + IST).getUTCFullYear()}`;
    const stars = top.reduce((a, r) => a + (r.gh?.stars || 0), 0);
    const B: string[] = [];
    B.push(`Every week we dig through GitHub and post the best finds on the @git.mate reels. Here are the **top ${top.length} open-source repos** we featured in the week of ${range}, ranked by how much our audience loved them (reel views) and GitHub stars. Together they have **${k(stars)} stars**.`);
    B.push(`## The list at a glance`);
    B.push(top.map((r, i) => `${i + 1}. **${r.name}**: ${clean(r.hook || r.about)}`).join("\n"));
    top.forEach((r, i) => {
      B.push(`## ${i + 1}. ${r.name}`);
      B.push(`${sentence(r.problem || r.about)} ${r.problem && r.about ? sentence(r.about) : ""}`.trim());
      B.push(`::repo ${r.slug}`);
      const f = r.features.slice(0, 3).map((x) => `- ${sentence(x.replace(/^[-*•\s]+/, ""))}`).join("\n");
      if (f) B.push(f);
      B.push(`★ ${k(r.gh?.stars)} stars${r.platforms.length ? " · " + r.platforms.join(", ") : ""}${r.reelViews ? ` · ${r.reelViews} reel views` : ""} · [Full guide](/blog/${repoPostSlug(r)})`);
    });
    B.push(`## How we pick`);
    B.push(`A human opens every repo before it is featured. We look for apps normal people can install, real screenshots, active maintenance and a clear license. Built something good? DM your repo to [@git.mate](https://instagram.com/git.mate) or [submit it here](/submit).`);
    B.push(`::cta`);
    const pub = new Date(end + 864e5).toISOString();
    return {
      slug: weeklySlug(ws), kind: "weekly" as const,
      title: `Top ${top.length} GitHub repos of the week (${range})`,
      description: trim(`The ${top.length} best open-source GitHub repos of ${range}: ${top.slice(0, 4).map((r) => r.name).join(", ")} and more. Free apps with real screenshots and install steps.`, 158),
      body: B.join("\n\n"), repos: top.map((r) => r.slug), cover: top[0]?.cover, tags: ["Weekly", "Top repos"],
      faq: [{ q: `What was the best GitHub repo of the week of ${range}?`, a: `${top[0].name} (${k(top[0].gh?.stars)} stars): ${clean(top[0].hook || top[0].about)}` }],
      publishedAt: pub, updatedAt: pub, auto: true, author: "git.mate",
    };
  });
}

// ---------- evergreen roundups ----------
const listSlug = (s: string) => "best-free-open-source-" + s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export function listPosts(repos: Repo[]): Post[] {
  const out: Post[] = [];
  const y = new Date().getUTCFullYear();
  const mk = (key: string, label: string, items: Repo[], intro: string) => {
    if (items.length < 3) return;
    const top = [...items].sort((a, b) => score(b) - score(a)).slice(0, 12);
    const B = [intro, `## Quick picks`, top.map((r, i) => `${i + 1}. **${r.name}**: ${clean(r.hook || r.about)}`).join("\n")];
    top.forEach((r, i) => {
      B.push(`## ${i + 1}. ${r.name}`);
      B.push(sentence(r.about || r.hook));
      B.push(`::repo ${r.slug}`);
      B.push(`**Best for:** ${clean(r.hook || r.category)} · **Install:** ${EASE[r.ease] || "Some setup"} · [Read the full guide](/blog/${repoPostSlug(r)})`);
    });
    B.push(`::cta`);
    const latest = top.reduce((a, r) => (r.addedAt > a ? r.addedAt : a), "");
    out.push({
      slug: listSlug(key), kind: "list", title: `${top.length} best free open-source ${label} (${y})`,
      description: trim(`Hand-picked free and open-source ${label}: ${top.slice(0, 4).map((r) => r.name).join(", ")} and more. Real GitHub stats, screenshots and install steps.`, 158),
      body: B.join("\n\n"), repos: top.map((r) => r.slug), cover: top[0]?.cover, tags: [label], faq: [
        { q: `Which of these free ${label} should I try first?`, a: `Our top pick is ${top[0].name} (${k(top[0].gh?.stars)} GitHub stars). ${sentence(top[0].about)}` },
        { q: `Are these ${label} really free?`, a: `Yes. Every app on this list is open source, so the code is public on GitHub and you can download it for free.` },
      ], publishedAt: latest || new Date().toISOString(), updatedAt: latest || new Date().toISOString(), auto: true, author: "git.mate",
    });
  };
  for (const p of ["Windows", "Mac", "Linux", "Android"]) mk(`apps-for-${p}`, `apps for ${p}`, repos.filter((r) => r.platforms.includes(p)), `Looking for good ${p} apps that cost nothing? These are the best free and open-source apps for ${p} we found on GitHub and featured on @git.mate. Every one is checked by a human, has real screenshots and simple install steps.`);
  const cats: Record<string, Repo[]> = {};
  repos.forEach((r) => { if (r.category !== "Other") (cats[r.category] = cats[r.category] || []).push(r); });
  const LBL: Record<string, string> = { "AI tools": "AI tools", "Dev tools": "developer tools", "TV & media": "TV and media apps" };
  for (const [c, rs] of Object.entries(cats)) mk(`${c}-apps`, LBL[c] || c.toLowerCase() + " apps", rs, `The best free and open-source ${(LBL[c] || c.toLowerCase() + " apps")} we have featured on @git.mate, ranked by GitHub stars and how much our audience loved them.`);
  return out;
}

// ---------- everything together ----------
export function allPostsFrom(repos: Repo[], stored: Post[]): Post[] {
  const live = stored.filter((p) => p.status !== "draft");
  const by = new Map<string, Post>();
  for (const p of [...repos.map(repoPost), ...weeklyPosts(repos), ...listPosts(repos)]) by.set(p.slug, p);
  for (const p of live) {
    const auto = by.get(p.slug);
    by.set(p.slug, { ...auto, ...p, faq: p.faq?.length ? p.faq : auto?.faq || [], cover: p.cover || auto?.cover, repos: p.repos?.length ? p.repos : auto?.repos || [], auto: false } as Post);
  }
  return [...by.values()].filter((p) => p.publishedAt <= new Date(Date.now() + 6e4).toISOString()).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}
export { KIND_LABEL } from "./blogk";
