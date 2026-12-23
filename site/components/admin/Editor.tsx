"use client";
// Add a repo from its GitHub link, or edit a listing. Preview stays next to the form, save bar stays on screen.
import { useState } from "react";
import type { Repo } from "@/lib/types";
import { CATEGORIES, PLATFORMS } from "@/lib/types";
import { EASE, k } from "@/lib/format";
import { PRESETS } from "@/lib/tpl";
import { Card, Icon } from "../ui";
import { Box, Head, LABEL, post, REPO_TONE, Switch, Tag, type Shared } from "./kit";

export default function Editor({ d, init, reload, flash, go, ask, setDirty }: Shared & { init: Repo | null; setDirty: (v: boolean) => void }) {
  const [r, setR] = useState<Repo | null>(init); const [oldSlug, setOldSlug] = useState(init?.slug || "");
  const [link, setLink] = useState(init ? "https://github.com/" + init.repo : ""); const [img, setImg] = useState("");
  const [busy, setBusy] = useState(""); const [err, setErr] = useState("");
  const templates = [...PRESETS, ...(d.templates || [])];
  const set = (p: Partial<Repo>) => { setDirty(true); setR((x) => (x ? { ...x, ...p } : x)); };
  const setC = (f: string, v: string | number) => { setDirty(true); setR((x) => (x ? { ...x, compare: { a: "", av: "", b: x.name, bv: "", pct: 50, note: "", ...x.compare, [f]: v } } : x)); };
  const run = async (what: string, f: () => Promise<void>) => { setBusy(what); setErr(""); try { await f(); } catch (e: any) { setErr(e.message); flash(e.message); } setBusy(""); };

  const fetchIt = () => run("fetch", async () => {
    const j = await post("/api/admin/repo", { action: "draft", link });
    setR(j.repo); setOldSlug(j.existing ? j.repo.slug : ""); setDirty(true);
    if (j.existing) flash(`${j.repo.name} is already listed, you are editing it`);
  });
  const save = (status: Repo["status"], done: string) => r && run("save", async () => {
    const j = await post("/api/admin/repo", { action: "save", repo: { ...r, status }, oldSlug });
    setR(j.repo); setOldSlug(j.repo.slug); setDirty(false); flash(`${j.repo.name} ${done}`); await reload();
  });
  const remove = async () => {
    if (!r || !(await ask({ title: `Delete ${r.name}?`, text: "The page disappears from the site and this can't be undone. To take it down for a while, use Hide.", yes: "Delete", danger: true }))) return;
    run("delete", async () => { await post("/api/admin/repo", { action: "delete", slug: oldSlug }); setDirty(false); flash(`${r.name} deleted`); await reload(); go("listings"); });
  };
  const addImg = () => { if (r && /^https:\/\//.test(img)) { set({ images: [...r.images, img], cover: r.cover || img }); setImg(""); } else flash("The image link must start with https://"); };
  const dropImg = (u: string) => { if (r) { const images = r.images.filter((x) => x !== u); set({ images, cover: r.cover === u ? images[0] || "" : r.cover }); } };

  if (!r) return (
    <>
      <Head title="Add a repo" sub="Paste the GitHub link, the rest is filled in for you" back={() => go("listings")} />
      <Box>
        <form className="ad-fetch" onSubmit={(e) => { e.preventDefault(); if (link && !busy) fetchIt(); }}>
          <label className="ad-f"><b>GitHub link</b><input value={link} onChange={(e) => setLink(e.target.value)} placeholder="github.com/owner/repo" autoFocus autoCapitalize="off" inputMode="url" /></label>
          <button className="ad-btn main" disabled={!!busy || !link}>{busy ? "Reading GitHub…" : "Get details"}</button>
        </form>
        {err && <p className="ad-note bad">{err}</p>}
        <ol className="ad-steps"><li>We read stars, screenshots and features from GitHub.</li><li>You write one short hook and check the text.</li><li>Publish. The page is on the site right away.</li></ol>
      </Box>
    </>
  );
  const live = r.status === "live";
  return (
    <>
      <Head title={r.name || "New listing"} back={() => go("listings")} sub={<><Tag tone={oldSlug ? REPO_TONE[r.status] : "new"}>{oldSlug ? LABEL[r.status] : "Not saved yet"}</Tag> {r.repo} · ★ {k(r.gh?.stars)}</>}>
        {live && oldSlug && <a className="ad-btn ph-ic" href={`/r/${oldSlug}`} target="_blank" rel="noreferrer" aria-label="Open page"><Icon n="ext" s={16} /><span>Open page</span></a>}
      </Head>
      <div className="ad-edit">
        <div>
          <Box title="Card text" hint="What people see first">
            <label className="ad-f"><b>Hook</b><small>Short, like the reel hook</small><input value={r.hook} onChange={(e) => set({ hook: e.target.value })} placeholder="AirDrop, on Windows" /></label>
            <label className="ad-f"><b>Name</b><input value={r.name} onChange={(e) => set({ name: e.target.value })} /></label>
            <label className="ad-f"><b>One-line description</b><textarea rows={2} value={r.about} onChange={(e) => set({ about: e.target.value })} /></label>
          </Box>
          <Box title="Screenshots" hint="Tap a picture to make it the cover">
            <div className="ad-imgs">{r.images.map((u, i) => <div key={u} className={r.cover === u ? "on" : ""}><button onClick={() => set({ cover: u })} aria-label={`Use picture ${i + 1} as cover`} aria-pressed={r.cover === u}><img src={r.thumbs?.[u] || u} alt="" loading="lazy" /></button>{r.cover === u && <em>Cover</em>}<button className="x" onClick={() => dropImg(u)} aria-label={`Remove picture ${i + 1}`}><Icon n="x" s={13} /></button></div>)}</div>
            <div className="ad-inline"><input value={img} onChange={(e) => setImg(e.target.value)} placeholder="Add picture: https://…" aria-label="Picture link" autoCapitalize="off" /><button className="ad-btn" disabled={!img} onClick={addImg}>Add</button></div>
          </Box>
          <Box title="Page text">
            <label className="ad-f"><b>The pain it fixes</b><small>Shown under “Why we picked it”</small><input value={r.problem} onChange={(e) => set({ problem: e.target.value })} placeholder="Why is Explorer still searching…" /></label>
            <label className="ad-f"><b>Features</b><small>One per line</small><textarea rows={6} value={r.features.join("\n")} onChange={(e) => set({ features: e.target.value.split("\n") })} onBlur={() => setR({ ...r, features: r.features.map((x) => x.trim()).filter(Boolean) })} /></label>
            <div className="ad-two">
              <label className="ad-f"><b>Category</b><select value={r.category} onChange={(e) => set({ category: e.target.value })}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
              <label className="ad-f"><b>How hard to install</b><select value={r.ease} onChange={(e) => set({ ease: +e.target.value })}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{EASE[n]}</option>)}</select></label>
            </div>
            <div className="ad-f"><b>Works on</b><div className="ad-picks">{PLATFORMS.map((p) => <button key={p} type="button" aria-pressed={r.platforms.includes(p)} onClick={() => set({ platforms: r.platforms.includes(p) ? r.platforms.filter((x) => x !== p) : [...r.platforms, p] })}>{p}</button>)}</div></div>
          </Box>
          <Box title="Reel">
            <div className="ad-two">
              <label className="ad-f"><b>Reel link</b><input value={r.reelUrl || ""} onChange={(e) => set({ reelUrl: e.target.value })} placeholder="https://instagram.com/reel/…" autoCapitalize="off" /></label>
              <label className="ad-f"><b>Reel views</b><input value={r.reelViews || ""} onChange={(e) => set({ reelViews: e.target.value })} placeholder="23.1k" /></label>
            </div>
          </Box>
          <Box title="Labels">
            <Switch title="Featured (paid)" hint="Badge, ring and top of the feed" on={r.featured} set={(v) => set({ featured: v })} />
            <Switch title="From our DMs" hint="Shows the DM label" on={r.fromDm} set={(v) => set({ fromDm: v })} />
          </Box>
          <details className="ad-box ad-det"><summary>More options<small>Address, icon, page design, compare bar</small></summary>
            <label className="ad-f"><b>Page address</b><small>gitmate.site/r/{r.slug}. Old links stop working if you change it</small><input value={r.slug} onChange={(e) => set({ slug: e.target.value })} autoCapitalize="off" /></label>
            <label className="ad-f"><b>App icon link</b><input value={r.icon || ""} onChange={(e) => set({ icon: e.target.value })} autoCapitalize="off" /></label>
            <div className="ad-two">{(["tplDesktop", "tplPhone"] as const).map((f) => <label key={f} className="ad-f"><b>Page design on {f === "tplPhone" ? "phones" : "PC"}</b><select value={r[f] || ""} onChange={(e) => set({ [f]: e.target.value || undefined })}><option value="">Same as the site</option>{templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>)}</div>
            <h3>Compare bar</h3>
            <div className="ad-two">
              <label className="ad-f"><b>Other app</b><input value={r.compare?.a || ""} onChange={(e) => setC("a", e.target.value)} placeholder="WinRAR / 7-Zip" /></label>
              <label className="ad-f"><b>Its number</b><input value={r.compare?.av || ""} onChange={(e) => setC("av", e.target.value)} placeholder="380 GB" /></label>
              <label className="ad-f"><b>This app</b><input value={r.compare?.b || ""} onChange={(e) => setC("b", e.target.value)} placeholder={r.name} /></label>
              <label className="ad-f"><b>Its number</b><input value={r.compare?.bv || ""} onChange={(e) => setC("bv", e.target.value)} placeholder="200 GB" /></label>
              <label className="ad-f"><b>Bar length of this app (%)</b><input type="number" min={1} max={100} value={r.compare?.pct || 50} onChange={(e) => setC("pct", +e.target.value)} /></label>
              <label className="ad-f"><b>Small note</b><input value={r.compare?.note || ""} onChange={(e) => setC("note", e.target.value)} placeholder="Free space for a 180 GB archive" /></label>
            </div>
          </details>
          {oldSlug && <button className="ad-link bad" disabled={!!busy} onClick={remove}>Delete this listing</button>}
        </div>
        <aside className="ad-prev"><small>Preview</small><div onClickCapture={(e) => e.preventDefault()}><Card r={{ ...r, hook: r.hook || "Your hook here" }} /></div>
          <p>{r.gh?.commits ?? 0} commits · {r.gh?.contributors ?? 0} contributors · {k(r.gh?.forks)} forks<br />License {r.gh?.license || "none"} · Release {r.gh?.version || "none"}</p></aside>
      </div>
      <div className="ad-save">
        <span>{err ? <b className="bad">{err}</b> : !r.hook ? "Write a hook to publish" : live ? "Changes show on the site after saving" : "Only you can see this until you publish"}</span>
        <button className="ad-btn" disabled={!!busy} onClick={() => (live && oldSlug ? save("hidden", "is hidden now") : save(oldSlug ? r.status : "draft", "saved"))}>{live && oldSlug ? "Hide" : r.status === "hidden" ? "Save" : "Save draft"}</button>
        <button className="ad-btn main" disabled={!!busy || !r.hook} onClick={() => save("live", live && oldSlug ? "saved" : "is live")}>{busy === "save" ? "Saving…" : live && oldSlug ? "Save" : "Publish"}</button>
      </div>
    </>
  );
}
