// The git.mate cover colours (same list as app/cv/[slug]/route.tsx): one palette per listing, picked by its slug.
export const PAL = [
  ["#ff3d77", "#ff9a3d", "#ffe14d"], ["#6a5cff", "#00c2ff", "#7dffd6"], ["#00b67a", "#7dde3a", "#fff36b"],
  ["#ff4ecd", "#8a4dff", "#3dd5ff"], ["#ff5a36", "#ff2e93", "#ffc94d"], ["#1f8bff", "#7a3dff", "#ff5ad1"],
  ["#00a8a8", "#38e0a0", "#c3ff5e"], ["#ff8a00", "#ff3d3d", "#b13dff"],
];
export const slugHash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
export const palette = (slug: string) => PAL[slugHash(slug) % PAL.length];
export const initials = (name: string) => name.replace(/[^A-Za-z0-9 ]/g, " ").trim().split(/\s+|(?=[A-Z][a-z])/).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "G";
