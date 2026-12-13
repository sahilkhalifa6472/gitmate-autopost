// Listing-page templates: a template is rows -> columns -> widgets.
// Built-in presets live here; custom ones (made in /sahil-admin → Templates) are stored in Redis.
export type Theme = "light" | "dark" | "paper" | "term";
export type Item = { w: string; v: string };                 // widget + variant
export type Col = { span: number; items: Item[] };           // span out of 12 (phones always stack)
export type Row = { cols: Col[] };
export type Template = { id: string; name: string; theme: Theme; rows: Row[]; builtin?: boolean; note?: string };

// Widget catalog: every section taken out of the 9 designs. Label shows which design it came from.
export const WIDGETS: Record<string, { label: string; variants: Record<string, string> }> = {
  hero: { label: "Hero (top)", variants: { classic: "Classic", profile: "Reel profile (1)", editorial: "Editorial (2)", bento: "Bento (3)", stage3d: "Dark 3D (4)", ide: "Code editor (5)", terminal: "Terminal (6)", github: "GitHub plus (7)", spotlight: "Spotlight (8)" } },
  gallery: { label: "Screenshots", variants: { classic: "Classic slider", grid: "Instagram grid (1)", framed: "Big framed (2)", tilt: "3D tilted pair (3)", window: "App window + thumbs (5)", stage: "3D stage + floating stats (8)", strip: "Strip of 3 (2/6)" } },
  stats: { label: "GitHub numbers", variants: { classic: "10 cards", row: "Profile row (1)", table: "Table (2)", tiles: "Bento tiles (3)", strip: "Metric strip (4/5)", json: "stats.json (6)", about: "About box (7)" } },
  problem: { label: "Why we picked it", variants: { classic: "Classic box", quote: "Serif quote (2)", card: "Dark card (3/4)", terminal: "Terminal (6)", big: "Big centered (8)" } },
  compare: { label: "Space / speed compare", variants: { bars: "Bars (2)", glow: "Glow bars (8)", ascii: "ASCII bars (6)" } },
  features: { label: "What it does", variants: { classic: "Check list", numbered: "Numbered (2)", cards: "3 cards (8)", code: "As code (5)", tree: "File tree (4)", terminal: "Terminal (6)" } },
  install: { label: "How to install", variants: { classic: "Tabs", dark: "Dark box (2/3)", terminal: "Terminal (4/5/6)", big: "Big steps (8)" } },
  languages: { label: "Built with", variants: { classic: "Bar", donut: "Donut (4)", ascii: "ASCII bars (6)" } },
  activity: { label: "Commit activity", variants: { heat: "Heatmap (4/7)", bars: "Weekly bars (3)" } },
  ease: { label: "Install difficulty", variants: { classic: "Classic", tile: "Bento tile (3)" } },
  reel: { label: "The reel", variants: { classic: "Classic", phone: "Big phone (1)", card: "Compact card (2/4/7)" } },
  builder: { label: "The builder", variants: { classic: "Classic", card: "Card (3/7)" } },
  cert: { label: "Featured certificate", variants: { classic: "Certificate (8)" } },
  share: { label: "Share link", variants: { classic: "Copy box" } },
  cta: { label: "Get featured ad", variants: { classic: "Classic", band: "Dark band (3)", terminal: "Terminal line (6)", big: "Big centered (8)" } },
  more: { label: "More like this", variants: { row: "Card row" } },
};
const it = (w: string, v = "classic"): Item => ({ w, v });
const row = (...cols: [number, Item[]][]): Row => ({ cols: cols.map(([span, items]) => ({ span, items })) });
const full = (...items: Item[]): Row => row([12, items]);

export const PRESETS: Template[] = [
  { id: "classic", name: "Classic", theme: "light", builtin: true, note: "The page the site launched with",
    rows: [full(it("hero")), full(it("stats")), row([7, [it("features"), it("problem"), it("compare", "bars"), it("languages"), it("install")]], [5, [it("reel"), it("builder"), it("share"), it("cta")]]), full(it("more", "row"))] },
  { id: "profile", name: "1 · Reel profile", theme: "light", builtin: true, note: "Instagram profile feel",
    rows: [row([5, [it("reel", "phone")]], [7, [it("hero", "profile"), it("stats", "row"), it("features", "numbered"), it("install"), it("gallery", "grid")]]), full(it("more", "row"))] },
  { id: "editorial", name: "2 · Editorial", theme: "paper", builtin: true, note: "Magazine story",
    rows: [full(it("hero", "editorial"), it("gallery", "framed")), row([8, [it("problem", "quote"), it("compare", "bars"), it("features", "numbered"), it("gallery", "strip")]], [4, [it("install", "dark"), it("stats", "table"), it("reel", "card")]]), full(it("more", "row"))] },
  { id: "bento", name: "3 · Bento", theme: "light", builtin: true, note: "Apple-style tiles",
    rows: [full(it("hero", "bento")), row([8, [it("gallery", "tilt")]], [4, [it("problem", "card"), it("stats", "tiles")]]), row([6, [it("features")]], [6, [it("install", "dark"), it("ease", "tile")]]), row([4, [it("activity", "bars")]], [4, [it("languages"), it("builder", "card")]], [4, [it("reel", "card")]]), full(it("cta", "band"))] },
  { id: "stage3d", name: "4 · Dark 3D", theme: "dark", builtin: true, note: "Floating screenshots, dev dark",
    rows: [full(it("hero", "stage3d"), it("stats", "strip")), row([5, [it("problem", "card")]], [7, [it("features", "tree")]]), row([7, [it("install", "terminal")]], [5, [it("activity", "heat"), it("languages", "donut")]]), row([6, [it("reel", "card")]], [6, [it("cta", "big")]])] },
  { id: "ide", name: "5 · Code editor", theme: "dark", builtin: true, note: "VS Code look",
    rows: [full(it("hero", "ide")), row([7, [it("features", "code")]], [5, [it("gallery", "window")]]), full(it("stats", "strip")), row([7, [it("install", "terminal")]], [5, [it("problem", "card"), it("reel", "card")]])] },
  { id: "terminal", name: "6 · Terminal", theme: "term", builtin: true, note: "CLI output",
    rows: [full(it("hero", "terminal")), row([7, [it("problem", "terminal"), it("compare", "ascii")]], [5, [it("stats", "json")]]), full(it("gallery", "strip")), row([6, [it("features", "terminal")]], [6, [it("install", "terminal")]]), row([6, [it("languages", "ascii")]], [6, [it("reel", "card")]]), full(it("cta", "terminal"))] },
  { id: "github", name: "7 · GitHub plus", theme: "light", builtin: true, note: "Familiar, but cleaner",
    rows: [full(it("hero", "github")), row([8, [it("gallery", "framed"), it("problem", "quote"), it("features"), it("install")]], [4, [it("stats", "about"), it("activity", "heat"), it("languages"), it("builder", "card"), it("reel", "card")]])] },
  { id: "spotlight", name: "8 · Featured spotlight", theme: "dark", builtin: true, note: "Most premium, for paid repos",
    rows: [full(it("hero", "spotlight"), it("gallery", "stage"), it("problem", "big"), it("compare", "glow"), it("features", "cards"), it("install", "big"), it("cert"), it("cta", "big"))] },
];
export const LAYOUTS: Record<string, number[]> = { "1 column": [12], "2 · 7/5": [7, 5], "2 · 5/7": [5, 7], "2 · 6/6": [6, 6], "2 · 8/4": [8, 4], "2 · 4/8": [4, 8], "3 · 4/4/4": [4, 4, 4] };
export const THEMES: Record<Theme, string> = { light: "Light", dark: "Dark", paper: "Paper (beige)", term: "Terminal (black mono)" };

export function clean(t: Template): Template {
  const ok = (i: Item) => WIDGETS[i.w] && WIDGETS[i.w].variants[i.v];
  return {
    id: String(t.id || "").replace(/[^a-z0-9-]/g, "").slice(0, 40) || "custom-" + Date.now().toString(36),
    name: String(t.name || "Custom").slice(0, 60), theme: (["light", "dark", "paper", "term"] as Theme[]).includes(t.theme) ? t.theme : "light",
    note: String(t.note || "").slice(0, 120),
    rows: (t.rows || []).slice(0, 30).map((r) => ({ cols: (r.cols || []).slice(0, 3).map((c) => ({ span: Math.min(12, Math.max(3, Math.round(+c.span) || 12)), items: (c.items || []).filter(ok).slice(0, 20).map((i) => ({ w: i.w, v: i.v })) })) })).filter((r) => r.cols.length),
  };
}
export function pick(all: Template[], id?: string, fallback = "classic") {
  return all.find((t) => t.id === id) || all.find((t) => t.id === fallback) || PRESETS[0];
}
