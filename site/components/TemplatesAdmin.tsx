"use client";
// Admin → Templates: pick the PC / phone template, and build custom ones from widgets.
import { useEffect, useMemo, useRef, useState } from "react";
import type { Repo, Settings } from "@/lib/types";
import { LAYOUTS, PRESETS, THEMES, WIDGETS, type Item, type Row, type Template, type Theme } from "@/lib/tpl";
import { Icon } from "./ui";

const post = (u: string, b: unknown) => fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) }).then(async (r) => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "Failed"); return j; });
const b64 = (t: Template) => btoa(unescape(encodeURIComponent(JSON.stringify(t)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const label = (i: Item) => `${WIDGETS[i.w]?.label || i.w} · ${WIDGETS[i.w]?.variants[i.v] || i.v}`;
const ALL_ITEMS: Item[] = Object.entries(WIDGETS).flatMap(([w, d]) => Object.keys(d.variants).map((v) => ({ w, v })));

function WThumb({ i, theme, slug, big }: { i: Item; theme: Theme; slug: string; big?: boolean }) {
  // the iframe renders the widget at desktop width, scaled to 0.3; its height follows the content so nothing is cut
  const ref = useRef<HTMLIFrameElement>(null); const [h, setH] = useState(0);
  const fit = () => { try { const d = ref.current?.contentDocument; const el = d?.querySelector(".x-tpl") as HTMLElement | null; const H = el ? el.getBoundingClientRect().height : d?.documentElement.scrollHeight || 0; if (H > 20) setH(Math.ceil(H * 0.3) + 2); } catch {} };
  useEffect(() => { setH(0); }, [i.w, i.v, theme, slug]);
  return <div className={`wth th-${theme}${big ? " wth-l" : ""}`} style={h ? { height: h } : undefined}><iframe ref={ref} title={label(i)} loading="lazy" tabIndex={-1} scrolling="no" onLoad={() => { fit(); setTimeout(fit, 700); setTimeout(fit, 2000); }} src={`/sahil-admin/preview?slug=${slug}&w=${i.w}&v=${i.v}&theme=${theme}`} /></div>;
}

export default function TemplatesAdmin({ settings, custom, repos, reload, flash }: { settings: Settings; custom: Template[]; repos: Repo[]; reload: () => void; flash: (m: string) => void }) {
  const all = useMemo(() => [...PRESETS, ...custom], [custom]);
  const [pc, setPc] = useState(settings.tplDesktop || "classic"); const [ph, setPh] = useState(settings.tplPhone || "classic");
  const [edit, setEdit] = useState<Template | null>(null);
  const [slug, setSlug] = useState(repos.find((r) => r.status === "live")?.slug || "");
  // picking a design saves it right away
  const use = (where: "tplDesktop" | "tplPhone", id: string) => {
    const before = where === "tplPhone" ? ph : pc, put = where === "tplPhone" ? setPh : setPc; put(id);
    post("/api/admin/settings", { [where]: id }).then(() => { flash(`${all.find((t) => t.id === id)?.name} is now used on ${where === "tplPhone" ? "phones" : "PC"}`); reload(); }).catch((e) => { put(before); flash(e.message); });
  };
  const dup = (t: Template) => setEdit({ ...JSON.parse(JSON.stringify(t)), id: "custom-" + Date.now().toString(36), name: t.name.replace(/^\d · /, "") + " (my copy)", builtin: false });
  if (edit) return <Builder init={edit} slug={slug} setSlug={setSlug} repos={repos} onClose={() => setEdit(null)} onSaved={(t) => { flash(`Saved “${t.name}”`); reload(); setEdit(t); }} flash={flash} />;
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="panel fm">
        <h3 style={{ margin: 0 }}>In use now</h3>
        <div className="tpl-two">
          <label htmlFor="tPc"><span><Icon n="grid" s={14} /> On PC / laptop</span><select id="tPc" value={pc} onChange={(e) => use("tplDesktop", e.target.value)}>{all.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
          <label htmlFor="tPh"><span><Icon n="user" s={14} /> On phones</span><select id="tPh" value={ph} onChange={(e) => use("tplPhone", e.target.value)}>{all.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
        </div>
        <small className="mut">One repo can still use its own template: Listings → open it → More options.</small>
      </div>
      <div className="sh" style={{ margin: "6px 0 0" }}><h3 style={{ margin: 0 }}>All designs</h3><button className="btn sm" onClick={() => setEdit({ id: "custom-" + Date.now().toString(36), name: "My template", theme: "light", rows: [{ cols: [{ span: 12, items: [{ w: "hero", v: "classic" }] }] }] })}><Icon n="plus" s={14} /> New from scratch</button></div>
      <div className="tpl-grid">
        {all.map((t) => (
          <div key={t.id} className={`tpl-card th-${t.theme}`}>
            <div className="tpl-mini">{t.rows.slice(0, 6).map((r, i) => <div key={i} style={{ gridTemplateColumns: r.cols.map((c) => c.span + "fr").join(" ") }}>{r.cols.map((c, j) => <span key={j}>{c.items.slice(0, 4).map((x, n) => <i key={n} title={label(x)} />)}</span>)}</div>)}</div>
            <div className="tpl-info"><b>{t.name}</b><small>{t.note || THEMES[t.theme]}{t.builtin ? " · built-in" : " · custom"}</small>
              <div className="tpl-tags">{pc === t.id && <span className="ad-tag t-ok">On PC</span>}{ph === t.id && <span className="ad-tag t-ok">On phones</span>}</div></div>
            <div className="tpl-acts">
              <a className="btn sm g" href={`/sahil-admin/preview?id=${t.id}&slug=${slug}`} target="_blank" rel="noreferrer">Preview</a>
              {pc !== t.id && <button className="btn sm g" onClick={() => use("tplDesktop", t.id)}>Use on PC</button>}{ph !== t.id && <button className="btn sm g" onClick={() => use("tplPhone", t.id)}>Use on phone</button>}
              <button className="btn sm g" onClick={() => dup(t)}>Duplicate & edit</button>
              {!t.builtin && <><button className="btn sm g" onClick={() => setEdit(JSON.parse(JSON.stringify(t)))}>Edit</button><button className="btn sm g" onClick={() => confirm(`Delete “${t.name}”?`) && post("/api/admin/templates", { action: "delete", id: t.id }).then(() => { flash("Deleted"); reload(); })}>Delete</button></>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Builder({ init, slug, setSlug, repos, onClose, onSaved, flash }: { init: Template; slug: string; setSlug: (s: string) => void; repos: Repo[]; onClose: () => void; onSaved: (t: Template) => void; flash: (m: string) => void }) {
  const [t, setT] = useState<Template>(init); const [dev, setDev] = useState<"pc" | "phone">("pc"); const [src, setSrc] = useState("");
  const [busy, setBusy] = useState(false); const [pk, setPk] = useState<{ ri: number; ci: number } | null>(null); const [pw, setPw] = useState("hero");
  useEffect(() => { const h = setTimeout(() => setSrc(`/sahil-admin/preview?slug=${slug}&t=${b64(t)}`), 350); return () => clearTimeout(h); }, [t, slug]);
  const up = (f: (rows: Row[]) => void) => setT((x) => { const rows = JSON.parse(JSON.stringify(x.rows)) as Row[]; f(rows); return { ...x, rows }; });
  const mv = <T,>(a: T[], i: number, d: number) => { const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; };
  const layoutOf = (r: Row) => Object.entries(LAYOUTS).find(([, s]) => s.join() === r.cols.map((c) => c.span).join())?.[0] || "custom";
  const setLayout = (ri: number, name: string) => up((rows) => { const sp = LAYOUTS[name]; const cols = sp.map((x) => ({ span: x, items: [] as Item[] })); rows[ri].cols.forEach((c, i) => cols[Math.min(i, sp.length - 1)].items.push(...c.items)); rows[ri].cols = cols; });
  async function save() { setBusy(true); try { const j = await post("/api/admin/templates", { action: "save", tpl: t }); onSaved(j.tpl); } catch (e: any) { flash(e.message); } setBusy(false); }
  return (
    <div className="tpl-b">
      <div className="tpl-side">
        <div className="sh" style={{ margin: 0 }}><button className="btn sm g" onClick={onClose}>← Back</button><button className="btn sm" disabled={busy || t.builtin} onClick={save}>{busy ? "Saving…" : "Save template"}</button></div>
        {t.builtin && <p className="msg">This is a built-in template. Press Back and use “Duplicate & edit” to change it.</p>}
        <div className="fm">
          <label htmlFor="bName">Name<input id="bName" value={t.name} onChange={(e) => setT({ ...t, name: e.target.value })} /></label>
          <label htmlFor="bTheme">Theme<select id="bTheme" value={t.theme} onChange={(e) => setT({ ...t, theme: e.target.value as Theme })}>{Object.entries(THEMES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        </div>
        {t.rows.map((row, ri) => (
          <div key={ri} className="tpl-row">
            <div className="tpl-rh"><b>Row {ri + 1}</b><select aria-label="Columns" value={layoutOf(row)} onChange={(e) => setLayout(ri, e.target.value)}>{Object.keys(LAYOUTS).map((k) => <option key={k}>{k}</option>)}{layoutOf(row) === "custom" && <option>custom</option>}</select>
              <span><button onClick={() => up((r) => mv(r, ri, -1))} aria-label="Row up">↑</button><button onClick={() => up((r) => mv(r, ri, 1))} aria-label="Row down">↓</button><button onClick={() => up((r) => r.splice(ri, 1))} aria-label="Delete row">✕</button></span></div>
            <div className="tpl-cols" style={{ gridTemplateColumns: row.cols.map((c) => c.span + "fr").join(" ") }}>
              {row.cols.map((col, ci) => (
                <div key={ci} className="tpl-col">
                  {col.items.map((it, ii) => (
                    <div key={ii} className="tpl-it">
                      <div className="wc-top"><i className="wc-n mono">{String(ii + 1).padStart(2, "0")}</i><span className="wc-t"><b>{WIDGETS[it.w]?.label || it.w}</b><small>{WIDGETS[it.w]?.variants[it.v] || it.v}</small></span>
                        <span className="wc-acts"><button onClick={() => up((r) => mv(r[ri].cols[ci].items, ii, -1))} aria-label="Up" disabled={ii === 0}>↑</button><button onClick={() => up((r) => mv(r[ri].cols[ci].items, ii, 1))} aria-label="Down" disabled={ii === col.items.length - 1}>↓</button>
                        {row.cols.length > 1 && <button onClick={() => up((r) => { const [x] = r[ri].cols[ci].items.splice(ii, 1); r[ri].cols[(ci + 1) % r[ri].cols.length].items.push(x); })} aria-label="Move to other column">⇄</button>}
                        <button className="wc-x" onClick={() => up((r) => r[ri].cols[ci].items.splice(ii, 1))} aria-label="Remove">✕</button></span></div>
                      <WThumb i={it} theme={t.theme} slug={slug} />
                      <label className="wc-style"><span>Style</span><select aria-label="Widget style" value={it.w + "|" + it.v} onChange={(e) => { const [w, v] = e.target.value.split("|"); up((r) => { r[ri].cols[ci].items[ii] = { w, v }; }); }}>{Object.entries(WIDGETS).map(([w, d]) => <optgroup key={w} label={d.label}>{Object.entries(d.variants).map(([v, l]) => <option key={v} value={w + "|" + v}>{d.label} · {l}</option>)}</optgroup>)}</select></label>
                    </div>
                  ))}
                  {pk && pk.ri === ri && pk.ci === ci && <div className="wpick" ref={(el) => { if (el && !el.dataset.s) { el.dataset.s = "1"; el.scrollIntoView({ behavior: "smooth", block: "start" }); } }}>
                    <div className="sh" style={{ margin: "0 0 8px" }}><b>Pick a widget</b><button className="btn sm g" onClick={() => setPk(null)}>Close</button></div>
                    <div className="chips wpk-tabs">{Object.entries(WIDGETS).map(([w, d]) => <span key={w} role="button" tabIndex={0} className={pw === w ? "on" : ""} onClick={() => setPw(w)}>{d.label}</span>)}</div>
                    <div className="wpk-grid">{Object.entries(WIDGETS[pw].variants).map(([v, l]) => <div key={pw + v} role="button" tabIndex={0} className="wpk" onClick={() => { up((r) => { r[ri].cols[ci].items.push({ w: pw, v }); }); flash(`Added ${WIDGETS[pw].label} · ${l}`); setPk(null); }}><WThumb i={{ w: pw, v }} theme={t.theme} slug={slug} big /><span className="wpk-f"><b>{l}</b><em><Icon n="plus" s={13} /> Add</em></span></div>)}</div>
                  </div>}
                  <button className={`tpl-add${pk && pk.ri === ri && pk.ci === ci ? " on" : ""}`} onClick={() => setPk(pk && pk.ri === ri && pk.ci === ci ? null : { ri, ci })}><i><Icon n="plus" s={18} /></i><span><b>{pk && pk.ri === ri && pk.ci === ci ? "Close widgets" : "Add widget"}</b><small>{ALL_ITEMS.length} styles · with live preview</small></span></button>
                </div>
              ))}
            </div>
          </div>
        ))}
        <button className="btn g" onClick={() => up((r) => r.push({ cols: [{ span: 12, items: [] }] }))}><Icon n="plus" s={14} /> Add row</button>
        <button className="btn g" onClick={() => { if (!t.rows.length) up((r) => r.push({ cols: [{ span: 12, items: [] }] })); setPk({ ri: Math.max(0, t.rows.length - 1), ci: 0 }); }}><Icon n="grid" s={14} /> Widget library ({ALL_ITEMS.length} styles, with preview)</button>
      </div>
      <div className="tpl-prev">
        <div className="sh" style={{ margin: "0 0 8px" }}><div className="tpl-dev"><button aria-pressed={dev === "pc"} onClick={() => setDev("pc")}>PC</button><button aria-pressed={dev === "phone"} onClick={() => setDev("phone")}>Phone</button></div>
          <select aria-label="Preview repo" value={slug} onChange={(e) => setSlug(e.target.value)}>{repos.map((r) => <option key={r.slug} value={r.slug}>{r.name}</option>)}</select></div>
        <div className={`tpl-frame ${dev}`}>{src && <iframe title="Preview" src={src} />}</div>
      </div>
    </div>
  );
}
