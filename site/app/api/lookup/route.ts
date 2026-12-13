import { NextRequest } from "next/server";
import { limited } from "@/lib/db";
import { fetchGH, fetchReadme, parseRepo } from "@/lib/github";
import { bad, ip } from "@/lib/req";
// Live preview on the submit form
export async function GET(req: NextRequest) {
  if (await limited("lk:" + ip(req), 30, 3600)) return bad("Too many lookups, try again later", 429);
  const repo = parseRepo(req.nextUrl.searchParams.get("u") || "");
  if (!repo) return Response.json({ ok: false, error: "Paste a link like github.com/you/your-app" });
  try {
    const g = await fetchGH(repo);
    const rd = await fetchReadme(g.fullName, g.branch).catch(() => ({ images: [] as string[] }));
    return Response.json({ ok: true, name: g.name, stars: g.stars, commits: g.commits, license: g.license, image: rd.images[0] || "", langs: g.languages.slice(0, 3).map((l) => l[0]).join(", ") + (rd.images.length ? ` · ${rd.images.length} screenshots found` : "") });
  } catch (e: any) {
    return Response.json({ ok: false, error: /404/.test(e.message) ? "Repo not found. Is it public?" : "GitHub is busy, we’ll check it after you submit." });
  }
}
