// Every section of the listing-page designs, as a widget with variants.
// Server components; the few interactive bits (slider, install tabs, copy) are client components.
import Link from "next/link";
import { Copy, Gallery, Install } from "@/components/client";
import { Av, Card, Icon, PI } from "@/components/ui";
import { ago, EASE, isGif, k, n0, owner, px } from "@/lib/format";
import { STEPS } from "@/lib/steps";
import type { Repo, Settings } from "@/lib/types";
import type { Item } from "@/lib/tpl";
// screenshots: resized WebP (GIFs stay as they are, the optimizer can not animate them)
const pic = (u?: string) => (u && isGif(u) ? u : px(u, 1080));

export type Ctx = { r: Repo; s: Settings; sim: Repo[] };
const strip = (h: string) => h.replace(/<[^>]+>/g, "");
const quote = (p: string) => (/^["“]/.test(p) ? p : `“${p}”`);
const ghUrl = (r: Repo) => `https://github.com/${r.repo}`;
const shots = (r: Repo) => (r.images.length ? r.images : r.cover ? [r.cover] : []);
const steps = (r: Repo) => STEPS[r.platforms[0]] || STEPS.Windows;
const LC = ["var(--t)", "var(--m)", "color-mix(in srgb,var(--m) 50%,var(--l))", "var(--l)", "var(--l2)"];
const picked = (r: Repo, s: Settings) => (r.featured ? "★ FEATURED" : "PICKED") + ` · @${s.instagram}` + (r.reelViews ? ` · ${r.reelViews} views` : "");

function Btns({ r, dark }: { r: Repo; dark?: boolean }) {
  const u = ghUrl(r);
  return <div className="x-btns">
    <a className={`btn ${dark ? "x-wb" : ""}`} href={u} target="_blank" rel="noreferrer"><Icon n="dl" s={17} /> Get it free</a>
    <a className="btn g" href={u + "/stargazers"} target="_blank" rel="noreferrer"><Icon n="star" s={16} /> Star{r.gh ? ` · ${k(r.gh.stars)}` : ""}</a>
    {r.reelUrl && <a className="btn g" href={r.reelUrl} target="_blank" rel="noreferrer"><Icon n="play" s={14} /> Reel</a>}
  </div>;
}
const Plats = ({ r }: { r: Repo }) => <div className="x-plats">{r.platforms.map((p) => <span key={p} className="pill"><Icon n={PI[p] || "grid"} s={11} /> {p}</span>)}{r.gh?.version && <span className="pill">{r.gh.version}</span>}</div>;
const Ic = ({ r, c }: { r: Repo; c?: string }) => (r.icon || r.gh?.avatar ? <img className={c || "x-ic"} src={r.icon || r.gh?.avatar} alt="" /> : <span className={(c || "x-ic") + " x-icl"}>{r.name[0]}</span>);

function hero(v: string, { r, s }: Ctx) {
  const g = r.gh;
  switch (v) {
    case "profile": return <section className="x-prof">
      <div className="x-ph"><span className="x-ring"><Ic r={r} /></span><div><h1>{r.name} <i className="x-vf"><Icon n="check" s={11} w={3} /></i></h1><small className="mono">github.com/{r.repo}</small><div className="x-plats" style={{ marginTop: 8 }}><span className="pill">{r.category}</span><span className="pill k">{EASE[r.ease]}</span></div></div></div>
      <p className="x-bio"><b>{r.hook}.</b> {r.about}</p><Btns r={r} />
      <div className="x-hl">{[["bolt", "Why"], ["check", "Features"], ["dl", "Install"], ["commit", "Stats"], ["people", "Builder"], ["tag", g?.version || "Free"]].map(([i, l], n) => <div key={l}><span className={n ? "" : "d"}><Icon n={i} s={20} /></span>{l}</div>)}</div>
    </section>;
    case "editorial": return <section className="x-ed">
      <div className="x-kick"><span>{r.category} · git.mate</span><span>Picked {new Date(r.addedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</span></div>
      <h1>{r.name}</h1><p className="x-dek">{r.hook || r.about}</p>
      <div className="x-by"><span><b>by @{owner(r.repo)}</b>{g?.contributors ? ` + ${g.contributors - 1} builders` : ""}</span>{g && <span><b>{k(g.stars)}</b> stars</span>}{r.reelViews && <span><b>{r.reelViews}</b> reel views</span>}<span className="pill k">{EASE[r.ease]}</span></div>
      <Btns r={r} />
    </section>;
    case "bento": return <section className="x-bh"><Ic r={r} /><div><h1>{r.name}</h1><small className="mono">{r.repo} · {r.category}</small></div><div className="x-bhr"><Btns r={r} /></div><p>{r.about}</p></section>;
    case "stage3d": { const im = shots(r); return <section className="x-s3">
      <div><div className="x-path mono">~/explore/{r.category.toLowerCase().replace(/\W+/g, "-")}/<b>{r.slug}</b></div><h1>{r.name}</h1><p className="x-lede">{r.about}</p><Btns r={r} dark /><Plats r={r} /></div>
      <div className="x-stage"><div className="x-glow" />{im.slice(0, 3).map((u, n) => <img key={u} className={"s" + n} src={pic(u)} alt={`${r.name} screenshot`} />)}</div>
    </section>; }
    case "ide": return <section className="x-ide">
      <div className="x-tb"><i /><i /><i /><span>{r.slug} — git.mate</span></div>
      <div className="x-ftabs mono"><span className="on">README.md</span><span>features.ts</span><span>install.sh</span><span>stats.json</span></div>
      <div className="x-ih"><span className="x-fb"><b>{r.featured ? "★ FEATURED" : "PICKED"}</b> on @{s.instagram}{r.reelViews ? ` · ${r.reelViews} views` : ""}</span><h1><Ic r={r} />{r.name}</h1><p>{r.about}</p><Btns r={r} dark /></div>
    </section>;
    case "terminal": return <section className="x-th">
      <div className="x-cmd">guest@gitmate:~$ <b>gitmate show {r.slug}</b></div>
      <div className="x-art">{r.name.toUpperCase()}<span className="x-cur" /></div>
      <p className="x-sub"><span className="x-bd f">{r.featured ? "★ FEATURED ON" : "PICKED BY"} @{s.instagram.toUpperCase()}</span>{g?.version && <span className="x-bd">{g.version}</span>}{g?.languages[0] && <span className="x-bd">{g.languages[0][0]}</span>}<span className="x-bd">{r.platforms.join(" · ")}</span><br />&gt; {r.hook || r.about}<br />&gt; by <b>@{owner(r.repo)}</b>{g?.contributors ? ` + ${g.contributors - 1} contributors` : ""} · github.com/{r.repo}</p>
      <div className="x-go"><a className="w" href={ghUrl(r)} target="_blank" rel="noreferrer">[ ↓ download free ]</a><a href={ghUrl(r) + "/stargazers"} target="_blank" rel="noreferrer">[ ★ star on github ]</a>{r.reelUrl && <a href={r.reelUrl} target="_blank" rel="noreferrer">[ ▶ watch reel ]</a>}</div>
    </section>;
    case "github": return <section className="x-gh">
      <div className="x-rh"><Ic r={r} /><span className="x-o">{owner(r.repo)} /</span><b>{r.repo.split("/")[1]}</b><span className="pill">Public</span><span className="pill">{r.category}</span>
        <div className="x-seal"><span><Icon n="star" s={16} /></span><div><small>{r.featured ? "FEATURED" : "PICKED"}</small><b>by git.mate</b></div></div></div>
      <div className="x-gbs"><a className="btn" href={ghUrl(r)} target="_blank" rel="noreferrer"><Icon n="dl" s={16} /> Download free</a>{g && <><span className="x-gb"><span><Icon n="star" s={13} />Star</span><span>{k(g.stars)}</span></span><span className="x-gb"><span><Icon n="fork" s={13} />Fork</span><span>{k(g.forks)}</span></span></>}{r.reelViews && <span className="x-gb"><span><Icon n="play" s={12} />Reel</span><span>{r.reelViews}</span></span>}</div>
      <div className="x-nb"><span className="on">Overview</span><span>Screens <em>{shots(r).length}</em></span><span>Install</span>{g?.releases ? <span>Releases <em>{g.releases}</em></span> : null}{g?.contributors ? <span>Contributors <em>{g.contributors}</em></span> : null}</div>
      <p className="x-about">{r.about}</p>
    </section>;
    case "spotlight": return <section className="x-sp">
      <span className="x-ann"><b>{r.featured ? "★ FEATURED" : "★ PICKED"}</b>by git.mate{r.reelViews ? ` · ${r.reelViews} reel views` : ""}</span>
      <Ic r={r} c="x-spic" /><h1>{r.name}</h1><p>{r.hook ? <>{r.hook}. </> : null}{r.about}</p>
      <div className="x-ctr"><Btns r={r} dark /></div>
      <div className="x-trust mono"><span><Icon n="check" s={12} />Opened and tested by a human</span>{g?.license && <span><Icon n="check" s={12} />Open source · {g.license}</span>}{g?.pushedAt && <span><Icon n="check" s={12} />Updated {ago(g.pushedAt)}</span>}</div>
    </section>;
    default: return <section className="rh x-classic">
      <div className="info">
        <div className="rtitle"><Av r={r} /><div><h1>{r.name}</h1><small>github.com/{r.repo}</small></div></div>
        <p className="rq" style={{ marginTop: 16 }}>{r.about}</p>
        <div className="plats" style={{ margin: "14px 0" }}>{r.platforms.map((p) => <span key={p} className="pill"><Icon n={PI[p] || "grid"} s={12} /> {p}</span>)}<span className="pill">Free</span>{r.featured && <span className="pill k">★ Featured</span>}{r.fromDm && <span className="pill">From our DMs</span>}</div>
        <Btns r={r} />
      </div>
      <Gallery images={shots(r)} name={r.name} />
    </section>;
  }
}

function gallery(v: string, { r }: Ctx) {
  const im = shots(r); if (!im.length) return null;
  switch (v) {
    case "grid": return <div className="x-ig">{im.slice(0, 6).map((u) => <a key={u} href={u} target="_blank" rel="noreferrer"><img src={pic(u)} alt={`${r.name} screenshot`} loading="lazy" /></a>)}</div>;
    case "framed": return <figure className="x-fr"><div><img src={pic(im[0])} alt={`${r.name} screenshot`} /></div><figcaption className="mono">Fig. 1 — {r.name}</figcaption></figure>;
    case "tilt": return <div className="x-tilt"><span className="pill k">{im.length} screen{im.length > 1 ? "s" : ""}</span><img className="a" src={pic(im[0])} alt={`${r.name} screenshot`} />{im[1] && <img className="b" src={pic(im[1])} alt={`${r.name} screenshot`} />}</div>;
    case "window": return <div className="x-win"><div className="x-wb2"><i /><i /><i /><span>preview · {im.length} screen{im.length > 1 ? "s" : ""}</span></div><Gallery images={im} name={r.name} /></div>;
    case "stage": return <div className="x-st"><div className="x-sw"><div><div className="x-wb2"><i /><i /><i /><span>{r.name}</span></div><img src={pic(im[0])} alt={`${r.name} screenshot`} /></div></div>
      {r.gh && <div className="x-fl f1"><small className="mono">★ stars</small><b>{k(r.gh.stars)}</b></div>}{r.reelViews && <div className="x-fl f2"><small className="mono">▶ reel views</small><b>{r.reelViews}</b></div>}{r.gh?.commits ? <div className="x-fl f3"><small className="mono">commits</small><b>{n0(r.gh.commits)}</b></div> : null}</div>;
    case "strip": return <div className="x-strip">{im.slice(0, 3).map((u) => <a key={u} href={u} target="_blank" rel="noreferrer"><img src={pic(u)} alt={`${r.name} screenshot`} loading="lazy" /></a>)}</div>;
    default: return <Gallery images={im} name={r.name} />;
  }
}

function stats(v: string, { r, s }: Ctx) {
  const g = r.gh; if (!g) return null;
  const K: [string, string, string, string][] = [["star", "Stars", k(g.stars), "on GitHub"], ["fork", "Forks", k(g.forks), "copies of the code"], ["issue", "Open issues", k(g.issues), "bugs and ideas"], ["pr", "Open PRs", k(g.prs), "changes in review"], ["commit", "Commits", n0(g.commits), "last " + ago(g.pushedAt)], ["people", "Contributors", n0(g.contributors), "people who helped"], ["tag", "Releases", g.releases ? String(g.releases) : "—", g.version || "no release yet"], ["law", "License", g.license || "See repo", g.license ? "open source" : "check the repo"], ["clock", "Last update", ago(g.pushedAt) || "—", "actively built"], ["reel", "Reel views", r.reelViews || "—", "on @" + s.instagram]];
  switch (v) {
    case "row": return <div className="x-nums"><div><b>{k(g.stars)}</b><span>stars</span></div><div><b>{r.reelViews || k(g.forks)}</b><span>{r.reelViews ? "reel views" : "forks"}</span></div><div><b>{n0(g.contributors)}</b><span>builders</span></div></div>;
    case "table": return <div className="x-tbl"><div className="x-no"><span>BY THE NUMBERS</span><span>LIVE</span></div>{K.filter((x) => x[2] !== "—").slice(0, 6).map(([, a, b, c]) => <div key={a}><span>{a}<small>{c}</small></span><b>{b}</b></div>)}</div>;
    case "tiles": return <div className="x-tiles"><div className="x-t"><div className="x-tag"><span>Stars</span><Icon n="star" s={15} /></div><div className="x-big">{k(g.stars)}</div><small className="mut">{k(g.forks)} forks</small></div><div className="x-t k"><div className="x-tag"><span>{r.reelViews ? "Reel" : "Commits"}</span><Icon n={r.reelViews ? "play" : "commit"} s={15} /></div><div className="x-big">{r.reelViews || n0(g.commits)}</div><small>{r.reelViews ? "views on @" + s.instagram : "last " + ago(g.pushedAt)}</small></div></div>;
    case "strip": return <div className="x-met">{[["star", "stars", k(g.stars), "on GitHub"], ["fork", "forks", k(g.forks), "copies"], ["commit", "commits", n0(g.commits), "last " + ago(g.pushedAt)], ["people", "contributors", n0(g.contributors), "people"], r.reelViews ? ["play", "reel views", r.reelViews, "@" + s.instagram] : ["tag", "release", g.version || "—", g.license || ""]].map(([i, a, b, c]) => <div key={a}><small className="mono"><Icon n={i} s={12} />{a}</small><b>{b}</b><em className="mono">{c}</em></div>)}</div>;
    case "json": return <div className="x-box"><span className="x-lb">┤ stats.json ├</span><span className="x-rb">synced {ago(r.ghAt)}</span>{[["stars", n0(g.stars)], ["forks", n0(g.forks)], ["commits", n0(g.commits)], ["contributors", n0(g.contributors)], ["releases", String(g.releases)], ["license", g.license || "—"], ...(r.reelViews ? [["reel views", r.reelViews]] : [])].map(([a, b]) => <div key={a} className="x-kv"><span>{a}</span><b>{b}</b></div>)}</div>;
    case "about": return <div className="x-card"><div className="x-hd">About</div><div className="x-bd"><p>{r.about}</p><div className="x-arow"><span><b>{k(g.stars)}</b> stars</span><span><b>{k(g.forks)}</b> forks</span><span><b>{n0(g.commits)}</b> commits</span>{g.license && <span>{g.license}</span>}</div></div></div>;
    default: return <><div className="kpis">{K.map(([i, a, b, c]) => <div key={a} className="kp"><small><Icon n={i} s={14} /> {a}</small><b>{b}</b><em>{c}</em></div>)}</div><div className="synced"><i /> Synced from GitHub {ago(r.ghAt)}</div></>;
  }
}

function problem(v: string, { r }: Ctx) {
  if (!r.problem) return null;
  const q = quote(r.problem);
  switch (v) {
    case "quote": return <div className="x-sec"><div className="x-no"><span>THE PAIN</span><span>WHY WE PICKED IT</span></div><p className="x-q">{q}</p></div>;
    case "card": return <div className="x-pc"><div className="x-tag"><span>Why we picked it</span><Icon n="bolt" s={15} /></div><p>{q}</p><small>This is the problem it fixes. The reel shows it first, then the app.</small></div>;
    case "terminal": return <div className="x-box"><span className="x-lb">┤ why we picked it ├</span><p className="x-pain">{q}</p></div>;
    case "big": return <div className="x-pb"><div className="x-eye mono">THE PROBLEM</div><h2>{q}</h2></div>;
    default: return <div className="why"><span className="mono" style={{ fontSize: 12, opacity: .6, fontWeight: 700 }}>Why we picked it</span><p style={{ fontSize: 19, fontWeight: 700, margin: "8px 0 6px", opacity: 1 }}>{q}</p><p>This is the problem the app fixes. We show it in the reel first, then the app.</p></div>;
  }
}

function compare(v: string, { r }: Ctx) {
  const c = r.compare; if (!c || !c.a || !c.b) return null;
  const pct = Math.max(5, Math.min(100, c.pct || 50));
  switch (v) {
    case "glow": return <div className="x-cg"><div className="x-cgg"><div className="x-cr"><div><span>{c.a}</span><b className="mono">{c.av}</b></div><div className="x-tr"><i style={{ width: "100%" }} /></div></div><div className="x-cr on"><div><span>{c.b}</span><b className="mono">{c.bv}</b></div><div className="x-tr"><i style={{ width: pct + "%" }} /></div></div></div>{c.note && <p className="mono">{c.note}</p>}</div>;
    case "ascii": return <div className="x-box"><span className="x-lb">┤ compare ├</span>{[[c.a, c.av, 100], [c.b, c.bv, pct]].map(([a, b, p]) => <div key={String(a)} className="x-ab"><span>{String(a).toLowerCase()}</span><i>{"█".repeat(Math.round(+p / 4))}</i><em>{b}</em></div>)}{c.note && <p className="x-dim">&gt; {c.note}</p>}</div>;
    default: return <div className="x-cmp">{[[c.a, c.av, 100, true], [c.b, c.bv, pct, false]].map(([a, b, p, l]) => <div key={String(a)}><span>{a}</span><span className={"x-bar" + (l ? " l" : "")} style={{ width: p + "%" }} /><em className="mono">{b}</em></div>)}{c.note && <p className="x-cap mono">{c.note}</p>}</div>;
  }
}

function features(v: string, { r }: Ctx) {
  const f = r.features; if (!f.length) return null;
  switch (v) {
    case "numbered": return <div className="x-sec"><div className="x-no"><span>WHAT IT DOES</span><span>{String(f.length).padStart(2, "0")}</span></div><ol className="x-ft">{f.map((x) => <li key={x}>{x}</li>)}</ol></div>;
    case "cards": return <div className="x-fcs"><div className="x-eye mono">WHAT IT DOES</div><div className="x-fcg">{f.slice(0, 6).map((x, n) => <div key={x} className="x-fc"><div><span className="mono">{String(n + 1).padStart(2, "0")}</span><p>{x}</p></div></div>)}</div></div>;
    case "code": return <div className="x-code mono"><div className="x-ftabs"><span className="on">features.ts</span></div><div className="x-cdg"><div className="x-ln">{[...Array(f.length + 3)].map((_, n) => <span key={n}>{n + 1}</span>)}</div><div className="x-cd"><span className="c">// what {r.name} does</span><br /><span className="kw">export const</span> {r.slug.replace(/[^a-z0-9]/gi, "")} = [<br />{f.map((x) => <span key={x}>&nbsp;&nbsp;<span className="st">&quot;{x}&quot;</span>,<br /></span>)}];</div></div></div>;
    case "tree": return <div className="x-dc"><h3 className="mono"><span>// features.md</span><span>{f.length}</span></h3><div className="x-tree mono">{f.map((x, n) => <div key={x}><span>{n === f.length - 1 ? "└─" : "├─"}</span>{x}</div>)}</div></div>;
    case "terminal": return <div className="x-box"><span className="x-lb">┤ features ├</span><div className="x-tft">{f.map((x) => <div key={x}><span>[✓]</span>{x.toLowerCase()}</div>)}</div></div>;
    default: return <div className="panel"><h3>What it does</h3><ul className="feat">{f.map((x) => <li key={x}><i><Icon n="check" s={14} w={3} /></i><span>{x}</span></li>)}</ul></div>;
  }
}

function install(v: string, { r }: Ctx) {
  const st = steps(r), u = ghUrl(r) + "/releases", p = r.platforms[0] || "Windows";
  switch (v) {
    case "dark": return <div className="x-id"><h3>Install it in a minute</h3><div className="x-os">{(r.platforms.length ? r.platforms : ["Windows"]).slice(0, 4).map((x, n) => <span key={x} className={n ? "" : "on"}>{x}</span>)}</div><ol>{st.map((x) => <li key={x} dangerouslySetInnerHTML={{ __html: x }} />)}</ol><a className="btn" href={u} target="_blank" rel="noreferrer"><Icon n="dl" s={16} /> Download free</a></div>;
    case "terminal": return <div className="x-dc"><h3 className="mono"><span>// install · {p.toLowerCase()}</span><span>{EASE[r.ease].toLowerCase()}</span></h3><div className="x-term mono"><div className="x-wb2"><i /><i /><i /></div><pre>{st.map((x, n) => <span key={x}><span className="c"># {n + 1}.</span> {strip(x)}{"\n"}</span>)}<span className="ok">→ {u.replace("https://", "")}</span></pre></div></div>;
    case "big": return <div className="x-ib"><div className="x-eye mono">INSTALL</div><h2>Ready in <span className="ser">a minute.</span></h2><div className="x-ibx"><div className="x-os2">{(r.platforms.length ? r.platforms : ["Windows"]).slice(0, 4).map((x, n) => <span key={x} className={n ? "" : "on"}>{x}</span>)}</div><ol>{st.map((x, n) => <li key={x}><b className="mono">{String(n + 1).padStart(2, "0")}</b><span dangerouslySetInnerHTML={{ __html: x }} /></li>)}</ol></div></div>;
    default: return <Install platforms={r.platforms} url={ghUrl(r)} />;
  }
}

function languages(v: string, { r }: Ctx) {
  const L = r.gh?.languages || []; if (!L.length) return null;
  switch (v) {
    case "donut": { let a = 0; const cs = ["var(--t)", "var(--m)", "color-mix(in srgb,var(--m) 50%,var(--l))", "var(--l)", "var(--l2)"]; const stops = L.map((l, n) => { const s0 = a; a += l[1]; return `${cs[n]} ${s0}% ${a}%`; }).join(","); return <div className="x-dc"><h3 className="mono"><span>// built with</span><span>{L.length} langs</span></h3><div className="x-donut"><div style={{ background: `conic-gradient(${stops},var(--l2) ${a}% 100%)` }} /><ul className="mono">{L.map((l) => <li key={l[0]}>■ {l[0]} {l[1]}%</li>)}</ul></div></div>; }
    case "ascii": return <div className="x-box"><span className="x-lb">┤ languages ├</span>{L.map((l) => <div key={l[0]} className="x-ab"><span>{l[0].toLowerCase()}</span><i>{"█".repeat(Math.max(1, Math.round(l[1] / 4)))}</i><em>{l[1]}%</em></div>)}</div>;
    default: return <div className="panel"><h3>Built with</h3><div className="lang">{L.map((l, n) => <span key={l[0]} style={{ width: l[1] + "%", background: LC[n] }} />)}</div><div className="lgd">{L.map((l, n) => <span key={l[0]}><i style={{ background: LC[n] }} />{l[0]} {l[1]}%</span>)}</div></div>;
  }
}

function activity(v: string, { r }: Ctx) {
  const w = r.gh?.weeks; if (!w || !w.some(Boolean)) return null;
  const mx = Math.max(...w, 1), tot = w.reduce((a, b) => a + b, 0);
  if (v === "bars") { const last = w.slice(-16); const m2 = Math.max(...last, 1); return <div className="x-t"><div className="x-tag"><span>Commits</span><span>last 16 weeks</span></div><div className="x-big">{n0(r.gh?.commits)}</div><div className="x-spark">{last.map((x, n) => <i key={n} style={{ height: Math.max(6, (x / m2) * 100) + "%" }} />)}</div></div>; }
  return <div className="x-dc"><h3 className="mono"><span>// activity</span><span>{tot} commits · 52 weeks</span></h3><div className="x-heat">{w.map((x, n) => <i key={n} title={`${x} commits`} style={{ opacity: x ? 0.25 + (x / mx) * 0.75 : 0.08 }} />)}</div></div>;
}

function ease(v: string, { r }: Ctx) {
  const d = <div className="ease">{[1, 2, 3, 4, 5].map((n) => <i key={n} className={n <= r.ease ? "on" : ""} />)}</div>;
  const t = r.ease >= 4 ? "No terminal. Download, open, done." : "You will paste a few commands. The steps walk you through it.";
  if (v === "tile") return <div className="x-t"><div className="x-tag"><span>How hard to install</span><span className="pill k">{EASE[r.ease]}</span></div><b className="x-et">{t}</b>{d}</div>;
  return <div className="panel" style={{ padding: 14 }}><div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><b>Install difficulty</b><span className="pill">{EASE[r.ease]}</span></div>{d}<small className="mut">{t}</small></div>;
}

function reel(v: string, { r, s }: Ctx) {
  // the reel video itself (paid orders: shown here as soon as it's made, before Instagram posts it)
  if (r.reelVideo) return <div className="panel"><div className="sh" style={{ marginBottom: 12 }}><h3 style={{ margin: 0 }}>Watch the reel</h3><span className="pill"><Icon n="ig" s={12} /> @{s.instagram}</span></div><video src={r.reelVideo} poster={r.cover || undefined} controls playsInline preload="metadata" style={{ width: "100%", maxHeight: 640, borderRadius: 14, background: "#000", display: "block" }} />{r.reelUrl ? <p className="mut" style={{ fontSize: 13.5, margin: "12px 0 0", textAlign: "center" }}><a href={r.reelUrl} target="_blank" rel="noreferrer">Watch it on Instagram</a>{r.reelViews ? ` · ${r.reelViews} views` : ""}</p> : <p className="mut" style={{ fontSize: 13.5, margin: "12px 0 0", textAlign: "center" }}>Coming soon on <b style={{ color: "var(--t)" }}>@{s.instagram}</b></p>}</div>;
  if (!r.reelUrl) return null;
  switch (v) {
    case "phone": return <a className="x-reel" href={r.reelUrl} target="_blank" rel="noreferrer"><div className="x-rbg" style={{ backgroundImage: `url(${r.cover})` }} /><div className="x-rui"><div className="x-rtop mono"><span>@{s.instagram} · Reel</span>{r.reelViews && <span>{r.reelViews} ▶</span>}</div><span className="x-pl"><Icon n="play" s={26} /></span><div>{r.problem && <span className="pill x-rp">{quote(r.problem).slice(0, 48)}</span>}<h2>{r.hook || r.name}</h2><div className="x-rcm"><b>Comment GITMATE</b> for the link</div></div></div></a>;
    case "card": return <a className="x-rc" href={r.reelUrl} target="_blank" rel="noreferrer"><span className="x-rth" style={{ backgroundImage: `url(${r.cover})` }}><i><Icon n="play" s={14} /></i></span><div><span className="x-eye mono">As seen on @{s.instagram}</span><b>{r.reelViews ? r.reelViews + " views" : "Watch the reel"}</b><small>Comment GITMATE on the reel for the link</small></div></a>;
    default: return <div className="panel"><div className="sh" style={{ marginBottom: 12 }}><h3 style={{ margin: 0 }}>Watch the reel</h3><span className="pill"><Icon n="ig" s={12} /> @{s.instagram}</span></div><a className="reel" href={r.reelUrl} target="_blank" rel="noreferrer" style={{ display: "block" }}><img src={px(r.cover, 640)} alt="" loading="lazy" /><div className="ov"><span className="mono" style={{ fontSize: 11, fontWeight: 700 }}>@{s.instagram}</span><b>{r.hook}</b></div><span className="pl"><Icon n="play" s={26} /></span></a><p className="mut" style={{ fontSize: 13.5, margin: "12px 0 0", textAlign: "center" }}>Comment <b style={{ color: "var(--t)" }}>GITMATE</b> on the reel to get the link in your DM</p></div>;
  }
}

function builder(v: string, { r }: Ctx) {
  const g = r.gh, o = owner(r.repo), n = g?.contributors || 0;
  if (v === "card") return <a className="x-t x-bl" href={`https://github.com/${o}`} target="_blank" rel="noreferrer"><div className="x-tag"><span>The builder</span>{n > 1 && <span>{n} helped</span>}</div><b>@{o}</b><small className="mut">{r.fromDm ? "Sent us this repo in a DM" : "Found by git.mate"}</small></a>;
  return <div className="panel"><h3>The builder</h3><a className="who" href={`https://github.com/${o}`} target="_blank" rel="noreferrer"><span className="av" style={{ borderRadius: "50%" }}>{g?.avatar ? <img src={g.avatar} alt="" /> : o[0].toUpperCase()}</span><div><b>@{o}</b><div className="mut" style={{ fontSize: 13.5 }}>{r.fromDm ? "Sent us this repo in a DM" : "Found by git.mate"}</div></div></a><small className="mut" style={{ display: "block", marginTop: 10 }}>{n0(n)} contributor{n === 1 ? "" : "s"}{g?.createdAt ? ` · started ${ago(g.createdAt)}` : ""}</small></div>;
}

function cert(_v: string, { r, s }: Ctx) {
  const g = r.gh;
  return <div className="x-cert"><div><div className="x-ctop mono"><span>GIT.MATE {r.featured ? "FEATURE" : "PICK"}</span><span>{new Date(r.addedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }).toUpperCase()}</span></div>
    <h3>{r.featured ? "Featured" : "Picked"} on @{s.instagram}.{r.reelViews && <><br /><span className="ser">Seen by {r.reelViews} people.</span></>}</h3>
    {g && <div className="x-cg2">{[["stars", k(g.stars)], ["forks", k(g.forks)], ["contributors", n0(g.contributors)], ["latest", g.version || "—"]].map(([a, b]) => <div key={a}><small className="mono">{a}</small><b>{b}</b></div>)}</div>}
    <div className="x-cfoot"><span>Built by <b>@{owner(r.repo)}</b>{g?.contributors && g.contributors > 1 ? ` + ${g.contributors - 1} contributors` : ""}</span><Copy text={`https://gitmate.site/r/${r.slug}`} /></div></div></div>;
}

function share(_v: string, { r }: Ctx) {
  return <div className="panel"><h3>Share it</h3><div style={{ display: "flex", gap: 8, alignItems: "center", background: "var(--l2)", border: "1px solid var(--l)", borderRadius: 12, padding: "6px 6px 6px 12px" }}><span className="mono" style={{ fontSize: 12.5, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>gitmate.site/r/{r.slug}</span><Copy text={`https://gitmate.site/r/${r.slug}`} /></div></div>;
}

function cta(v: string, { s }: Ctx) {
  const price = <>{s.regular > s.price && <s style={{ opacity: .5 }}>${s.regular}</s>} ${s.price}{s.bogo ? " + 1 free" : ""}</>;
  switch (v) {
    case "band": return <div className="x-band"><b>Built something like this?</b><Link className="btn" href="/feature">Get featured · {price}</Link></div>;
    case "terminal": return <Link className="x-cmd x-tcta" href="/feature">guest@gitmate:~$ <b>gitmate submit your-repo</b> <span className="x-dim"># reel + this page · {price}</span> <span className="x-cur" /></Link>;
    case "big": return <div className="x-cb"><div className="x-eye mono">YOUR REPO NEXT</div><h2>Get a page like this.</h2><Link className="btn x-wb" href="/feature">Get featured · {price}</Link></div>;
    default: return <div className="promo" style={{ marginTop: 0 }}><b>Built something too?</b><p>Send your repo link. We make the reel and the page.</p><Link className="btn" href="/feature">Get featured · ${s.price}</Link></div>;
  }
}

function more(_v: string, { sim }: Ctx) {
  if (!sim.length) return null;
  return <div className="x-more"><div className="sh"><h2>More like this</h2><Link href="/search">See all</Link></div><div className="row">{sim.map((x) => <Card key={x.slug} r={x} hideAbout />)}</div></div>;
}

const MAP: Record<string, (v: string, c: Ctx) => React.ReactNode> = { hero, gallery, stats, problem, compare, features, install, languages, activity, ease, reel, builder, cert, share, cta, more };
export function Widget({ i, ctx }: { i: Item; ctx: Ctx }) {
  const f = MAP[i.w]; if (!f) return null;
  const out = f(i.v, ctx);
  return out ? <div className={`x-w xw-${i.w} xw-${i.w}-${i.v}`}>{out}</div> : null;
}
