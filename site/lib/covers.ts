// Covers made ahead of time for listings that have no screenshot (public/covers/<slug>.webp, same style as /cv).
// They are plain files: no server work and no database read when a page shows them.
// To add one: draw it with /cv/<slug> on a local copy of the site, save it as public/covers/<slug>.webp, add the slug here.
export const STATIC_COVERS = new Set<string>(["awesome-design-md", "cap", "chrome-devtools-mcp", "codex-security", "cp3", "handy", "harper", "hermes-starter", "improve", "last30days-skill", "lybrary", "magnitude", "ocean", "php-src", "plugins", "plutus", "realsaves", "ruff", "scrapify", "security-audit-skill", "shash-builds", "superpowers", "syncthing", "zaxion"]);
export const staticCover = (slug: string) => (STATIC_COVERS.has(slug) ? `/covers/${slug}.webp` : "");
