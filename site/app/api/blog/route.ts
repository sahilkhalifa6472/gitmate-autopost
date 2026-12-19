// Blog posts API for the daily blog task (and the owner).
// Auth: header x-blog-key = BLOG_KEY or CRON_SECRET (site env), or the dashboard's QUEUE_KEY
// (the key the Claude tasks already have as GITMATE_QUEUE_KEY). A dashboard key is checked once
// against the dashboard (GET /api/queue) and then remembered as a sha256 in gmsite:blogkeys.
//   GET    -> { stored: [{slug,title,kind,updatedAt}], missing: [{slug, repo, name, addedAt}] (repos with no written guide), weeks: [...] }
//   POST   -> upsert one post { slug, title, description, body, kind?, repos?, tags?, faq?, cover?, publishedAt?, status? }
//   DELETE ?slug=... -> remove a stored post (the automatic version comes back)
import { NextRequest } from "next/server";
import { safeEqual } from "@/lib/auth";
import { limited, redis } from "@/lib/db";
import { deletePost, repoPostSlug, storedPosts, savePost, weeklyPosts, type Post } from "@/lib/blog";
import { base } from "@/lib/site";
import { revalidateAll } from "@/lib/build";
export const dynamic = "force-dynamic";

const DASH = (process.env.DASHBOARD_URL || "https://gitmate-autopost.vercel.app").replace(/\/$/, "");
async function sha(s: string) { const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("gm-blog:" + s)); return Array.from(new Uint8Array(h)).map((b) => b.toString(16).padStart(2, "0")).join(""); }
async function ok(req: NextRequest) {
  const got = (req.headers.get("x-blog-key") || req.headers.get("x-upload-token") || "").trim();
  if (got.length < 8) return false;
  for (const w of [process.env.BLOG_KEY, process.env.CRON_SECRET]) if (w && w.length >= 8 && safeEqual(got, w)) return true;
  if (!redis) return false;
  const h = await sha(got);
  if (await redis.sismember("gmsite:blogkeys", h)) return true;
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "x";
  if (await limited("blogkey:" + ip, 10, 3600)) return false;
  const r = await fetch(`${DASH}/api/queue`, { headers: { "x-upload-token": got }, cache: "no-store" }).catch(() => null);
  if (r?.ok) { await redis.sadd("gmsite:blogkeys", h); return true; }
  return false;
}
const no = () => Response.json({ error: "unauthorized" }, { status: 401 });
const KINDS = ["repo", "weekly", "list", "guide"];
const str = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");

export async function GET(req: NextRequest) {
  if (!(await ok(req))) return no();
  const [{ repos }, stored] = await Promise.all([base(), storedPosts()]);
  const have = new Set(stored.map((p) => p.slug));
  const missing = repos.filter((r) => !have.has(repoPostSlug(r))).map((r) => ({ slug: repoPostSlug(r), repo: r.repo, name: r.name, listing: `/r/${r.slug}`, addedAt: r.addedAt }));
  const weeks = weeklyPosts(repos).map((p) => ({ slug: p.slug, title: p.title, written: have.has(p.slug), repos: p.repos }));
  return Response.json({ stored: stored.map((p) => ({ slug: p.slug, kind: p.kind, title: p.title, updatedAt: p.updatedAt, status: p.status || "live" })), missing, weeks });
}

export async function POST(req: NextRequest) {
  if (!(await ok(req))) return no();
  const b = await req.json().catch(() => null);
  const slug = str(b?.slug, 90).toLowerCase();
  if (!b || !/^[a-z0-9][a-z0-9-]{2,89}$/.test(slug)) return Response.json({ error: "slug: lowercase letters, numbers, dashes" }, { status: 400 });
  const title = str(b.title, 120), description = str(b.description, 200), body = str(b.body, 60000);
  if (!title || !description || body.length < 200) return Response.json({ error: "need title, description and a body of 200+ chars" }, { status: 400 });
  const old = (await storedPosts()).find((p) => p.slug === slug);
  const now = new Date().toISOString();
  const arr = (v: unknown, n: number) => (Array.isArray(v) ? v.filter((x) => typeof x === "string").map((x) => x.trim().slice(0, 80)).filter(Boolean).slice(0, n) : []);
  const p: Post = {
    slug, title, description, body,
    kind: (KINDS.includes(b.kind) ? b.kind : slug.startsWith("what-is-") ? "repo" : slug.startsWith("top-github-repos-week-of-") ? "weekly" : "guide") as Post["kind"],
    repos: arr(b.repos, 20), tags: arr(b.tags, 8), cover: /^(https:\/\/|\/)/.test(str(b.cover, 600)) ? str(b.cover, 600) : undefined,
    faq: Array.isArray(b.faq) ? b.faq.filter((f: any) => f && typeof f.q === "string" && typeof f.a === "string").slice(0, 10).map((f: any) => ({ q: f.q.trim().slice(0, 200), a: f.a.trim().slice(0, 1200) })) : [],
    publishedAt: str(b.publishedAt, 40) && !isNaN(Date.parse(b.publishedAt)) ? new Date(b.publishedAt).toISOString() : old?.publishedAt || now,
    updatedAt: now, author: str(b.author, 60) || "git.mate", status: b.status === "draft" ? "draft" : "live",
  };
  await savePost(p);
  revalidateAll();
  return Response.json({ ok: true, url: `/blog/${slug}`, updated: !!old });
}

export async function DELETE(req: NextRequest) {
  if (!(await ok(req))) return no();
  const slug = req.nextUrl.searchParams.get("slug") || "";
  if (!slug) return Response.json({ error: "slug?" }, { status: 400 });
  await deletePost(slug); revalidateAll();
  return Response.json({ ok: true });
}
