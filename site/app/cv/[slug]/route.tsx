// Auto cover for listings that have no screenshot (README with no images, reel with no media).
// Colorful git.mate style: gradient + blobs, tilted 3D app window with the repo's real facts, >_ bead.
// Used by withCover() in lib/site.ts whenever a repo has no cover and no images.
import { ImageResponse } from "next/og";
import { readFile } from "fs/promises";
import { join } from "path";
import { findRepo } from "@/lib/site";
import { k } from "@/lib/format";
import { savedImage, HEAD } from "@/lib/imgcache";

export const runtime = "nodejs";
export const revalidate = 86400;

const PAL = [
  ["#ff3d77", "#ff9a3d", "#ffe14d"], ["#6a5cff", "#00c2ff", "#7dffd6"], ["#00b67a", "#7dde3a", "#fff36b"],
  ["#ff4ecd", "#8a4dff", "#3dd5ff"], ["#ff5a36", "#ff2e93", "#ffc94d"], ["#1f8bff", "#7a3dff", "#ff5ad1"],
  ["#00a8a8", "#38e0a0", "#c3ff5e"], ["#ff8a00", "#ff3d3d", "#b13dff"],
];
const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const font = (f: string) => readFile(join(process.cwd(), "lib", "fonts", f)); // traced via outputFileTracingIncludes
const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);

export async function GET(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const hl = new URL(req.url).searchParams.get("f") === "hl";
  try { return await (hl ? highlight(ctx) : draw(ctx)); } catch (e) { return new Response("cover error: " + String(e).slice(0, 300), { status: 500 }); }
}
async function draw({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const r = await findRepo(slug.replace(/\.png$/, ""));
  if (!r) return new Response("not found", { status: 404 });
  const facts = [r.name, r.repo, r.category, r.features, r.about, r.hook, k(r.gh?.stars), r.platforms];
  return savedImage("cv", r.slug, facts, async () => {
  const [a, b, c] = PAL[hash(r.slug) % PAL.length];
  const tilt = hash(r.slug + "t") % 2 ? -7 : 6;
  const feats = ((r.features || []).length ? r.features : [r.about || r.hook || ""]).filter(Boolean).slice(0, 3).map((f) => cut(f, 40));
  const name = cut(r.name || r.slug, 18);
  const [black, semi, mono] = await Promise.all([font("InterDisplay-Black.otf"), font("Inter-SemiBold.otf"), font("JetBrainsMono-Bold.ttf")]);

  return new ImageResponse(
    (
      <div style={{ width: 1080, height: 1350, display: "flex", flexDirection: "column", position: "relative", overflow: "hidden", background: `linear-gradient(145deg, ${a} 0%, ${b} 55%, ${c} 100%)`, fontFamily: "Semi" }}>
        {/* soft blobs */}
        <div style={{ position: "absolute", width: 760, height: 760, borderRadius: 999, left: -260, top: -220, background: `radial-gradient(circle, ${c} 0%, transparent 68%)`, opacity: 0.7 }} />
        <div style={{ position: "absolute", width: 900, height: 900, borderRadius: 999, right: -380, bottom: -300, background: `radial-gradient(circle, ${a} 0%, transparent 66%)`, opacity: 0.85 }} />
        <div style={{ position: "absolute", width: 300, height: 300, borderRadius: 999, right: 90, top: 150, background: "radial-gradient(circle at 35% 30%, #ffffff 0%, rgba(255,255,255,.55) 35%, rgba(255,255,255,0) 72%)", opacity: 0.5 }} />

        {/* glossy 3D spheres + ring */}
        <div style={{ position: "absolute", width: 230, height: 230, borderRadius: 999, left: 70, top: 1010, background: `radial-gradient(circle at 34% 28%, #ffffff 0%, ${c} 30%, ${b} 70%, rgba(0,0,0,.45) 100%)`, boxShadow: "0 40px 60px -20px rgba(0,0,0,.45)" }} />
        <div style={{ position: "absolute", width: 120, height: 120, borderRadius: 999, left: 360, top: 1150, background: `radial-gradient(circle at 34% 28%, #ffffff 0%, ${a} 34%, ${b} 75%, rgba(0,0,0,.4) 100%)`, boxShadow: "0 30px 40px -16px rgba(0,0,0,.4)" }} />
        <div style={{ position: "absolute", width: 360, height: 360, borderRadius: 999, right: -60, top: 930, border: "34px solid rgba(255,255,255,.28)" }} />
        {/* top bar */}
        <div style={{ display: "flex", alignItems: "center", gap: 18, padding: "64px 70px 0" }}>
          <div style={{ width: 74, height: 74, borderRadius: 999, display: "flex", alignItems: "center", justifyContent: "center", background: "radial-gradient(circle at 35% 30%, #fff 0%, #ececec 32%, #a0a0a0 72%, #5e5e5e 100%)", boxShadow: "0 12px 26px rgba(0,0,0,.35)", fontFamily: "Mono", fontSize: 27, color: "#111" }}>&gt;_</div>
          <div style={{ fontFamily: "Black", fontSize: 40, color: "#fff", letterSpacing: -1.5 }}>git.mate</div>
          <div style={{ marginLeft: "auto", display: "flex", padding: "12px 24px", borderRadius: 999, background: "rgba(0,0,0,.28)", color: "#fff", fontSize: 28 }}>{r.category || "Open source"}</div>
        </div>

        {/* tilted 3D app window */}
        <div style={{ display: "flex", justifyContent: "center", marginTop: 120 }}>
          <div style={{ width: 920, display: "flex", flexDirection: "column", borderRadius: 40, background: "#0d0d10", transform: `rotate(${tilt}deg)`, boxShadow: "0 60px 90px -30px rgba(0,0,0,.65), 0 0 0 2px rgba(255,255,255,.12)", overflow: "hidden" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "24px 30px", background: "#18181c" }}>
              <div style={{ width: 20, height: 20, borderRadius: 99, background: "#ff5f57" }} />
              <div style={{ width: 20, height: 20, borderRadius: 99, background: "#febc2e" }} />
              <div style={{ width: 20, height: 20, borderRadius: 99, background: "#28c840" }} />
              <div style={{ marginLeft: 20, fontFamily: "Mono", fontSize: 24, color: "#8b8b93" }}>{cut(r.repo || "", 34)}</div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", padding: "40px 44px 48px", gap: 22 }}>
              <div style={{ fontFamily: "Black", fontSize: name.length > 11 ? 92 : 118, lineHeight: 1, letterSpacing: -4, backgroundImage: `linear-gradient(90deg, ${c}, ${b})`, backgroundClip: "text", color: "transparent" }}>{name}</div>
              {feats.map((f, i) => (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 31, color: "#e9e9ee" }}>
                  <div style={{ width: 40, height: 40, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", background: [a, b, c][i % 3], color: "#111", fontFamily: "Mono", fontSize: 22 }}>{i + 1}</div>
                  <div style={{ display: "flex", flex: 1 }}>{f}</div>
                </div>
              ))}
              <div style={{ display: "flex", gap: 16, marginTop: 10 }}>
                <div style={{ display: "flex", padding: "12px 22px", borderRadius: 16, background: "#1d1d22", color: "#fff", fontFamily: "Mono", fontSize: 26 }}>★ {k(r.gh?.stars)}</div>
                {(r.platforms || []).slice(0, 3).map((p) => <div key={p} style={{ display: "flex", padding: "12px 22px", borderRadius: 16, background: "#1d1d22", color: "#bdbdc6", fontSize: 26 }}>{p}</div>)}
              </div>
            </div>
          </div>
        </div>
      </div>
    ),
    {
      width: 1080, height: 1350,
      fonts: [{ name: "Black", data: black, weight: 900 }, { name: "Semi", data: semi, weight: 600 }, { name: "Mono", data: mono, weight: 700 }],
      headers: HEAD,
    },
  );
  });
}

// Instagram-highlight style round cover for "Fresh from the reels": slug colors, glossy ring,
// the app's icon (or the GitHub owner's avatar) as a big rounded tile, initials when there is none.
async function pic(url?: string): Promise<string | null> {
  if (!url) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    const type = res.headers.get("content-type") || "";
    if (!res.ok || !/image\/(png|jpe?g|gif|webp)/.test(type)) return null;
    return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
  } catch { return null; }
}
async function highlight({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const r = await findRepo(slug.replace(/\.png$/, ""));
  if (!r) return new Response("not found", { status: 404 });
  return savedImage("hl", r.slug, [r.name, r.icon, r.gh?.avatar], async () => {
  const [a, b, c] = PAL[hash(r.slug) % PAL.length];
  const img = (await pic(r.icon)) || (await pic(r.gh?.avatar));
  const ini = (r.name || r.slug).replace(/[^A-Za-z0-9 ]/g, " ").trim().split(/\s+|(?=[A-Z][a-z])/).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "G";
  const black = await font("InterDisplay-Black.otf");
  return new ImageResponse(
    (
      <div style={{ width: 320, height: 320, display: "flex", alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden", background: `linear-gradient(140deg, ${a} 0%, ${b} 55%, ${c} 100%)` }}>
        <div style={{ position: "absolute", width: 260, height: 260, borderRadius: 999, left: -90, top: -90, background: `radial-gradient(circle, ${c} 0%, transparent 70%)`, opacity: 0.8 }} />
        <div style={{ position: "absolute", width: 150, height: 150, borderRadius: 999, right: -30, bottom: -20, background: "radial-gradient(circle at 34% 28%, #ffffff 0%, rgba(255,255,255,.35) 40%, rgba(255,255,255,0) 72%)" }} />
        <div style={{ width: 176, height: 176, borderRadius: 48, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", background: img ? "#fff" : "#0d0d10", transform: "rotate(-6deg)", boxShadow: "0 26px 40px -14px rgba(0,0,0,.6), 0 0 0 6px rgba(255,255,255,.35)" }}>
          {img
            ? <img src={img} width={176} height={176} style={{ objectFit: "cover" }} />
            : <div style={{ fontFamily: "Black", fontSize: ini.length > 1 ? 86 : 104, letterSpacing: -4, backgroundImage: `linear-gradient(90deg, ${c}, ${b})`, backgroundClip: "text", color: "transparent" }}>{ini}</div>}
        </div>
      </div>
    ),
    // a picture that failed to load this time is not saved, so it is tried again next time
    { width: 320, height: 320, fonts: [{ name: "Black", data: black, weight: 900 }], headers: { ...HEAD, ...(!img && (r.icon || r.gh?.avatar) ? { "x-skip-save": "1" } : {}) } },
  );
  });
}
