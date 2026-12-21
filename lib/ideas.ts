// Reel ideas the owner shares from the phone app (Android share sheet -> git.mate).
// The daily reel task reads GET /api/ideas (QUEUE_KEY), makes the oldest "new" ones first in our style,
// then PATCHes { id, status: "done", item_id, slug }. Redis key "ideas" (newest first).
import { get, set } from "./store";

export type Idea = {
  id: string;
  url: string;
  kind: "github" | "instagram" | "youtube" | "x" | "link";
  note?: string;
  title?: string;        // repo name / page title
  desc?: string;
  image?: string;        // preview picture (repo social image / reel thumbnail)
  stars?: number;
  status: "new" | "making" | "done" | "skipped";
  item_id?: number;      // queue item made from it
  slug?: string;
  error?: string;
  at: string;
  updated_at?: string;
};

export const getIdeas = () => get<Idea[]>("ideas", []);
export const saveIdeas = (l: Idea[]) => set("ideas", l.slice(0, 300));

export function kindOf(url: string): Idea["kind"] {
  if (/github\.com\//i.test(url)) return "github";
  if (/instagram\.com\//i.test(url)) return "instagram";
  if (/youtube\.com\/|youtu\.be\//i.test(url)) return "youtube";
  if (/(twitter|x)\.com\//i.test(url)) return "x";
  return "link";
}

// first http(s) URL in shared text ("Check this out https://github.com/a/b")
export const urlIn = (text: string) => (text.match(/https?:\/\/[^\s<>"']+/i)?.[0] || "").replace(/[.,)\]]+$/, "");

const meta = (html: string, p: string) =>
  html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${p}["'][^>]+content=["']([^"']*)`, "i"))?.[1]
  || html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${p}["']`, "i"))?.[1];
const unesc = (s?: string) => s?.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");

// Best-effort preview (title, picture). Never throws.
export async function preview(idea: Idea): Promise<Partial<Idea>> {
  try {
    const gh = idea.url.match(/github\.com\/([\w.-]+)\/([\w.-]+)/i);
    if (gh) {
      const r = await fetch(`https://api.github.com/repos/${gh[1]}/${gh[2].replace(/\.git$/, "")}`, { headers: { accept: "application/vnd.github+json", "user-agent": "gitmate-dashboard" }, cache: "no-store" });
      if (r.ok) {
        const j = await r.json();
        return { title: j.full_name, desc: (j.description || "").slice(0, 300), stars: j.stargazers_count, image: `https://opengraph.githubassets.com/1/${j.full_name}` };
      }
    }
    const r = await fetch(idea.url, { headers: { "user-agent": "facebookexternalhit/1.1" }, redirect: "follow", cache: "no-store", signal: AbortSignal.timeout(6000) });
    const html = (await r.text()).slice(0, 300000);
    return { title: unesc(meta(html, "og:title"))?.slice(0, 200), desc: unesc(meta(html, "og:description"))?.slice(0, 300), image: unesc(meta(html, "og:image")) };
  } catch { return {}; }
}
