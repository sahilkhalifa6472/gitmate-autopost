"use client";
import { useState } from "react";
import type { Repo } from "@/lib/types";
import { ago, k } from "@/lib/format";
import { Icon } from "../ui";
import { Filters, Head, Nothing, plural, post, LABEL, REPO_TONE, Tag, thumb, type Shared } from "./kit";

type F = "all" | Repo["status"] | "featured";
const SORT: Record<string, [string, (a: Repo, b: Repo) => number]> = {
  new: ["Newest first", (a, b) => b.addedAt.localeCompare(a.addedAt)],
  stars: ["Most stars", (a, b) => (b.gh?.stars || 0) - (a.gh?.stars || 0)],
  name: ["Name A-Z", (a, b) => a.name.localeCompare(b.name)],
  sync: ["Oldest sync first", (a, b) => (a.ghAt || "").localeCompare(b.ghAt || "")],
};
const STEP = 40;

export default function Listings({ d, reload, flash, go, onEdit }: Shared & { onEdit: (r: Repo) => void }) {
  const [f, setF] = useState<F>("all"); const [q, setQ] = useState(""); const [sort, setSort] = useState("new"); const [max, setMax] = useState(STEP);
  const [busy, setBusy] = useState(""); const [imp, setImp] = useState(""); const [adding, setAdding] = useState(false);
  const left = d.reelsPending || 0;

  async function importAll() {
    let total = 0; setAdding(true);
    for (let i = 0; i < 40; i++) {
      setImp(`${total} added so far, keep this page open…`);
      let j: any; try { j = await post("/api/admin/reels", {}); } catch (e: any) { setImp(e.message); break; }
      total += j.added;
      if (j.errors?.some((x: string) => /403|429|rate/i.test(x))) { setImp(`${total} added. GitHub's hourly limit is reached, press again in an hour.`); break; }
      if (!j.pending || (!j.added && !j.errors?.length)) { setImp(`Done, ${plural(total, "new listing")}.`); break; }
    }
    setAdding(false); reload();
  }
  async function sync(r: Repo) {
    setBusy(r.slug);
    try { await post("/api/admin/refresh", { slug: r.slug }); flash(`${r.name}: GitHub numbers updated`); await reload(); } catch (e: any) { flash(e.message); }
    setBusy("");
  }
  async function seed() { try { const j = await post("/api/admin/seed", {}); flash(`Imported ${j.added} repos`); reload(); } catch (e: any) { flash(e.message); } }

  const is = (r: Repo, x: F) => x === "all" || r.status === x || (x === "featured" && r.featured);
  const n = (x: F) => d.repos.filter((r) => is(r, x)).length;
  const words = q.trim().toLowerCase();
  const list = d.repos.filter((r) => is(r, f) && (!words || `${r.name} ${r.repo} ${r.hook} ${r.category}`.toLowerCase().includes(words))).sort(SORT[sort][1]);
  return (
    <>
      <Head title="Listings" sub={`${n("live")} live on the site`}><button className="ad-btn main hide-ph" onClick={() => go("add")}><Icon n="plus" s={16} /> Add repo</button></Head>
      {!d.githubToken && <p className="ad-note">GitHub allows 60 lookups an hour from here, so syncing many repos at once can stop for a while.</p>}
      {(left > 0 || imp) && <div className="ad-call"><span><b>{left > 0 ? `${plural(left, "posted reel")} not on the site yet` : "Reels are on the site"}</b><small>{imp || "Each one becomes a live listing with GitHub numbers, screenshots and the reel."}</small></span>{left > 0 && <button className="ad-btn" disabled={adding} onClick={importAll}>{adding ? "Adding…" : "Add them"}</button>}</div>}
      {!d.repos.length ? <Nothing icon="grid" title="No listings yet"><p>Start with the 14 repos that already have reels, or add one from its GitHub link.</p><button className="ad-btn main" onClick={seed}>Import starter repos</button></Nothing> : <>
        <div className="ad-tools">
          <label className="ad-search"><Icon n="search" s={17} /><input value={q} onChange={(e) => { setQ(e.target.value); setMax(STEP); }} placeholder="Search name, owner or category" aria-label="Search listings" /></label>
          <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">{Object.entries(SORT).map(([v, [l]]) => <option key={v} value={v}>{l}</option>)}</select>
        </div>
        <Filters label="Show" on={f} set={(x) => { setF(x); setMax(STEP); }} items={[["all", "All", n("all")], ["live", "Live", n("live")], ["draft", "Drafts", n("draft")], ["hidden", "Hidden", n("hidden")], ["featured", "Featured", n("featured")]]} />
        <div className="ad-table">
          <div className="ad-th" aria-hidden="true"><span>Repo</span><span>Status</span><span>Stars</span><span>Reel views</span><span>Synced</span><span /></div>
          {list.slice(0, max).map((r) => (
            <div key={r.slug} className="ad-tr">
              <button className="ad-main-c" onClick={() => onEdit(r)} aria-label={`Edit ${r.name}`}>
                <span className="ad-im">{thumb(r) && <img src={thumb(r)} alt="" loading="lazy" />}</span>
                <span className="ad-tx"><b>{r.name}{r.featured && <Icon n="star" s={13} />}</b><small>{r.hook || "No hook yet"}</small></span>
              </button>
              <span className="c-st"><Tag tone={REPO_TONE[r.status]}>{LABEL[r.status]}</Tag></span>
              <span className="c-n"><i>★ </i>{k(r.gh?.stars)}</span>
              <span className="c-n c-v">{r.reelViews || "—"}</span>
              <span className="c-n c-s">{ago(r.ghAt) || "never"}</span>
              <span className="c-a">
                <button className="ad-ic" title="Update GitHub numbers" aria-label={`Sync ${r.name}`} disabled={!!busy} onClick={() => sync(r)}><Icon n="sync" s={16} /></button>
                <a className="ad-ic" title="Open the page" aria-label={`Open ${r.name}`} href={`/r/${r.slug}`} target="_blank" rel="noreferrer"><Icon n="ext" s={16} /></a>
              </span>
            </div>
          ))}
        </div>
        {!list.length && <Nothing icon="search" title="Nothing found"><button className="ad-btn" onClick={() => { setQ(""); setF("all"); }}>Clear search and filter</button></Nothing>}
        {list.length > max && <button className="ad-btn ad-more" onClick={() => setMax(max + STEP)}>Show more ({list.length - max} left)</button>}
      </>}
    </>
  );
}
