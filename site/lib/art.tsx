// The git.mate artwork: a listing's cover (1080x1350) and its link preview (1200x630).
// Drawn ahead of time by scripts/sync.ts (GitHub Actions, never on Vercel), saved in Blob,
// and only shown by the site as plain image files.
import * as React from "react"; // the sync script runs this file outside Next (classic JSX)
import { ImageResponse } from "next/og";
import { readFile } from "fs/promises";
import { join } from "path";
import { k } from "./format";
import { palette, slugHash } from "./palette";
import { repoTitle } from "./seo";
import type { Repo } from "./types";

const font = (f: string) => readFile(join(process.cwd(), "lib", "fonts", f));
const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);
async function fonts() {
  const [black, semi, mono] = await Promise.all([font("InterDisplay-Black.otf"), font("Inter-SemiBold.otf"), font("JetBrainsMono-Bold.ttf")]);
  return [{ name: "Black", data: black, weight: 900 as const }, { name: "Semi", data: semi, weight: 600 as const }, { name: "Mono", data: mono, weight: 700 as const }];
}
const png = async (res: ImageResponse) => Buffer.from(await res.arrayBuffer());

// everything a drawing depends on: when this changes, the picture is drawn again
export const coverFacts = (r: Repo) => [r.name, r.repo, r.category, r.features, r.about, r.hook, k(r.gh?.stars), r.platforms];
export const ogFacts = (r: Repo, shotUrl: string) => [r.name, repoTitle(r), shotUrl, k(r.gh?.stars), r.platforms];

export async function drawCover(r: Repo): Promise<Buffer> {
  const [a, b, c] = palette(r.slug);
  const tilt = slugHash(r.slug + "t") % 2 ? -7 : 6;
  const feats = ((r.features || []).length ? r.features : [r.about || r.hook || ""]).filter(Boolean).slice(0, 3).map((f) => cut(f, 40));
  const name = cut(r.name || r.slug, 18);
  return png(new ImageResponse(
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
    { width: 1080, height: 1350, fonts: await fonts() },
  ));
}

// shot: the screenshot for the right-hand window as a data URL (png/jpeg), or null
export async function drawOg(r: Repo, shot: string | null): Promise<Buffer> {
  const [a, b, c] = palette(r.slug);
  const title = repoTitle(r).replace(/ \| Free & open source$/, "");
  const name = cut(r.name || r.slug, 22);
  const line = cut(title.toLowerCase().startsWith((r.name || "").toLowerCase() + ":") ? title.slice(r.name.length + 1).trim() : title, 70);
  const facts = [r.gh?.stars ? `★ ${k(r.gh.stars)}` : "", r.platforms.slice(0, 3).join(" · "), "Free & open source"].filter(Boolean);
  return png(new ImageResponse(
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
    { width: 1200, height: 630, fonts: await fonts() },
  ));
}
