import Link from "next/link";
import type { Repo, Settings } from "@/lib/types";
import { Av, Card, Footer, Icon, Nav, Tabs, Ticker } from "./ui";
import { k } from "@/lib/format";
import { topReels } from "@/lib/site";

type Col = { id: string; title: string; items: Repo[] };
export default function Explore({ repos, settings, totalStars, cols }: { repos: Repo[]; settings: Settings; totalStars: number; cols: Col[] }) {
  const ig = settings.instagram;
  const top = [...repos].sort((a, b) => (b.gh?.stars || 0) - (a.gh?.stars || 0));
  const mx = top[0]?.gh?.stars || 1;
  const spot = repos.find((r) => r.featured) || top[0];
  const cats: Record<string, number> = {}; repos.forEach((r) => (cats[r.category] = (cats[r.category] || 0) + 1));
  const fan = [repos[1], repos[0], repos.find((r) => r.platforms.includes("Android")) || repos[2]].filter(Boolean) as Repo[];
  const feed = [...repos.filter((r) => r.featured), ...repos.filter((r) => !r.featured)];
  return (
    <div className="wrap">
      <Ticker repos={repos} />
      <Nav on="home" count={repos.length} ig={ig} />
      <section className="hero">
        <div>
          <span className="pill"><Icon n="bolt" s={12} /> {repos.length} repos, picked by hand</span>
          <h1 style={{ marginTop: 14 }}>Free apps that<br /><span className="ser">replace</span> the ones<br />you hate.</h1>
          <p className="lead">Open-source tools from our Instagram reels, shown with real screenshots, real GitHub numbers and install steps anyone can follow.</p>
          <form className="hs" action="/search"><Icon n="search" s={19} /><input name="q" placeholder="Try: AirDrop for Windows" aria-label="Search" /><button className="btn sm">Search</button></form>
          <div className="hstats"><div><b>{k(totalStars)}</b><small>GitHub stars across listed repos</small></div><div><b>{topReels(repos, 1)[0].v}</b><small>views on our best reel</small></div><div><b>${settings.price}</b><small>to get your repo featured</small></div></div>
        </div>
        {fan.length === 3 && <div className="fan" aria-hidden="true">
          <div className="sc s1"><img src={fan[0].images[0] || fan[0].cover} alt="" /></div>
          <div className="sc s2"><img src={fan[1].images[0] || fan[1].cover} alt="" /></div>
          <div className="sc s3"><img src={fan[2].cover} alt="" /></div>
          <div className="fl f1"><Av r={fan[1]} /> ★ {k(fan[1].gh?.stars)} stars</div>
          <div className="fl f2"><Icon n="check" s={15} w={3} /> 1-click install</div>
          <div className="fl f3"><Icon n="reel" s={15} /> Seen on @{ig}</div>
        </div>}
      </section>
      <div className="sec" style={{ paddingBottom: 6, paddingTop: 14 }}><div className="sh"><h3 style={{ margin: 0 }}>Fresh from the reels</h3><Link href="/search?sort=new">See all</Link></div></div>
      <div className="stories">{repos.slice(0, 16).map((r, i) => <Link key={r.slug} className="st" href={`/r/${r.slug}`}><div className="ring"><div><img src={r.icon || r.cover} alt="" /></div></div>{i < 3 && <i className="new">NEW</i>}<span>{r.name}</span></Link>)}</div>
      {spot && <>
        <div className="sec" style={{ paddingBottom: 10 }}><div className="sh"><h2>Repo of the day</h2></div></div>
        <section className="spot">
          <div>
            <div className="lab"><span className="pill" style={{ background: "#232325", color: "#fff" }}><Icon n="star" s={12} /> Pick of the day</span><span className="pill" style={{ background: "#232325", color: "#fff" }}>{spot.category}</span></div>
            <h2>{spot.name}</h2>
            <p>{spot.features.slice(0, 2).join(". ") || spot.about}</p>
            <div className="mrow"><div><b>★ {k(spot.gh?.stars)}</b><small>stars</small></div><div><b>{k(spot.gh?.contributors)}</b><small>contributors</small></div><div><b>{(spot.gh?.version || "—").replace(/^.*?(v?\d[\w.]*).*$/, "$1")}</b><small>latest</small></div></div>
            <div className="acts"><Link className="btn" href={`/r/${spot.slug}`}>See the app</Link>{spot.reelUrl && <a className="btn g" href={spot.reelUrl} target="_blank" rel="noreferrer"><Icon n="play" s={14} /> Watch reel</a>}</div>
          </div>
          <div className="laptop"><div className="lid"><img src={spot.images[1] || spot.images[0] || spot.cover} alt={`${spot.name} screenshot`} /></div><div className="base" /></div>
        </section>
      </>}
      <section className="sec">
        <div className="chips" style={{ marginBottom: 12 }}><Link href="/search"><span className="on" style={{ display: "inline-flex" }}>For you</span></Link>{Object.entries(cats).map(([c, n]) => <Link key={c} href={`/search?c=${encodeURIComponent(c)}`}><span>{c} <em>{n}</em></span></Link>)}</div>
        <div className="fbar"><span className="mut" style={{ fontSize: 14 }}>{repos.length} apps · updated daily</span><Link className="sel" href="/search?sort=stars">Most stars <Icon n="list" s={14} /></Link></div>
        <div className="feed">
          {feed.slice(0, 5).map((r) => <Card key={r.slug} r={r} />)}
          <div className="promo">
            <div className="ph3">{repos.slice(1, 4).map((r) => <img key={r.slug} src={r.cover} alt="" />)}</div>
            <b>Built something? Get a reel and a page here.</b>
            <p>Just send the repo link. {settings.bogo ? `Launch offer: 2 repos for $${settings.price}.` : `$${settings.price}, one time.`}</p>
            <Link className="btn" href="/feature">Feature my repo · ${settings.price}</Link>
          </div>
          {feed.slice(5).map((r) => <Card key={r.slug} r={r} />)}
        </div>
      </section>
      <section className="sec" style={{ paddingTop: 0 }}><div className="duo">
        <div><div className="sh"><h2>Most starred here</h2></div><div className="lb">{top.slice(0, 7).map((r, i) => <Link key={r.slug} className="lbr" href={`/r/${r.slug}`}><span className="rk">{i + 1}</span><Av r={r} /><div><b>{r.name}</b><div className="bar"><i style={{ width: Math.max(3, ((r.gh?.stars || 0) / mx) * 100) + "%" }} /></div></div><em>★ {k(r.gh?.stars)}</em></Link>)}</div></div>
        <div><div className="sh"><h2>Collections</h2><Link href="/collections">All boards</Link></div><div className="boards" style={{ gridTemplateColumns: "repeat(2,minmax(0,1fr))" }}>{cols.slice(0, 4).map((c) => <BoardTile key={c.id} c={c} />)}</div></div>
      </div></section>
      <section className="band">
        <div><span className="pill"><Icon n="ig" s={12} /> @{ig}</span><h2 style={{ marginTop: 12 }}>One useful repo,<br />every day, in 30 seconds.</h2><p className="mut" style={{ margin: "10px 0 18px", maxWidth: 440 }}>Every app here started as a reel. Comment GITMATE under any reel and we send you the link.</p>
          <div className="acts"><a className="btn" href={`https://instagram.com/${ig}`} target="_blank" rel="noreferrer"><Icon n="ig" s={16} /> Follow on Instagram</a><Link className="btn o" href="/feature">Get featured</Link></div></div>
        {repos[1] && <div style={{ position: "relative", padding: "10px 30px" }}><div className="iphone"><div className="in"><img src={repos[1].images[0] || repos[1].cover} alt="" /><div className="ov"><b>{repos[1].hook}</b>@{ig} · Follow</div></div></div><div className="cmt">GITMATE 🙏</div><div className="cmt r">Link sent to your DM ✓</div></div>}
      </section>
      <Footer ig={ig} />
      <Tabs on="home" />
    </div>
  );
}
export function BoardTile({ c }: { c: Col }) {
  return <Link className="board" href={`/c/${c.id}`}><div className="col">{c.items.slice(0, 3).map((r) => <div key={r.slug}><img src={r.cover} alt="" loading="lazy" /></div>)}</div><b>{c.title}</b><small>{c.items.length} apps · by git.mate</small></Link>;
}
