"use client";
import { useCallback, useEffect, useState } from "react";
import type { Collection, Order, Repo, Settings } from "@/lib/types";
import { CATEGORIES, PLATFORMS } from "@/lib/types";
import { ago, EASE, k } from "@/lib/format";
import { Card, Icon } from "./ui";
import TemplatesAdmin from "./TemplatesAdmin";
import { PRESETS, type Template } from "@/lib/tpl";

type Data = { repos: Repo[]; orders: Order[]; waitlist: [string, string][]; settings: Settings; collections: Collection[]; templates: Template[]; reelsPending?: number; paypal?: string; storeKind: string; githubToken: boolean };
const post = (u: string, b: unknown) => fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) }).then(async (r) => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "Failed"); return j; });
const toLocal = (iso: string) => { const d = new Date(iso); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); };

export default function Admin() {
  const [d, setD] = useState<Data | null>(null); const [tab, setTab] = useState("Listings"); const [msg, setMsg] = useState(""); const [more, setMore] = useState(false);
  const [edit, setEdit] = useState<Repo | null>(null); const [oldSlug, setOldSlug] = useState("");
  const load = useCallback(() => fetch("/api/admin/data").then((r) => r.json()).then(setD), []);
  useEffect(() => { load(); }, [load]);
  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(""), 4000); };
  if (!d) return <main className="sec">Loading…</main>;
  const TABS = ["Listings", "Add repo", "Templates", "Orders", "Waitlist", "Collections", "Settings"];
  const unpaid = d.orders.filter((o) => o.status === "unpaid").length, paid = d.orders.filter((o) => o.status === "paid").length;
  const openEdit = (r: Repo, isNew = false) => { setEdit(r); setOldSlug(isNew ? "" : r.slug); setTab("Add repo"); window.scrollTo({ top: 0 }); };
  const go = (t: string) => { setMore(false); if (t === "Add repo" && tab !== "Add repo") setEdit(null); setTab(t); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const logout = () => post("/api/logout", {}).then(() => (location.href = "/sahil-admin/login"));
  const MORE: [string, string][] = [["Waitlist", "inbox"], ["Collections", "list"], ["Settings", "gear"]];
  const BAR: [string, string, string][] = [["Listings", "grid", "Home"], ["Templates", "tpl", "Pages"], ["Add repo", "plus", "Add"], ["Orders", "cash", "Orders"], ["More", "more", "More"]];
  const onMore = MORE.some(([t]) => t === tab);
  return (
    <div className="adm wrap">
      <header className="nav anav"><a className="logo" href="/sahil-admin"><span className="bead">&gt;_</span><span className="adt"><b>{tab === "Listings" ? "admin" : tab}</b><small>{d.settings.mode === "live" ? "site is live" : "teaser mode"}</small></span></a><div className="nr" style={{ marginLeft: "auto", gap: 8 }}><a className="btn sm g ib" href="/explore" target="_blank" aria-label="View site"><Icon n="ext" s={16} /><span>View site</span></a><button className="btn sm g ib hide-m" onClick={logout}><Icon n="out" s={16} /><span>Log out</span></button></div></header>
      <main className="sec amain">
        {tab === "Listings" && <div className="kgrid kstrip">
          <div className="kp"><small><Icon n="grid" s={14} /> Live</small><b>{d.repos.filter((r) => r.status === "live").length}</b><em>{d.repos.filter((r) => r.status === "draft").length} drafts</em></div>
          <div className="kp" role="button" tabIndex={0} onClick={() => go("Orders")}><small><Icon n="cash" s={14} /> Orders</small><b>{d.orders.length}</b><em>{paid} to review · {unpaid} unpaid</em></div>
          <div className="kp" role="button" tabIndex={0} onClick={() => go("Waitlist")}><small><Icon n="inbox" s={14} /> Waitlist</small><b>{d.waitlist.length}</b><em>emails</em></div>
          <div className="kp"><small><Icon n="star" s={14} /> Revenue</small><b>${d.orders.filter((o) => ["paid", "approved", "live"].includes(o.status)).reduce((a, o) => a + o.amount, 0)}</b><em>{d.settings.mode === "live" ? "site is LIVE" : "teaser mode"}</em></div>
        </div>}
        {(d.storeKind !== "redis" || !d.githubToken) && tab === "Listings" && <p className="msg" style={{ marginTop: 12 }}>{d.storeKind !== "redis" && "No database connected: data is only saved locally. "}{!d.githubToken && "GITHUB_TOKEN not set: GitHub allows only 60 lookups an hour."}</p>}
        {msg && <p className="toast" role="status">{msg}</p>}
        <div className="tabsA" role="tablist">{TABS.map((t) => <button key={t} aria-pressed={tab === t} onClick={() => go(t)}>{t}{t === "Orders" && paid ? ` · ${paid}` : ""}</button>)}</div>
        {tab === "Listings" && <Listings d={d} onEdit={openEdit} flash={flash} reload={load} />}
        {tab === "Add repo" && <Editor key={edit?.slug || "new"} init={edit} oldSlug={oldSlug} onSaved={(r) => { flash(`Saved ${r.name}`); load(); setEdit(r); setOldSlug(r.slug); }} onDraft={(r) => { setEdit(r); setOldSlug(""); }} templates={[...PRESETS, ...(d.templates || [])]} />}
        {tab === "Templates" && <TemplatesAdmin settings={d.settings} custom={d.templates || []} repos={d.repos} reload={load} flash={flash} />}
        {tab === "Orders" && <Orders d={d} reload={load} flash={flash} />}
        {tab === "Waitlist" && <Waitlist d={d} />}
        {tab === "Collections" && <Cols d={d} reload={load} flash={flash} />}
        {tab === "Settings" && <Sets d={d} reload={load} flash={flash} />}
      </main>
      <nav className="atab" aria-label="Admin">{BAR.map(([t, ic, label]) => <button key={t} data-tab={t} className={(t === "More" ? more || onMore : tab === t) ? "on" : t === "Add repo" ? "plus" : ""} onClick={() => (t === "More" ? setMore(!more) : go(t))}><Icon n={ic} s={t === "Add repo" ? 22 : 20} /><span>{label}</span>{t === "Orders" && paid > 0 && <i className="dot">{paid}</i>}</button>)}</nav>
      {more && <div className="sheet-bg" onClick={() => setMore(false)}><div className="sheet" onClick={(e) => e.stopPropagation()}><i className="grab" />
        {MORE.map(([t, ic]) => <button key={t} className="srow" onClick={() => go(t)}><Icon n={ic} s={20} /><span>{t}</span><em>{t === "Waitlist" ? d.waitlist.length : t === "Collections" ? d.collections.length : ""}</em><Icon n="arr" s={16} /></button>)}
        <a className="srow" href="/explore" target="_blank"><Icon n="ext" s={20} /><span>View site</span><em /><Icon n="arr" s={16} /></a>
        <button className="srow" onClick={logout}><Icon n="out" s={20} /><span>Log out</span><em /><Icon n="arr" s={16} /></button>
      </div></div>}
    </div>
  );
}

function Listings({ d, onEdit, flash, reload }: { d: Data; onEdit: (r: Repo) => void; flash: (m: string) => void; reload: () => void }) {
  const [busy, setBusy] = useState("");
  const [f, setF] = useState("all"); const [q, setQ] = useState("");
  if (!d.repos.length) return <div className="panel"><h3>No listings yet</h3><p className="mut">Import the 14 repos we already made reels for, or add a new one from a GitHub link.</p><button className="btn" onClick={() => post("/api/admin/seed", {}).then((j) => { flash(`Imported ${j.added} repos`); reload(); })}>Import starter repos</button></div>;
  const [imp, setImp] = useState(""); const [left, setLeft] = useState(d.reelsPending || 0);
  async function importAll() {
    let total = 0;
    for (let i = 0; i < 40; i++) {
      setImp(`Adding listings from your reels… ${total} added`);
      let j: any; try { j = await post("/api/admin/reels", {}); } catch (e: any) { setImp(e.message); break; }
      total += j.added; setLeft(j.pending);
      if (j.errors?.some((x: string) => /403|429|rate/i.test(x))) { setImp(`${total} added. GitHub limit reached: add a GITHUB_TOKEN in Vercel, or press again in an hour.`); break; }
      if (!j.pending || (!j.added && !j.errors?.length)) { setImp(`Done: ${total} new listings from your reels.`); break; }
    }
    reload();
  }
  const list = d.repos.filter((r) => (f === "all" || r.status === f || (f === "featured" && r.featured)) && (!q || (r.name + r.repo + r.hook).toLowerCase().includes(q.toLowerCase())));
  return (
    <div>
      {(left > 0 || imp) && <div className="rimp"><span><b>{left > 0 ? `${left} posted reels are not on the site yet` : "Reels synced"}</b><small>{imp || "Each one becomes a live listing: GitHub numbers, screenshots, reel link and views, by @developer."}</small></span>{left > 0 && <button className="btn sm" disabled={/Adding/.test(imp)} onClick={importAll}>{/Adding/.test(imp) ? "Adding…" : "Add them"}</button>}</div>}
      <div className="lbar"><input className="lsearch" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${d.repos.length} listings`} aria-label="Search listings" /></div>
      <div className="chips lchips">{["all", "live", "draft", "hidden", "featured"].map((x) => <span key={x} role="button" tabIndex={0} className={f === x ? "on" : ""} onClick={() => setF(x)}>{x}</span>)}</div>
      <div className="lgrid">
      {list.map((r) => (
        <div key={r.slug} className="lrow">
          <button className="lim" onClick={() => onEdit(r)} aria-label={`Edit ${r.name}`}>{r.cover && <img src={r.cover} alt="" />}<span className={`pill ${r.status === "live" ? "k" : ""}`}>{r.status}</span></button>
          <div className="ltx" onClick={() => onEdit(r)}><b>{r.name} {r.featured && <span className="pill k">Featured</span>}</b><p>{r.hook}</p><small>★ {k(r.gh?.stars)} · {r.category} · synced {ago(r.ghAt)}</small></div>
          <div className="lact">
            <button className="btn sm g" aria-label={`Sync ${r.name}`} disabled={busy === r.slug} onClick={() => { setBusy(r.slug); post("/api/admin/refresh", { slug: r.slug }).then(() => { flash(`${r.name} synced`); reload(); }).catch((e) => flash(e.message)).finally(() => setBusy("")); }}><Icon n="sync" s={15} /></button>
            <a className="btn sm g" aria-label={`Open ${r.name}`} href={`/r/${r.slug}`} target="_blank"><Icon n="ext" s={15} /></a>
            <button className="btn sm" onClick={() => onEdit(r)}>Edit</button>
          </div>
        </div>
      ))}
      </div>
      {!list.length && <p className="mut">Nothing here.</p>}
    </div>
  );
}

function Editor({ init, oldSlug, onSaved, onDraft, templates }: { init: Repo | null; oldSlug: string; onSaved: (r: Repo) => void; onDraft: (r: Repo) => void; templates: Template[] }) {
  const [link, setLink] = useState(init ? "https://github.com/" + init.repo : ""); const [r, setR] = useState<Repo | null>(init);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [newImg, setNewImg] = useState("");
  const set = (p: Partial<Repo>) => setR((x) => (x ? { ...x, ...p } : x));
  const setC = (f: string, v: string | number) => setR((x) => (x ? { ...x, compare: { a: "", av: "", b: x.name, bv: "", pct: 50, note: "", ...x.compare, [f]: v } } : x));
  async function fetchIt() { setBusy(true); setErr(""); try { const j = await post("/api/admin/repo", { action: "draft", link }); onDraft(j.repo); setR(j.repo); } catch (e: any) { setErr(e.message); } setBusy(false); }
  async function save(status?: Repo["status"]) { if (!r) return; setBusy(true); setErr(""); try { const j = await post("/api/admin/repo", { action: "save", repo: { ...r, status: status || r.status }, oldSlug }); onSaved(j.repo); } catch (e: any) { setErr(e.message); } setBusy(false); }
  return (
    <div className="atwo">
      <div className="panel">
        <h3>{oldSlug ? "Edit listing" : "Add a repo"}</h3>
        <div className="fm"><label htmlFor="aUrl">GitHub link<div className="fetch"><input id="aUrl" value={link} onChange={(e) => setLink(e.target.value)} placeholder="github.com/owner/repo" /><button className="btn" disabled={busy || !link} onClick={fetchIt}>{busy && !r ? "…" : "Fetch"}</button></div></label></div>
        {err && <p className="msg err" style={{ marginTop: 10 }}>{err}</p>}
        {r && <>
          <div className="log" style={{ margin: "12px 0" }}><b>✓</b> {r.repo}<br /><b>✓</b> ★ {k(r.gh?.stars)} · {k(r.gh?.forks)} forks · {r.gh?.commits} commits · {r.gh?.contributors} contributors<br /><b>✓</b> {r.images.length} README images · {r.features.length} feature lines · license {r.gh?.license || "none"}<br /><b>✓</b> latest release {r.gh?.version || "none"}</div>
          <div className="fm">
            <label htmlFor="eName">Name<input id="eName" value={r.name} onChange={(e) => set({ name: e.target.value })} /></label>
            <label htmlFor="eSlug">Page address <small>gitmate.site/r/…</small><input id="eSlug" value={r.slug} onChange={(e) => set({ slug: e.target.value })} /></label>
            <label htmlFor="eHook">Hook on the card <small>short, like the reel hook</small><input id="eHook" value={r.hook} onChange={(e) => set({ hook: e.target.value })} placeholder="AirDrop, on Windows" /></label>
            <label htmlFor="eAbout">One-line description<textarea id="eAbout" rows={2} value={r.about} onChange={(e) => set({ about: e.target.value })} /></label>
            <label htmlFor="eProb">The pain it fixes <small>“Why we picked it”</small><input id="eProb" value={r.problem} onChange={(e) => set({ problem: e.target.value })} placeholder="Why is Explorer still searching…" /></label>
            <label htmlFor="eFeat">Features <small>one per line</small><textarea id="eFeat" rows={5} value={r.features.join("\n")} onChange={(e) => set({ features: e.target.value.split("\n").map((x) => x.trim()).filter(Boolean) })} /></label>
            <label htmlFor="eCat">Category<select id="eCat" value={r.category} onChange={(e) => set({ category: e.target.value })}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
            <div><b style={{ fontSize: 14 }}>Platforms</b><div className="chk" style={{ marginTop: 6 }}>{PLATFORMS.map((p) => <label key={p}><input type="checkbox" checked={r.platforms.includes(p)} onChange={(e) => set({ platforms: e.target.checked ? [...r.platforms, p] : r.platforms.filter((x) => x !== p) })} /> {p}</label>)}</div></div>
            <label htmlFor="eEase">Install difficulty<select id="eEase" value={r.ease} onChange={(e) => set({ ease: +e.target.value })}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} · {EASE[n]}</option>)}</select></label>
            <label htmlFor="eReel">Reel link<input id="eReel" value={r.reelUrl || ""} onChange={(e) => set({ reelUrl: e.target.value })} placeholder="https://instagram.com/reel/…" /></label>
            <label htmlFor="eViews">Reel views <small>optional, e.g. 23.1k</small><input id="eViews" value={r.reelViews || ""} onChange={(e) => set({ reelViews: e.target.value })} /></label>
            <label htmlFor="eIcon">App icon URL <small>optional</small><input id="eIcon" value={r.icon || ""} onChange={(e) => set({ icon: e.target.value })} /></label>
          </div>
          <div style={{ marginTop: 10 }}>
            <div className="tpl-two fm">
              <label htmlFor="eTd">Page template on PC<select id="eTd" value={r.tplDesktop || ""} onChange={(e) => set({ tplDesktop: e.target.value || undefined })}><option value="">Site default</option>{templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
              <label htmlFor="eTp">Page template on phone<select id="eTp" value={r.tplPhone || ""} onChange={(e) => set({ tplPhone: e.target.value || undefined })}><option value="">Site default</option>{templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
            </div>
            <details><summary style={{ fontWeight: 700, cursor: "pointer" }}>Compare bar (optional) <small className="mut">e.g. WinRAR 380 GB vs {r.name} 200 GB</small></summary>
              <div className="tpl-two fm" style={{ marginTop: 10 }}>
                <label htmlFor="cA">Other app<input id="cA" value={r.compare?.a || ""} onChange={(e) => setC("a", e.target.value)} placeholder="WinRAR / 7-Zip" /></label>
                <label htmlFor="cAv">Its number<input id="cAv" value={r.compare?.av || ""} onChange={(e) => setC("av", e.target.value)} placeholder="380 GB" /></label>
                <label htmlFor="cB">This app<input id="cB" value={r.compare?.b || ""} onChange={(e) => setC("b", e.target.value)} placeholder={r.name} /></label>
                <label htmlFor="cBv">Its number<input id="cBv" value={r.compare?.bv || ""} onChange={(e) => setC("bv", e.target.value)} placeholder="~200 GB" /></label>
                <label htmlFor="cP">Bar length of this app (%)<input id="cP" type="number" min={1} max={100} value={r.compare?.pct || 50} onChange={(e) => setC("pct", +e.target.value)} /></label>
                <label htmlFor="cN">Small note<input id="cN" value={r.compare?.note || ""} onChange={(e) => setC("note", e.target.value)} placeholder="Free space needed for a 180 GB archive" /></label>
              </div></details>
            <div className="toggle"><span><b>Featured (paid)</b><br /><small className="mut">Badge, ring and top of the feed</small></span><button className="sw" aria-pressed={r.featured} aria-label="Featured" onClick={() => set({ featured: !r.featured })} /></div>
            <div className="toggle"><span><b>From our DMs</b><br /><small className="mut">Shows the DM label</small></span><button className="sw" aria-pressed={r.fromDm} aria-label="From DMs" onClick={() => set({ fromDm: !r.fromDm })} /></div>
          </div>
          <div className="acts abar" style={{ marginTop: 12 }}><button className="btn" disabled={busy || !r.hook} onClick={() => save("live")}>{r.status === "live" ? "Save" : "Publish"}</button><button className="btn g" disabled={busy} onClick={() => save(r.status === "live" ? "hidden" : "draft")}>{r.status === "live" ? "Hide" : "Save draft"}</button>{oldSlug && <button className="btn g" disabled={busy} onClick={() => confirmDelete(r.slug, onSaved, r)}>Delete</button>}</div>
          {!r.hook && <small className="mut">Write a hook to publish.</small>}
        </>}
      </div>
      {r && <div>
        <h3>Card preview</h3><div style={{ maxWidth: 290 }}><Card r={{ ...r, hook: r.hook || "Your hook here" }} /></div>
        <h3 style={{ marginTop: 22 }}>Screenshots <small className="mut" style={{ fontWeight: 500 }}>tap one to make it the cover</small></h3>
        <div className="imgpick">{r.images.map((u) => <button key={u} aria-pressed={r.cover === u} onClick={() => set({ cover: u })}><img src={u} alt="" /></button>)}</div>
        <div className="chk" style={{ marginTop: 8 }}>{r.images.map((u, i) => <label key={u}><button className="btn sm g" onClick={() => set({ images: r.images.filter((x) => x !== u), cover: r.cover === u ? r.images.find((x) => x !== u) || "" : r.cover })}>Remove {i + 1}</button></label>)}</div>
        <div className="fetch" style={{ marginTop: 10 }}><input value={newImg} onChange={(e) => setNewImg(e.target.value)} placeholder="Add image URL" style={{ background: "var(--c)", border: "1.5px solid var(--l)", borderRadius: 14, padding: 12, fontSize: 16 }} /><button className="btn g" onClick={() => { if (/^https:\/\//.test(newImg)) { set({ images: [...r.images, newImg] }); setNewImg(""); } }}>Add</button></div>
      </div>}
    </div>
  );
}
function confirmDelete(slug: string, done: (r: Repo) => void, r: Repo) {
  if (!window.confirm("Delete this listing?")) return;
  post("/api/admin/repo", { action: "delete", slug }).then(() => location.reload());
}

function Orders({ d, reload, flash }: { d: Data; reload: () => void; flash: (m: string) => void }) {
  const [f, setF] = useState("open");
  const list = d.orders.filter((o) => f === "all" || (f === "open" ? ["unpaid", "paid", "approved"].includes(o.status) : o.status === f));
  const set = (id: string, status: string) => post("/api/admin/order", { id, status }).then(() => { flash(`${id} → ${status}`); reload(); }).catch((e) => flash(e.message));
  return (
    <div>
      <div className="chips" style={{ marginBottom: 12 }}>{["open", "unpaid", "paid", "approved", "live", "rejected", "all"].map((x) => <span key={x} role="button" tabIndex={0} className={f === x ? "on" : ""} onClick={() => setF(x)}>{x}</span>)}</div>
      {!list.length && <p className="mut">No orders here.</p>}
      <div className="tbl">{list.map((o) => (
        <div key={o.id} className="panel" style={{ padding: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}><b className="mono">{o.id}</b><span className={`pill ${o.status === "paid" ? "k" : ""}`}>{o.status} · ${o.amount}</span></div>
          {o.repos.map((r) => <div key={r.url} style={{ marginTop: 6 }}><a href={r.url} target="_blank" rel="noreferrer"><b>{r.name}</b></a> {r.free && <span className="pill">free</span>} <span className="mut mono" style={{ fontSize: 12 }}>★ {r.stars ?? "?"} · {r.url.replace("https://github.com/", "")}</span></div>)}
          <div className="mut" style={{ fontSize: 13, marginTop: 6 }}>{o.email}{o.ig && ` · @${o.ig.replace(/^@/, "")}`} · {ago(o.createdAt)}</div>
          {o.payRef && <p style={{ margin: "6px 0 0", fontSize: 14 }}>UPI reference: <b className="mono">{o.payRef}</b></p>}
          {o.note && <p style={{ margin: "6px 0 0", fontSize: 14 }}>“{o.note}”</p>}
          <div className="acts" style={{ marginTop: 10 }}>{o.status === "unpaid" && <button className="btn sm" onClick={() => set(o.id, "paid")}>Mark paid</button>}{o.status === "paid" && <button className="btn sm" onClick={() => set(o.id, "approved")}>Approve</button>}{o.status === "approved" && <button className="btn sm" onClick={() => set(o.id, "live")}>Mark live</button>}{!["rejected", "live"].includes(o.status) && <button className="btn sm g" onClick={() => set(o.id, "rejected")}>Reject / refund</button>}</div>
        </div>))}</div>
    </div>
  );
}

function Waitlist({ d }: { d: Data }) {
  const csv = "email,joined\n" + d.waitlist.map(([e, t]) => `${e},${t}`).join("\n");
  return <div className="panel"><div className="sh"><h3 style={{ margin: 0 }}>{d.waitlist.length} emails</h3><button className="btn sm" onClick={() => navigator.clipboard.writeText(csv)}><Icon n="copy" s={14} /> Copy CSV</button></div>
    <table><tbody>{d.waitlist.slice(0, 300).map(([e, t]) => <tr key={e}><td>{e}</td><td className="mut">{ago(t)}</td></tr>)}</tbody></table></div>;
}

function Cols({ d, reload, flash }: { d: Data; reload: () => void; flash: (m: string) => void }) {
  const [c, setC] = useState<Collection[]>(d.collections);
  const up = (i: number, p: Partial<Collection>) => setC(c.map((x, n) => (n === i ? { ...x, ...p } : x)));
  return (
    <div>
      <div className="tbl">{c.map((x, i) => (
        <div key={i} className="panel fm" style={{ padding: 14 }}>
          <label>Title<input value={x.title} onChange={(e) => up(i, { title: e.target.value })} /></label>
          <label>Short line<input value={x.blurb} onChange={(e) => up(i, { blurb: e.target.value })} /></label>
          <div className="chk">{d.repos.filter((r) => r.status === "live").map((r) => <label key={r.slug}><input type="checkbox" checked={x.slugs.includes(r.slug)} onChange={(e) => up(i, { slugs: e.target.checked ? [...x.slugs, r.slug] : x.slugs.filter((s) => s !== r.slug) })} /> {r.name}</label>)}</div>
          <button className="btn sm g" style={{ justifySelf: "start" }} onClick={() => setC(c.filter((_, n) => n !== i))}>Remove collection</button>
        </div>))}</div>
      <div className="acts abar" style={{ marginTop: 12 }}><button className="btn g" onClick={() => setC([...c, { id: "", title: "New collection", blurb: "", slugs: [] }])}>Add collection</button><button className="btn" onClick={() => post("/api/admin/collections", { collections: c }).then(() => { flash("Collections saved"); reload(); })}>Save</button></div>
    </div>
  );
}

function Sets({ d, reload, flash }: { d: Data; reload: () => void; flash: (m: string) => void }) {
  const [s, setS] = useState(d.settings);
  return (
    <div className="panel fm" style={{ maxWidth: 560 }}>
      <div className="toggle" style={{ borderTop: 0 }}><span><b>Site is live</b><br /><small className="mut">Off = home shows a teaser page</small></span><button className="sw" aria-pressed={s.mode === "live"} aria-label="Live" onClick={() => setS({ ...s, mode: s.mode === "live" ? "teaser" : "live" })} /></div>
      <label htmlFor="sLaunch">Launch countdown ends<input id="sLaunch" type="datetime-local" value={toLocal(s.launchAt)} onChange={(e) => setS({ ...s, launchAt: new Date(e.target.value).toISOString() })} /></label>
      <label htmlFor="sOffer">Launch price ends<input id="sOffer" type="datetime-local" value={toLocal(s.offerEndsAt)} onChange={(e) => setS({ ...s, offerEndsAt: new Date(e.target.value).toISOString() })} /></label>
      <label htmlFor="sPrice">Price now ($)<input id="sPrice" type="number" min={0} value={s.price} onChange={(e) => setS({ ...s, price: +e.target.value })} /></label>
      <label htmlFor="sReg">Regular price ($) <small>shown crossed out</small><input id="sReg" type="number" min={0} value={s.regular} onChange={(e) => setS({ ...s, regular: +e.target.value })} /></label>
      <label htmlFor="sSpots">Launch price for the first ... paid orders <small>0 = no limit</small><input id="sSpots" type="number" min={0} value={s.offerSpots} onChange={(e) => setS({ ...s, offerSpots: +e.target.value })} /></label>
      <div className="toggle"><span><b>Buy 1, get 1 free</b><br /><small className="mut">Submit form asks for a 2nd repo</small></span><button className="sw" aria-pressed={s.bogo} aria-label="Buy one get one" onClick={() => setS({ ...s, bogo: !s.bogo })} /></div>
      <label htmlFor="sPP">PayPal email <small>Pay button opens PayPal with the exact amount + order code. Empty = uses the PayPal saved on your dashboard{d.paypal ? ` (${d.paypal})` : ""}</small><input id="sPP" type="email" value={s.paypalEmail || ""} onChange={(e) => setS({ ...s, paypalEmail: e.target.value })} placeholder={d.paypal || "you@email.com"} /></label>
      <label htmlFor="sPay">Other payment link <small>Optional. Overrides PayPal email (PayPal.me / Gumroad / Razorpay, https://)</small><input id="sPay" value={s.payLink} onChange={(e) => setS({ ...s, payLink: e.target.value })} placeholder="leave empty to use PayPal" /></label>
      <label htmlFor="sIn">India payment <small>UPI ID (name@bank) shows a QR with the exact amount, or paste a Razorpay link (https://)</small><input id="sIn" value={s.indiaPay || ""} onChange={(e) => setS({ ...s, indiaPay: e.target.value })} placeholder="yourname@bank" autoCapitalize="off" /></label>
      <label htmlFor="sInr">Rupees for $1 <small>Needed for the India payment. The $ price is multiplied by this</small><input id="sInr" type="number" min={0} step="0.01" value={s.inrRate || ""} onChange={(e) => setS({ ...s, inrRate: +e.target.value })} /></label>
      <label htmlFor="sIg">Instagram handle<input id="sIg" value={s.instagram} onChange={(e) => setS({ ...s, instagram: e.target.value })} /></label>
      <label htmlFor="sMail">Contact email <small>Shown on Contact, About and Privacy pages</small><input id="sMail" type="email" value={s.contactEmail || ""} onChange={(e) => setS({ ...s, contactEmail: e.target.value })} placeholder="you@email.com" /></label>
      <label htmlFor="sAds">AdSense publisher ID <small>From AdSense, like ca-pub-1234567890123456. Adds the AdSense code + /ads.txt to the site. Empty = no ads</small><input id="sAds" value={s.adsense || ""} onChange={(e) => setS({ ...s, adsense: e.target.value })} placeholder="ca-pub-..." /></label>
      <div className="acts abar"><button className="btn" onClick={() => post("/api/admin/settings", s).then(() => { flash("Settings saved"); reload(); }).catch((e) => flash(e.message))}>Save settings</button></div>
    </div>
  );
}
