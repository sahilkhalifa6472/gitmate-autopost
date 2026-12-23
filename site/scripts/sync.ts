// Everything the site needs that takes work, done OFF Vercel (GitHub Actions, see .github/workflows/site-sync.yml).
// The site itself only shows what this script saved: no drawing, resizing or GitHub calls while people browse.
//   1. new reel listings from the dashboard queue (was: background check on page views)
//   2. GitHub numbers for the 40 listings synced longest ago (was: the site's daily Vercel cron)
//   3. images for every live listing, saved in Vercel Blob (was: drawn / resized on Vercel per request)
//        - cover for a listing with no screenshot, in the git.mate style (was: /cv/<slug>)
//        - link preview 1200x630 for WhatsApp, X, Google (was: /og/<slug>)
//        - each screenshot as a 1080px WebP (was: Vercel's image optimizer)
//   4. adds up the visit counts of finished hours (lib/an.ts)
//   5. tells the site to refresh its pages (one tiny request, no rendering)
// Env: SUPABASE_URL + SUPABASE_SECRET_KEY (or the KV_ ones), BLOB_READ_WRITE_TOKEN, CRON_SECRET, optional GITHUB_TOKEN, SITE_URL.
// Run: cd site && npx tsx scripts/sync.ts [--images-only] [--force]
import { put } from "@vercel/blob";
import sharp from "sharp";
import { allRepos, saveRepo } from "../lib/db";
import { importReels } from "../lib/reels";
import { rollUp } from "../lib/an";
import { refreshRepo } from "../lib/build";
import { coverFacts, drawCover, drawOg, ogFacts } from "../lib/art";
import { isGif } from "../lib/format";
import type { Repo } from "../lib/types";

const TOKEN = process.env.BLOB_READ_WRITE_TOKEN || "";
const SITE = (process.env.SITE_URL || "https://www.gitmate.site").replace(/\/$/, "");
const args = new Set(process.argv.slice(2));
const FORCE = args.has("--force");
const VERSION = "v1"; // bump to draw every image again after a design change

const hash = (v: unknown) => { const s = JSON.stringify(v); let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
const isVid = (u: string) => /\.(mp4|webm|mov)(\?|#|$)/i.test(u);
const ours = (u: string) => /\.public\.blob\.vercel-storage\.com\//.test(u) || u.startsWith("/");

async function upload(path: string, body: Buffer, contentType: string) {
  const b = await put(path, body, { access: "public", contentType, addRandomSuffix: false, allowOverwrite: true, token: TOKEN, cacheControlMaxAge: 31536000 });
  return b.url;
}
async function download(u: string): Promise<Buffer | null> {
  try {
    const res = await fetch(u.startsWith("/") ? SITE + u : u, { signal: AbortSignal.timeout(15000), redirect: "follow" });
    if (!res.ok || !/^image\//.test(res.headers.get("content-type") || "")) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    return buf.length > 25e6 ? null : buf;
  } catch { return null; }
}

async function images(r: Repo): Promise<boolean> {
  const art = { ...(r.art || {}) };
  const thumbs = { ...(r.thumbs || {}) };
  let changed = false;
  // screenshots -> 1080px WebP (GIFs and videos stay as they are)
  for (const u of r.images.filter((x) => !isGif(x) && !isVid(x) && !ours(x)).slice(0, 8)) {
    if (thumbs[u] && !FORCE) continue;
    const buf = await download(u);
    if (!buf) continue;
    try {
      const webp = await sharp(buf, { limitInputPixels: 1e8 }).rotate().resize({ width: 1080, withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
      thumbs[u] = await upload(`img/${VERSION}/shot/${r.slug}-${hash(u)}.webp`, webp, "image/webp");
      changed = true;
    } catch (e: any) { console.warn(`  shot ${u}: ${e.message}`); }
  }
  // cover in the git.mate style, only for a listing with no usable screenshot
  const hasShot = r.images.some((x) => !isGif(x) && !isVid(x)) || (!!r.cover && !isGif(r.cover) && !r.cover.startsWith("/cv/"));
  if (!hasShot) {
    const h = hash([VERSION, coverFacts(r)]);
    if (art.coverHash !== h || FORCE) {
      const webp = await sharp(await drawCover(r)).webp({ quality: 80 }).toBuffer();
      art.cover = await upload(`img/${VERSION}/cover/${r.slug}-${h}.webp`, webp, "image/webp");
      art.coverHash = h; changed = true;
    }
  }
  // link preview with the best screenshot (or the cover) in the window
  const shotUrl = [r.cover, ...r.images].find((x) => x && !isGif(x) && !isVid(x) && !x.startsWith("/cv/")) || art.cover || "";
  const h = hash([VERSION, ogFacts(r, shotUrl)]);
  if (art.ogHash !== h || FORCE) {
    const src = shotUrl ? (thumbs[shotUrl] || shotUrl) : "";
    const buf = src ? await download(src) : null;
    const shot = buf ? `data:image/png;base64,${(await sharp(buf).resize({ width: 1120, withoutEnlargement: true }).png().toBuffer()).toString("base64")}` : null;
    const jpg = await sharp(await drawOg(r, shot)).jpeg({ quality: 86 }).toBuffer();
    art.og = await upload(`img/${VERSION}/og/${r.slug}-${h}.jpg`, jpg, "image/jpeg");
    art.ogHash = h; changed = true;
  }
  if (changed) { r.art = art; r.thumbs = thumbs; }
  return changed;
}

async function main() {
  if (!TOKEN) throw new Error("BLOB_READ_WRITE_TOKEN is missing");
  const imagesOnly = args.has("--images-only");
  if (!imagesOnly) {
    console.log("visit counts, hours added up:", await rollUp().catch((e) => String(e.message)));
    const reels = await importReels(process.env.GITHUB_TOKEN ? 6 : 3).catch((e) => ({ error: String(e.message) }));
    console.log("reels:", JSON.stringify(reels));
    const list = (await allRepos()).filter((r) => r.status !== "hidden").sort((a, b) => (a.ghAt || "").localeCompare(b.ghAt || "")).slice(0, 40);
    let ok = 0;
    for (const r of list) { try { await saveRepo(await refreshRepo(r)); ok++; } catch (e: any) { console.warn(`github ${r.slug}: ${e.message}`); } }
    console.log(`github numbers refreshed: ${ok}/${list.length}`);
  }
  let drawn = 0;
  for (const r of (await allRepos()).filter((x) => x.status === "live")) {
    try { if (await images(r)) { await saveRepo(r); drawn++; console.log(`images: ${r.slug}`); } }
    catch (e: any) { console.warn(`images ${r.slug}: ${e.message}`); }
  }
  console.log(`listings with new images: ${drawn}`);
  // refresh the site's cached pages (a tiny request: the site clears its cache, nothing is drawn)
  const secret = process.env.CRON_SECRET || "";
  if (secret) {
    const res = await fetch(`${SITE}/api/revalidate`, { method: "POST", headers: { authorization: `Bearer ${secret}` } }).catch(() => null);
    console.log("site refresh:", res?.status ?? "failed");
  }
}
main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
