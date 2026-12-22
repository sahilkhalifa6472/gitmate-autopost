export const k = (n?: number) => {
  if (n == null || isNaN(n)) return "—";
  if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M";
  if (n >= 1e4) return Math.round(n / 1e3) + "k";
  if (n >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, "") + "k";
  return String(n);
};
export const n0 = (n?: number) => (n == null ? "—" : n.toLocaleString("en-US"));
export function ago(t?: string) {
  if (!t) return "";
  const h = (Date.now() - Date.parse(t)) / 36e5;
  if (h < 1) return "just now";
  if (h < 24) return Math.round(h) + "h ago";
  const d = Math.round(h / 24);
  if (d < 45) return d + (d > 1 ? " days ago" : " day ago");
  const m = Math.round(d / 30);
  return m < 12 ? m + " months ago" : Math.round(m / 12) + "y ago";
}
export const EASE = ["", "Needs coding skills", "Terminal needed", "Some setup", "Easy install", "1-click install"];
export const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
export const owner = (repo: string) => repo.split("/")[0];

// resized WebP through Vercel's image optimizer (cached): screenshots are often 1-3 MB PNGs.
// Local paths, SVGs and videos go as they are. w must be one of Next's image sizes.
export type W = 32 | 64 | 96 | 128 | 256 | 384 | 640 | 828 | 1080;
// Our own auto covers (/cv/<slug>, 1080x1350 PNG ~700 KB) and seed JPGs go through the optimizer too.
// github.com links (user-attachments, /assets/, /raw/) are redirects the optimizer refuses (400), so they go as they are.
export const px = (u: string | undefined, w: W, q = 70) =>
  !u || (u.startsWith("/") && !/^\/(cv\/[^?]+$|seed\/|covers\/)/.test(u)) || u.startsWith("data:") || /^https:\/\/github\.com\//i.test(u) || /\.(svg|mp4|webm|mov)(\?|#|$)/i.test(u) ? u || "" : `/_next/image?url=${encodeURIComponent(u)}&w=${w}&q=${q}`;
// our own covers (auto /cv/<slug> or ready-made /covers/<slug>.webp) fill the box: no blurred backdrop needed
export const isAuto = (u?: string) => !!u && /^\/(cv|covers)\//.test(u);
// README badges (shields.io, skills.sh, etc.) are SVGs the optimizer refuses (400): never use them as screenshots
export const isBadge = (u?: string) => !!u && /shields\.io|badge|badgen|skills\.sh\/b\/|star-history|contrib\.rocks|visitor|hits\.|komarev|github-readme-stats|api\.producthunt|\.svg(\?|#|$)/i.test(u);
// GIFs can't be resized by the optimizer (some README GIFs are 9 MB): never use one as a cover/thumbnail
export const isGif = (u?: string) => !!u && /\.gif(\?|#|$)/i.test(u);
