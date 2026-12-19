// Reads public data about a repo from the GitHub REST API.
// Set GITHUB_TOKEN (a fine-grained token with public read only) on Vercel for 5000 calls/hour;
// without it GitHub allows 60 calls/hour per server IP.
import type { GH } from "./types";

const API = "https://api.github.com";
const hdr = (accept = "application/vnd.github+json"): HeadersInit => {
  const h: Record<string, string> = { accept, "user-agent": "gitmate-site", "x-github-api-version": "2022-11-28" };
  if (process.env.GITHUB_TOKEN) h.authorization = "Bearer " + process.env.GITHUB_TOKEN;
  return h;
};
export const REPO_RE = /github\.com\/([\w.-]+)\/([\w.-]+)/i;
export function parseRepo(input: string): string | null {
  const m = REPO_RE.exec(input || "") || /^([\w.-]+)\/([\w.-]+)$/.exec((input || "").trim());
  if (!m) return null;
  return `${m[1]}/${m[2].replace(/\.git$|[.,)]+$/g, "")}`;
}
async function j(path: string) {
  const r = await fetch(API + path, { headers: hdr(), cache: "no-store" });
  if (!r.ok) throw new Error(`GitHub ${r.status} on ${path.split("?")[0]}`);
  return { data: await r.json(), link: r.headers.get("link") || "" };
}
// count items of a list endpoint with per_page=1 by reading the last page number
async function count(path: string) {
  try {
    const { data, link } = await j(path + (path.includes("?") ? "&" : "?") + "per_page=1");
    const m = /[?&]page=(\d+)>;\s*rel="last"/.exec(link);
    return m ? +m[1] : Array.isArray(data) ? data.length : 0;
  } catch { return 0; }
}

export async function fetchGH(repo: string): Promise<GH & { fullName: string; name: string }> {
  const { data: r } = await j(`/repos/${repo}`);
  const full = r.full_name as string;
  const [langs, contributors, commits, prs, rel, act] = await Promise.all([
    j(`/repos/${full}/languages`).then((x) => x.data).catch(() => ({})),
    count(`/repos/${full}/contributors?anon=1`),
    count(`/repos/${full}/commits`),
    count(`/repos/${full}/pulls?state=open`),
    j(`/repos/${full}/releases?per_page=1`).catch(() => ({ data: [], link: "" })),
    j(`/repos/${full}/stats/commit_activity`).then((x) => x.data).catch(() => null),
  ]);
  const weeks = Array.isArray(act) ? act.map((w: { total: number }) => w.total || 0) : undefined;
  const relCount = (() => { const m = /[?&]page=(\d+)>;\s*rel="last"/.exec(rel.link); return m ? +m[1] : rel.data.length; })();
  const total = Object.values(langs as Record<string, number>).reduce((a, b) => a + b, 0) || 1;
  const languages = Object.entries(langs as Record<string, number>).sort((a, b) => b[1] - a[1]).slice(0, 5)
    .map(([n, v]) => [n, Math.round((v / total) * 1000) / 10] as [string, number]);
  return {
    fullName: full, name: r.name,
    stars: r.stargazers_count, forks: r.forks_count, prs, issues: Math.max(0, r.open_issues_count - prs),
    commits, contributors, releases: relCount, version: rel.data[0]?.tag_name || "",
    license: r.license?.spdx_id && r.license.spdx_id !== "NOASSERTION" ? r.license.spdx_id : "",
    languages, pushedAt: r.pushed_at, createdAt: r.created_at, avatar: r.owner?.avatar_url || "",
    homepage: r.homepage || "", topics: r.topics || [], description: r.description || "", branch: r.default_branch || "main", weeks,
  };
}

// README: screenshots (no badges) + a few feature bullets
export async function fetchReadme(repo: string, branch: string) {
  let md = "";
  try {
    const r = await fetch(`${API}/repos/${repo}/readme`, { headers: hdr("application/vnd.github.raw"), cache: "no-store" });
    if (r.ok) md = await r.text();
  } catch {}
  const base = `https://raw.githubusercontent.com/${repo}/${branch}/`;
  const abs = (u: string) => {
    u = u.trim().replace(/^<|>$/g, "");
    if (/^https?:\/\//.test(u)) return u.replace(/github\.com\/([^/]+\/[^/]+)\/blob\//, "raw.githubusercontent.com/$1/");
    return base + u.replace(/^\.?\//, "");
  };
  const urls: string[] = [];
  for (const m of md.matchAll(/!\[[^\]]*\]\(([^)\s]+)[^)]*\)/g)) urls.push(m[1]);
  for (const m of md.matchAll(/<img[^>]+src=["']([^"']+)["']/gi)) urls.push(m[1]);
  for (const m of md.matchAll(/^(https:\/\/github\.com\/user-attachments\/assets\/[\w-]+)\s*$/gm)) urls.push(m[1]);
  const bad = /shields\.io|skills\.sh\/b\/|badge|badgen|img\.shields|\.svg(\?|$)|star-history|contrib\.rocks|buymeacoffee|ko-fi|sponsor|visitor|hits\.|komarev|github-readme-stats|api\.producthunt|discord/i;
  const images = [...new Set(urls.map(abs))].filter((u) => !bad.test(u)).slice(0, 8);
  const strip = (s: string) => s.replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/<[^>]+>/g, "").replace(/[*_`~]/g, "").replace(/^\W*:\w+:\s*/, "").replace(/^[^\w"(]+/u, "").trim();
  const features: string[] = [];
  for (const line of md.split("\n")) {
    const m = /^\s{0,2}[-*+]\s+(.+)/.exec(line);
    if (!m) continue;
    const t = strip(m[1]);
    if (t.length >= 18 && t.length <= 150 && !/install|npm |pip |brew |license|contribut|http/i.test(t)) features.push(t);
    if (features.length >= 6) break;
  }
  return { images, features };
}
