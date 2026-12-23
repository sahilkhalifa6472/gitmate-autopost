"use client";
import { useEffect, useMemo, useState } from "react";
import type { Repo } from "@/lib/types";
import { pulse } from "@/lib/pulse";
import { Card, Icon, PI } from "./ui";

const SORTS = ["Trending", "Most stars", "Easiest install", "Recently updated", "Newest here"];
export default function SearchClient({ repos, init }: { repos: Repo[]; init: { q: string; p: string; c: string; sort: string } }) {
  const [q, setQ] = useState(init.q); const [p, setP] = useState(init.p || "All"); const [c, setC] = useState(init.c);
  const [sort, setSort] = useState(init.sort === "stars" ? "Most stars" : init.sort === "new" ? "Newest here" : "Trending");
  const cats = useMemo(() => { const m: Record<string, number> = {}; repos.forEach((r) => (m[r.category] = (m[r.category] || 0) + 1)); return Object.entries(m).sort((a, b) => b[1] - a[1]); }, [repos]);
  const res = useMemo(() => {
    const t = q.trim().toLowerCase();
    let r = repos.filter((x) => (p === "All" || x.platforms.includes(p)) && (!c || x.category === c) && (!t || [x.name, x.about, x.hook, x.category, x.repo, ...x.features].join(" ").toLowerCase().includes(t)));
    if (sort === "Most stars") r = [...r].sort((a, b) => (b.gh?.stars || 0) - (a.gh?.stars || 0));
    if (sort === "Easiest install") r = [...r].sort((a, b) => b.ease - a.ease);
    if (sort === "Recently updated") r = [...r].sort((a, b) => (b.gh?.pushedAt || "").localeCompare(a.gh?.pushedAt || ""));
    if (sort === "Newest here") r = [...r].sort((a, b) => b.addedAt.localeCompare(a.addedAt));
    if (sort === "Trending") r = [...r.filter((x) => x.featured), ...r.filter((x) => !x.featured)];
    return r;
  }, [repos, q, p, c, sort]);
  const found = res.length > 0;
  useEffect(() => { // what people look for (counted once they stop typing)
    const t = q.trim(); if (t.length < 2) return;
    const w = setTimeout(() => pulse(found ? "q" : "q0", t), 1500); return () => clearTimeout(w);
  }, [q, found]);
  const sortChips = (cls?: string) => <div className={`chips ${cls || ""}`} style={{ flexWrap: cls ? "nowrap" : "wrap", marginBottom: cls ? 14 : 0 }}>{SORTS.map((s) => <span key={s} role="button" tabIndex={0} className={sort === s ? "on" : ""} onClick={() => setSort(s)}>{s}</span>)}</div>;
  return (
    <section className="sec" style={{ paddingTop: 20 }}>
      <h1 className="h2">Find your next app</h1>
      <div className="sbig"><Icon n="search" s={22} /><input id="sq" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search apps, problems, platforms" aria-label="Search apps" autoFocus={!!init.q} />{q && <button className="btn sm g" onClick={() => setQ("")}>Clear</button>}</div>
      <div className="chips" style={{ marginBottom: 6 }}>{["All", "Windows", "Mac", "Android", "Linux"].map((x) => <span key={x} role="button" tabIndex={0} className={p === x ? "on" : ""} onClick={() => setP(x)}>{x !== "All" && <Icon n={PI[x]} s={13} />}{x}</span>)}</div>
      {sortChips("mob")}
      <div className="sl">
        <aside className="side">
          <div className="fl2"><h4>Sort by</h4>{sortChips()}</div>
          <div className="fl2"><h4>Category</h4>
            <button className="btn sm g" style={{ justifyContent: "space-between", width: "100%", background: !c ? "var(--t)" : undefined, color: !c ? "var(--p)" : undefined }} onClick={() => setC("")}>All <span className="mono">{repos.length}</span></button>
            {cats.map(([x, n]) => <button key={x} className="btn sm g" style={{ justifyContent: "space-between", width: "100%", background: c === x ? "var(--t)" : undefined, color: c === x ? "var(--p)" : undefined }} onClick={() => setC(c === x ? "" : x)}>{x} <span className="mono">{n}</span></button>)}
          </div>
          <div className="fl2"><h4>People search for</h4><div className="chips" style={{ flexWrap: "wrap" }}>{["AirDrop", "YouTube", "remote", "zip", "screenshot", "download"].map((t) => <span key={t} role="button" tabIndex={0} onClick={() => setQ(t)}>{t}</span>)}</div></div>
        </aside>
        <div>
          <div className="mut" style={{ fontSize: 14, marginBottom: 12 }}>{res.length} app{res.length === 1 ? "" : "s"}{c ? ` in ${c}` : ""}</div>
          <div className="sres">{res.length ? res.map((r) => <Card key={r.slug} r={r} />) : <div className="empty"><b style={{ color: "var(--t)", fontSize: 18 }}>Nothing yet for “{q}”</b><p>We add a new repo almost every day. DM @git.mate the app you wish existed.</p></div>}</div>
        </div>
      </div>
    </section>
  );
}
