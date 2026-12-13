import Link from "next/link";
import { notFound } from "next/navigation";
import { Copy, Gallery, Install } from "@/components/client";
import { Av, Card, Footer, Icon, Nav, PI, Tabs, Ticker } from "@/components/ui";
import { getRepo } from "@/lib/db";
import { ago, EASE, k, n0, owner } from "@/lib/format";
import { base } from "@/lib/site";
export const revalidate = 300;

type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P) {
  const r = await getRepo((await params).slug);
  if (!r) return {};
  return { title: `${r.name}: ${r.hook}`, description: r.about, openGraph: { images: r.cover ? [r.cover] : [] } };
}

export default async function RepoPage({ params }: P) {
  const { slug } = await params;
  const r = await getRepo(slug);
  if (!r || r.status !== "live") notFound();
  const { repos, settings } = await base();
  const g = r.gh;
  const url = `https://github.com/${r.repo}`;
  const lc = ["var(--t)", "var(--m)", "color-mix(in srgb,var(--m) 50%,var(--l))", "var(--l)", "var(--l2)"];
  const K: [string, string, string, string][] = [
    ["star", "Stars", k(g?.stars), "on GitHub"], ["fork", "Forks", k(g?.forks), "copies of the code"],
    ["issue", "Open issues", k(g?.issues), "bugs and ideas"], ["pr", "Open PRs", k(g?.prs), "changes in review"],
    ["commit", "Commits", n0(g?.commits), "last " + ago(g?.pushedAt)], ["people", "Contributors", n0(g?.contributors), "people who helped"],
    ["tag", "Releases", g?.releases ? String(g.releases) : "—", g?.version || "no release yet"], ["law", "License", g?.license || "See repo", g?.license ? "open source" : "check the repo"],
    ["clock", "Last update", ago(g?.pushedAt) || "—", "actively built"], ["reel", "Reel views", r.reelViews || "—", "on @" + settings.instagram],
  ];
  const sim = repos.filter((x) => x.slug !== r.slug && (x.category === r.category || x.platforms.some((p) => r.platforms.includes(p)))).slice(0, 8);
  const nCt = g?.contributors || 0;
  return (
    <div className="wrap">
      <Ticker repos={repos} />
      <Nav count={repos.length} ig={settings.instagram} />
      <div className="crumb"><Link href="/">Explore</Link>/<Link href={`/search?c=${encodeURIComponent(r.category)}`}>{r.category}</Link>/<span>{r.name}</span></div>
      <section className="rh">
        <div className="info">
          <div className="rtitle"><Av r={r} /><div><h1>{r.name}</h1><small>github.com/{r.repo}</small></div></div>
          <p className="rq" style={{ marginTop: 16 }}>{r.about}</p>
          <div className="plats" style={{ margin: "14px 0" }}>{r.platforms.map((p) => <span key={p} className="pill"><Icon n={PI[p] || "grid"} s={12} /> {p}</span>)}<span className="pill">Free</span>{r.featured && <span className="pill k">★ Featured</span>}{r.fromDm && <span className="pill">From our DMs</span>}</div>
          <div className="acts"><a className="btn" href={url} target="_blank" rel="noreferrer"><Icon n="gh" s={18} /> Get it free</a><a className="btn g" href={url + "/stargazers"} target="_blank" rel="noreferrer"><Icon n="star" s={17} /> Star</a>{r.reelUrl && <a className="btn g" href={r.reelUrl} target="_blank" rel="noreferrer"><Icon n="play" s={15} /> Reel</a>}</div>
          <div className="panel" style={{ marginTop: 16, padding: 14 }}><div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><b>Install difficulty</b><span className="pill">{EASE[r.ease]}</span></div><div className="ease">{[1, 2, 3, 4, 5].map((n) => <i key={n} className={n <= r.ease ? "on" : ""} />)}</div><small className="mut">{r.ease >= 4 ? "No terminal. Download, open, done." : "You will paste a few commands. The steps below walk you through it."}</small></div>
        </div>
        <Gallery images={r.images.length ? r.images : [r.cover]} name={r.name} />
      </section>
      <div className="kpis">{K.map(([i, a, b, c]) => <div key={a} className="kp"><small><Icon n={i} s={14} /> {a}</small><b>{b}</b><em>{c}</em></div>)}</div>
      <div className="synced"><i /> Synced from GitHub {ago(r.ghAt)}</div>
      <div className="rgrid">
        <div>
          {r.features.length > 0 && <div className="panel"><h3>What it does</h3><ul className="feat">{r.features.map((f) => <li key={f}><i><Icon n="check" s={14} w={3} /></i><span>{f}</span></li>)}</ul></div>}
          {r.problem && <div className="why"><span className="mono" style={{ fontSize: 12, opacity: .6, fontWeight: 700 }}>Why we picked it</span><p style={{ fontSize: 19, fontWeight: 700, margin: "8px 0 6px", opacity: 1 }}>{/^["“]/.test(r.problem) ? r.problem : `“${r.problem}”`}</p><p>This is the problem the app fixes. We show it in the reel first, then the app.</p></div>}
          {!!g?.languages.length && <div className="panel"><h3>Built with</h3><div className="lang">{g.languages.map((l, n) => <span key={l[0]} style={{ width: l[1] + "%", background: lc[n] }} />)}</div><div className="lgd">{g.languages.map((l, n) => <span key={l[0]}><i style={{ background: lc[n] }} />{l[0]} {l[1]}%</span>)}</div></div>}
          <Install platforms={r.platforms} url={url} />
        </div>
        <div>
          {r.reelUrl && <div className="panel"><div className="sh" style={{ marginBottom: 12 }}><h3 style={{ margin: 0 }}>Watch the reel</h3><span className="pill"><Icon n="ig" s={12} /> @{settings.instagram}</span></div><a className="reel" href={r.reelUrl} target="_blank" rel="noreferrer" style={{ display: "block" }}><img src={r.cover} alt="" /><div className="ov"><span className="mono" style={{ fontSize: 11, fontWeight: 700 }}>@{settings.instagram}</span><b>{r.hook}</b></div><span className="pl"><Icon n="play" s={26} /></span></a><p className="mut" style={{ fontSize: 13.5, margin: "12px 0 0", textAlign: "center" }}>Comment <b style={{ color: "var(--t)" }}>GITMATE</b> on the reel to get the link in your DM</p></div>}
          <div className="panel"><h3>The builder</h3><a className="who" href={`https://github.com/${owner(r.repo)}`} target="_blank" rel="noreferrer"><span className="av" style={{ borderRadius: "50%" }}>{g?.avatar ? <img src={g.avatar} alt="" /> : owner(r.repo)[0].toUpperCase()}</span><div><b>@{owner(r.repo)}</b><div className="mut" style={{ fontSize: 13.5 }}>{r.fromDm ? "Sent us this repo in a DM" : "Found by git.mate"}</div></div></a>
            <small className="mut" style={{ display: "block", marginTop: 10 }}>{n0(nCt)} contributor{nCt === 1 ? "" : "s"}{g?.createdAt ? ` · started ${ago(g.createdAt)}` : ""}</small></div>
          <div className="panel"><h3>Share it</h3><div style={{ display: "flex", gap: 8, alignItems: "center", background: "var(--l2)", border: "1px solid var(--l)", borderRadius: 12, padding: "6px 6px 6px 12px" }}><span className="mono" style={{ fontSize: 12.5, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>gitmate.site/r/{r.slug}</span><Copy text={`https://gitmate.site/r/${r.slug}`} /></div></div>
          <div className="promo" style={{ marginTop: 0 }}><b>Built something too?</b><p>Send your repo link. We make the reel and the page.</p><Link className="btn" href="/feature">Get featured · ${settings.price}</Link></div>
        </div>
      </div>
      {sim.length > 0 && <><div className="sec" style={{ paddingBottom: 6 }}><div className="sh"><h2>More like this</h2><Link href="/search">See all</Link></div></div><div className="row">{sim.map((x) => <Card key={x.slug} r={x} hideAbout />)}</div></>}
      <Footer ig={settings.instagram} />
      <div className="sticky"><a className="btn" href={url} target="_blank" rel="noreferrer"><Icon n="gh" s={18} /> Get it free</a></div>
      <Tabs />
    </div>
  );
}
