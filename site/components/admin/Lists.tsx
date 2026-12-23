"use client";
import { useState } from "react";
import type { Collection } from "@/lib/types";
import { ago } from "@/lib/format";
import { Icon } from "../ui";
import { Box, Head, Nothing, plural, post, thumb, type Shared } from "./kit";

export function Waitlist({ d, flash }: Shared) {
  const [q, setQ] = useState(""); const [max, setMax] = useState(100);
  const list = d.waitlist.filter(([e]) => e.toLowerCase().includes(q.trim().toLowerCase()));
  const csv = "email,joined\n" + d.waitlist.map(([e, t]) => `${e},${t}`).join("\n");
  const copy = () => navigator.clipboard.writeText(csv).then(() => flash(`${d.waitlist.length} emails copied`), () => flash("Could not copy"));
  return (
    <>
      <Head title="Waitlist" sub={plural(d.waitlist.length, "email")}>{d.waitlist.length > 0 && <button className="ad-btn" onClick={copy}><Icon n="copy" s={16} /> Copy all</button>}</Head>
      {!d.waitlist.length ? <Nothing icon="inbox" title="No emails yet" /> : <>
        <div className="ad-tools"><label className="ad-search"><Icon n="search" s={17} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search emails" aria-label="Search emails" /></label></div>
        <div className="ad-box ad-emails">{list.slice(0, max).map(([e, t]) => <p key={e}><span>{e}</span><small>{ago(t)}</small></p>)}{!list.length && <p>No email matches.</p>}</div>
        {list.length > max && <button className="ad-btn ad-more" onClick={() => setMax(max + 100)}>Show more ({list.length - max} left)</button>}
      </>}
    </>
  );
}

export function Collections({ d, reload, flash, ask, setDirty }: Shared & { setDirty: (v: boolean) => void }) {
  const [c, setC] = useState<Collection[]>(d.collections); const [open, setOpen] = useState(-1); const [q, setQ] = useState("");
  const [changed, setChanged] = useState(false); const [busy, setBusy] = useState(false);
  const put = (n: Collection[]) => { setC(n); setChanged(true); setDirty(true); };
  const up = (i: number, p: Partial<Collection>) => put(c.map((x, n) => (n === i ? { ...x, ...p } : x)));
  const bySlug = new Map(d.repos.map((r) => [r.slug, r])), live = d.repos.filter((r) => r.status === "live");
  const add = () => { put([...c, { id: "", title: "", blurb: "", slugs: [] }]); setOpen(c.length); setQ(""); };
  const remove = async (i: number) => { if (await ask({ title: `Remove “${c[i].title || "this collection"}”?`, text: "The repos stay on the site. It is removed after you press Save.", yes: "Remove", danger: true })) { put(c.filter((_, n) => n !== i)); setOpen(-1); } };
  async function save() {
    if (c.some((x) => !x.title.trim())) { flash("Every collection needs a title"); return; }
    setBusy(true);
    try { const j = await post("/api/admin/collections", { collections: c }); setC(j.collections); setChanged(false); setDirty(false); setOpen(-1); flash("Collections saved"); await reload(); } catch (e: any) { flash(e.message); }
    setBusy(false);
  }
  return (
    <>
      <Head title="Collections" sub="Hand-made groups of repos on the site"><button className="ad-btn" onClick={add}><Icon n="plus" s={16} /> New</button></Head>
      {!c.length && <Nothing icon="list" title="No collections yet"><p>Group repos by theme, like “Replace Windows defaults”.</p></Nothing>}
      <div className="ad-colls">{c.map((x, i) => {
        const words = q.trim().toLowerCase();
        return (
          <Box key={i}>
            <button className="ad-coll" aria-expanded={open === i} onClick={() => { setOpen(open === i ? -1 : i); setQ(""); }}>
              <span className="ad-stack">{x.slugs.slice(0, 3).map((s) => { const r = bySlug.get(s); return <i key={s}>{r && thumb(r) && <img src={thumb(r)} alt="" loading="lazy" />}</i>; })}</span>
              <span><b>{x.title || "New collection"}</b><small>{plural(x.slugs.length, "repo")}{x.blurb && ` · ${x.blurb}`}</small></span><Icon n="arr" s={16} />
            </button>
            {open === i && <div className="ad-collb">
              <label className="ad-f"><b>Title</b><input value={x.title} onChange={(e) => up(i, { title: e.target.value })} placeholder="Replace Windows defaults" autoFocus={!x.title} /></label>
              <label className="ad-f"><b>Short line</b><input value={x.blurb} onChange={(e) => up(i, { blurb: e.target.value })} /></label>
              <div className="ad-f"><b>In this collection</b><div className="ad-picks">{x.slugs.map((s) => <button key={s} aria-pressed="true" onClick={() => up(i, { slugs: x.slugs.filter((y) => y !== s) })} aria-label={`Remove ${bySlug.get(s)?.name || s}`}>{bySlug.get(s)?.name || s} <Icon n="x" s={12} /></button>)}{!x.slugs.length && <small>Pick repos below</small>}</div></div>
              <label className="ad-search"><Icon n="search" s={17} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a repo to add" aria-label="Find a repo to add" /></label>
              <div className="ad-picks">{live.filter((r) => !x.slugs.includes(r.slug) && (!words || r.name.toLowerCase().includes(words))).slice(0, 18).map((r) => <button key={r.slug} aria-pressed="false" onClick={() => up(i, { slugs: [...x.slugs, r.slug] })}><Icon n="plus" s={12} /> {r.name}</button>)}</div>
              <button className="ad-link bad" onClick={() => remove(i)}>Remove collection</button>
            </div>}
          </Box>
        );
      })}</div>
      {changed && <div className="ad-save"><span>You have unsaved changes</span><button className="ad-btn main" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save"}</button></div>}
    </>
  );
}
