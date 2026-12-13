// Owner login for /sahil-admin: cookie holds sha256(password + salt). Works in middleware (Web Crypto).
export const COOKIE = "gms_admin";
export async function sessionValue() {
  const pw = (process.env.SITE_ADMIN_PASSWORD || "").trim();
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`gitmate-site:${pw}`));
  return Array.from(new Uint8Array(h)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
export async function isAdmin(v?: string) {
  if (!(process.env.SITE_ADMIN_PASSWORD || "").trim() || !v) return false;
  return v === (await sessionValue());
}
export function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
