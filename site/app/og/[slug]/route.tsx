// Link preview for a listing (1200x630, what Google Discover, WhatsApp, X, LinkedIn show).
// Same colorful git.mate palette as /cv/<slug>: name + hook + real numbers on the left, the app's screenshot in a tilted window on the right.
import { ImageResponse } from "next/og";
import { readFile } from "fs/promises";
import { join } from "path";
import { findRepo, withCover } from "@/lib/site";
import { k } from "@/lib/format";
import { repoTitle } from "@/lib/seo";
import { SITE } from "@/lib/url";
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

// screenshot as data URL (png/jpeg only, the renderer can't read webp/gif/svg), null if it can't be used
async function pic(u?: string) {
  if (!u || /\.(gif|svg|mp4|webm|mov)(\?|#|$)/i.test(u)) return null;
  try {
    const res = await fetch(u.startsWith("/") ? SITE + u : u, { signal: AbortSignal.timeout(6000) });
    const type = res.headers.get("content-type") || "";
    if (!res.ok || !/image\/(png|jpe?g)/.test(type)) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    return buf.length > 6e6 ? null : `data:${type};base64,${buf.toString("base64")}`;
  } catch { return null; }
}

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const found = await findRepo((await params).slug.replace(/\.png$/, ""));
    if (!found) return new Response("not found", { status: 404 });
    const r = withCover(found);
    const facts = [r.name, repoTitle(r), r.cover, r.images.slice(0, 3), k(r.gh?.stars), r.platforms];
    return await savedImage("og", r.slug, facts, async () => {
    const [a, b, c] = PAL[hash(r.slug) % PAL.length];
    const shot = (await pic(r.cover)) || (await pic(r.images.find((u) => u !== r.cover))) || (await pic(`/cv/${r.slug}`));
    const title = repoTitle(r).replace(/ \| Free & open source$/, "");
    const name = cut(r.name || r.slug, 22);
    const line = cut(title.toLowerCase().startsWith((r.name || "").toLowerCase() + ":") ? title.slice(r.name.length + 1).trim() : title, 70);
    const facts = [r.gh?.stars ? `★ ${k(r.gh.stars)}` : "", r.platforms.slice(0, 3).join(" · "), "Free & open source"].filter(Boolean);
    const [black, semi, mono] = await Promise.all([font("InterDisplay-Black.otf"), font("Inter-SemiBold.otf"), font("JetBrainsMono-Bold.ttf")]);
    return new ImageResponse(
      (
        <div style={{ width: 1200, height: 630, display: "flex", position: "relative", overflow: "hidden", background: `linear-gradient(140deg, ${a} 0%, ${b} 55%, ${c} 100%)`, fontFamily: "Semi" }}>
          <div style={{ position: "absolute", width: 620, height: 620, borderRadius: 999, left: -220, top: -260, background: `radial-gradient(circle, ${c} 0%, transparent 68%)`, opacity: 0.75 }} />
          <div style={{ position: "absolute", width: 240, height: 240, borderRadius: 999, left: 470, top: 470, background: `radial-gradient(circle at 34% 28%, #ffffff 0%, ${c} 30%, ${b} 70%, rgba(0,0,0,.45) 100%)`, boxShadow: "0 30px 50px -20px rgba(0,0,0,.45)" }} />
          {/* left: text */}
          <div style={{ display: "flex", flexDirection: "column", width: 640, padding: "56px 0 0 64px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <div style={{ width: 56, height: 56, borderRadius: 999, display: "flex", alignItems: "center", justifyContent: "center", background: "radial-gradient(circle at 35% 30%, #fff 0%, #ececec 32%, #a0a0a0 72%, #5e5e5e 100%)", boxShadow: "0 10px 22px rgba(0,0,0,.3)", fontFamily: "Mono", fontSize: 21, color: "#111" }}>&gt;_</div>
              <div style={{ fontFamily: "Mono", fontSize: 28, color: "#111" }}>git.mate</div>
            </div>
            <div style={{ fontFamily: "Black", fontSize: name.length > 14 ? 76 : 96, lineHeight: 1, letterSpacing: -3, color: "#0b0b0d", marginTop: 46 }}>{name}</div>
            <div style={{ fontSize: 36, lineHeight: 1.2, color: "#151518", marginTop: 20, display: "flex" }}>{line}</div>
            <div style={{ display: "flex", gap: 12, marginTop: 30, flexWrap: "wrap" }}>
              {facts.map((f) => <div key={f} style={{ display: "flex", fontFamily: "Mono", fontSize: 22, color: "#fff", background: "rgba(10,10,12,.86)", padding: "10px 18px", borderRadius: 999 }}>{f}</div>)}
            </div>
          </div>
          {/* right: tilted app window with the real screenshot */}
          <div style={{ position: "absolute", right: -40, top: 70, width: 560, height: 520, display: "flex", flexDirection: "column", borderRadius: 26, overflow: "hidden", background: "#0d0d10", transform: "rotate(5deg)", boxShadow: "0 40px 80px -24px rgba(0,0,0,.6), 0 0 0 8px rgba(255,255,255,.35)" }}>
            <div style={{ display: "flex", gap: 10, padding: "16px 18px", background: "#18181c" }}>
              <div style={{ width: 16, height: 16, borderRadius: 99, background: "#ff5f57" }} />
              <div style={{ width: 16, height: 16, borderRadius: 99, background: "#febc2e" }} />
              <div style={{ width: 16, height: 16, borderRadius: 99, background: "#28c840" }} />
            </div>
            {shot
              ? <img src={shot} width={560} height={472} style={{ objectFit: "cover", objectPosition: "top" }} />
              : <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "Black", fontSize: 120, color: c }}>{(r.name || "G")[0]}</div>}
          </div>
        </div>
      ),
      // no screenshot this time (slow or failed download): not saved, so it is tried again next time
      { width: 1200, height: 630, fonts: [{ name: "Black", data: black, weight: 900 }, { name: "Semi", data: semi, weight: 600 }, { name: "Mono", data: mono, weight: 700 }], headers: shot ? HEAD : { ...HEAD, "x-skip-save": "1" } },
    );
    });
  } catch (e) {
    return new Response("og error: " + String(e).slice(0, 300), { status: 500 });
  }
}
