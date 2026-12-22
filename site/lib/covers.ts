// Covers made ahead of time for listings that have no screenshot (public/covers/<slug>.webp, same style as /cv).
// They are plain files: no server work and no database read when a page shows them.
// New listings get theirs from scripts/sync.ts (saved in Blob as r.art.cover); these 24 were made by hand.
export const STATIC_COVERS = new Set<string>(["awesome-design-md", "cap", "chrome-devtools-mcp", "codex-security", "cp3", "handy", "harper", "hermes-starter", "improve", "last30days-skill", "lybrary", "magnitude", "ocean", "php-src", "plugins", "plutus", "realsaves", "ruff", "scrapify", "security-audit-skill", "shash-builds", "superpowers", "syncthing", "zaxion"]);
export const staticCover = (slug: string) => (STATIC_COVERS.has(slug) ? `/covers/${slug}.webp` : "");
