// Saved images for the drawn covers (/cv/<slug>) and link previews (/og/<slug>).
// Drawing one PNG costs ~2-3 s of function CPU, and Vercel's CDN cache is emptied on every deploy,
// so each deploy used to draw every cover again (most of the site's Active CPU in Dec 2026).
// Now each image is drawn once, saved in Vercel Blob under a name that includes a hash of
// everything drawn on it, and later requests just pass the saved file through (no drawing).
// When the facts on the image change (name, stars, features...) the name changes and it is drawn again.
// Without BLOB_READ_WRITE_TOKEN (no Blob store connected to the site project) it draws every time, as before.
import { put } from "@vercel/blob";
import { after } from "next/server";

const TOKEN = process.env.BLOB_READ_WRITE_TOKEN || "";
const STORE = TOKEN.split("_")[3] || ""; // vercel_blob_rw_<storeId>_<secret>
let base = STORE ? `https://${STORE.toLowerCase()}.public.blob.vercel-storage.com` : "";
const VERSION = "v1"; // bump when a design changes, so every image is drawn again once

export const HEAD = { "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=604800" };

const hash = (s: string) => {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36);
};

// kind: "cv" | "hl" | "og"; facts: everything the drawing depends on; draw: makes the ImageResponse
export async function savedImage(kind: string, slug: string, facts: unknown, draw: () => Promise<Response> | Response): Promise<Response> {
  if (!TOKEN) return draw();
  const path = `img/${VERSION}/${kind}/${slug.replace(/[^a-z0-9-]/gi, "")}-${hash(JSON.stringify(facts))}.png`;
  if (base) {
    try {
      const hit = await fetch(`${base}/${path}`, { signal: AbortSignal.timeout(4000) });
      if (hit.ok && hit.body) return new Response(hit.body, { headers: { ...HEAD, "Content-Type": "image/png" } });
    } catch {}
  }
  const res = await draw();
  if (!res.ok) return res;
  const png = Buffer.from(await res.arrayBuffer());
  // the drawing missed a picture it should have had (slow download): answer, but don't keep it,
  // and don't let the CDN keep it for a week either
  if (res.headers.get("x-skip-save")) return new Response(png, { headers: { "Cache-Control": "public, max-age=600, s-maxage=3600", "Content-Type": "image/png" } });
  // save after the answer is sent, so a slow or failing upload never delays the image.
  // Give up after 8 s (the SDK retries a failing upload up to 10 times; abort() stops that, a timeout signal doesn't).
  const save = async () => {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), 8000);
    try {
      const b = await put(path, png, { access: "public", contentType: "image/png", addRandomSuffix: false, allowOverwrite: true, token: TOKEN, cacheControlMaxAge: 31536000, abortSignal: stop.signal });
      const origin = new URL(b.url).origin;
      if (origin !== base) base = origin; // in case the store's public address isn't the one guessed from the token
    } catch {} // saving failed: it is drawn again next time
    finally { clearTimeout(timer); }
  };
  try { after(save); } catch { void save(); } // after() only works inside a request
  return new Response(png, { headers: { ...HEAD, "Content-Type": "image/png" } });
}
