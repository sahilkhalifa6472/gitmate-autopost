// Public site address. Vercel serves www.gitmate.site (apex redirects to www), so www is canonical.
export const SITE = (process.env.SITE_URL || "https://www.gitmate.site").replace(/\/$/, "");
