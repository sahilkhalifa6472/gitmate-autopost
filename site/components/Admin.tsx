"use client";
// Owner admin (/sahil-admin): sidebar on PC, app-style tab bar on phones. The open page is kept in the address
// (#orders), so refresh and the phone's back button work.
import { useCallback, useEffect, useRef, useState } from "react";
import type { Repo } from "@/lib/types";
import { Icon } from "./ui";
import { ThemeToggle } from "./Theme";
import TemplatesAdmin from "./TemplatesAdmin";
import { Head, post, useAsk, type Data, type Page, type Shared } from "./admin/kit";
import Home from "./admin/Home";
import Analytics from "./admin/Analytics";
import Listings from "./admin/Listings";
import Editor from "./admin/Editor";
import Orders from "./admin/Orders";
import { Collections, Waitlist } from "./admin/Lists";
import SettingsPage from "./admin/SettingsPage";

const NAV: [Page, string, string][][] = [
  [["home", "Home", "home"], ["listings", "Listings", "grid"], ["orders", "Orders", "cash"], ["analytics", "Analytics", "chart"], ["waitlist", "Waitlist", "inbox"]],
  [["collections", "Collections", "list"], ["templates", "Page design", "tpl"], ["settings", "Settings", "gear"]],
];
const PAGES = [...NAV.flat().map(([p]) => p), "add"] as string[];
const fromHash = (): Page => { const h = location.hash.slice(1); return (PAGES.includes(h) ? h : "home") as Page; };

export default function Admin() {
  const [d, setD] = useState<Data | null>(null); const [err, setErr] = useState("");
  const [page, setPage] = useState<Page>("home"); const [more, setMore] = useState(false); const [msg, setMsg] = useState("");
  const [edit, setEdit] = useState<Repo | null>(null); const [formKey, setFormKey] = useState(0);
  const [ask, dialog] = useAsk();
  const dirty = useRef(false); const at = useRef<Page>("home"); const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/admin/data");
      if (r.status === 401) { location.href = "/sahil-admin/login"; return; }
      if (!r.ok) throw new Error(`The server answered ${r.status}`);
      setD(await r.json()); setErr("");
    } catch (e: any) { setErr(e.message || "No connection"); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const show = (p: Page) => { at.current = p; dirty.current = false; setPage(p); setMore(false); window.scrollTo({ top: 0 }); };
  const leave = async () => !dirty.current || ask({ title: "Leave without saving?", text: "Your changes on this page will be lost.", yes: "Leave", danger: true });
  const leaveRef = useRef(leave); leaveRef.current = leave;
  useEffect(() => {
    show(fromHash());
    // back / forward button
    const f = async () => {
      const p = fromHash(); if (p === at.current) return;
      if (await leaveRef.current()) { if (p === "add") { setEdit(null); setFormKey((k) => k + 1); } show(p); } else history.pushState(null, "", "#" + at.current);
    };
    const u = (e: BeforeUnloadEvent) => { if (dirty.current) e.preventDefault(); };
    addEventListener("popstate", f); addEventListener("beforeunload", u);
    return () => { removeEventListener("popstate", f); removeEventListener("beforeunload", u); };
  }, []);

  const open = async (p: Page, r: Repo | null = null) => {
    if (!(await leave())) return;
    if (p === "add") { setEdit(r); setFormKey((k) => k + 1); }
    if (p !== at.current) history.pushState(null, "", "#" + p);
    show(p);
  };
  const go = (p: Page) => { open(p); };
  const flash = (m: string) => { setMsg(m); clearTimeout(timer.current); timer.current = setTimeout(() => setMsg(""), 4000); };
  const logout = async () => { if (await leave()) { dirty.current = false; await post("/api/logout", {}).catch(() => 0); location.href = "/sahil-admin/login"; } };

  if (!d) return <div className="ad ad-boot">{err ? <><b>Admin did not load</b><p>{err}</p><button className="ad-btn main" onClick={load}>Try again</button></> : <><span className="bead">&gt;_</span><p>Loading…</p></>}</div>;

  const todo = d.orders.filter((o) => o.status === "paid" || o.status === "unpaid").length;
  const badge: Partial<Record<Page, number>> = { orders: todo };
  const state = d.settings.mode !== "live" ? ["warn", "Teaser page"] : d.locked ? ["warn", "Countdown is on"] : ["ok", "Site is live"];
  const s: Shared = { d, reload: load, flash, go, ask };
  const setDirty = (v: boolean) => { dirty.current = v; };
  const item = ([p, label, icon]: [Page, string, string], cls = "") => (
    <button key={p} className={cls} aria-current={page === p || (p === "listings" && page === "add") ? "page" : undefined} onClick={() => go(p)}><Icon n={icon} s={19} /><span>{label}</span>{!!badge[p] && <em>{badge[p]}</em>}</button>
  );
  return (
    <div className="ad">
      <aside className="ad-side">
        <a className="logo" href="/sahil-admin"><span className="bead">&gt;_</span>git.mate</a>
        <p className={`ad-state ${state[0]}`}>{state[1]}</p>
        <button className="ad-btn main" onClick={() => go("add")}><Icon n="plus" s={17} /> Add repo</button>
        <nav aria-label="Admin">{NAV[0].map((x) => item(x))}<hr />{NAV[1].map((x) => item(x))}</nav>
        <div className="ad-side-f">
          <a href="/explore" target="_blank" rel="noreferrer"><Icon n="ext" s={18} /><span>View site</span></a>
          <button onClick={logout}><Icon n="out" s={18} /><span>Log out</span></button><ThemeToggle />
        </div>
      </aside>

      <main className="ad-main">
        {err && <p className="ad-note bad">Could not refresh: {err} <button onClick={load}>Try again</button></p>}
        {page === "home" && <Home {...s} state={state[1]} onEdit={(r) => open("add", r)} />}
        {page === "analytics" && <Analytics />}
        {page === "listings" && <Listings {...s} onEdit={(r) => open("add", r)} />}
        {page === "add" && <Editor key={formKey} {...s} init={edit} setDirty={setDirty} />}
        {page === "orders" && <Orders {...s} />}
        {page === "waitlist" && <Waitlist {...s} />}
        {page === "collections" && <Collections {...s} setDirty={setDirty} />}
        {page === "templates" && <><Head title="Page design" sub="How every listing page looks on PC and on phones" /><TemplatesAdmin settings={d.settings} custom={d.templates || []} repos={d.repos} reload={load} flash={flash} /></>}
        {page === "settings" && <SettingsPage {...s} setDirty={setDirty} />}
      </main>

      <nav className="ad-tabs" aria-label="Admin">
        {item(NAV[0][0])}{item(NAV[0][1])}
        <button className="plus" aria-label="Add repo" onClick={() => go("add")}><Icon n="plus" s={23} /></button>
        {item(NAV[0][2])}
        <button aria-current={["analytics", "waitlist", "collections", "templates", "settings"].includes(page) ? "page" : undefined} aria-expanded={more} onClick={() => setMore(!more)}><Icon n="more" s={19} /><span>More</span></button>
      </nav>
      {more && <div className="ad-dim low" onClick={() => setMore(false)}><div className="ad-sheet" onClick={(e) => e.stopPropagation()}>
        <i className="grab" />
        {[...NAV[0].slice(3), ...NAV[1]].map((x) => item(x))}
        <hr />
        <a href="/explore" target="_blank" rel="noreferrer"><Icon n="ext" s={19} /><span>View site</span></a>
        <button onClick={logout}><Icon n="out" s={19} /><span>Log out</span></button>
        <div className="ad-sheet-t"><span>Light / dark</span><ThemeToggle /></div>
      </div></div>}
      {msg && <p className="ad-toast" role="status">{msg}</p>}
      {dialog}
    </div>
  );
}
