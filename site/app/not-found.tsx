import Link from "next/link";
import { Card, Footer, Icon, Nav, Tabs } from "@/components/ui";
import { LostPath } from "@/components/client";
import { base } from "@/lib/site";
import { k } from "@/lib/format";
export const metadata = { title: "Page not found", robots: { index: false } };

export default async function NotFound() {
  const { repos, settings } = await base();
  const pick = [...repos].sort(() => Math.random() - 0.5).slice(0, 4);
  const top = [...repos].sort((a, b) => (b.gh?.stars || 0) - (a.gh?.stars || 0))[0];
  return (
    <div className="wrap">
      <Nav ig={settings.instagram} count={repos.length} />
      <section className="nf">
        <div className="nf-big" aria-label="404">
          <span>4</span><span className="nf-bead"><i>&gt;_</i></span><span>4</span>
        </div>
        <h1>This repo <span className="ser">wandered off.</span></h1>
        <p className="mut">The page you opened doesn’t exist, or it moved. No stress, mate. There are {repos.length} free apps waiting for you.</p>
        <div className="nf-term mono" aria-hidden="true">
          <div className="nf-tb"><i /><i /><i /><span>git.mate</span></div>
          <div><b>~ $</b> git mate open <LostPath /></div>
          <div className="er">✗ error 404: nothing lives here</div>
          {top && <div className="ok">✓ suggestion: {top.name} · ★ {k(top.gh?.stars)} · {top.hook}</div>}
          <div><b>~ $</b> <span className="cur" /></div>
        </div>
        <form className="ehs nf-s" action="/search"><Icon n="search" s={19} /><input name="q" placeholder="Search apps instead…" aria-label="Search" /><button className="btn sm">Search</button></form>
        <div className="acts" style={{ justifyContent: "center", marginTop: 14 }}><Link className="btn" href="/">Take me home</Link><Link className="btn g" href="/search">Browse all apps</Link></div>
      </section>
      {pick.length > 0 && <section className="sec"><div className="sh"><h2>Try one of these</h2><Link href="/search">See all</Link></div><div className="feed">{pick.map((r) => <Card key={r.slug} r={r} />)}</div></section>}
      <Footer ig={settings.instagram} />
      <Tabs />
    </div>
  );
}
