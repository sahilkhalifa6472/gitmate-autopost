import Link from "next/link";
import type { Repo, Settings } from "@/lib/types";
import { Av, Card, Footer, Icon, Nav, Tabs, Ticker } from "./ui";
import { isGif, k, px } from "@/lib/format";
import { topReels } from "@/lib/site";
import { Fit } from "./ui";
import FeedMore from "./FeedMore";
import { initials, palette } from "@/lib/palette";

// "Fresh from the reels" circle: slug colours + the app icon (or the owner's avatar), initials underneath.
// Drawn with HTML/CSS in the page (it used to be an image drawn on the server per listing, which came out blank
// whenever the database was slow or down).
function Hl({ r }: { r: Repo }) {
  const [a, b, c] = palette(r.slug);
  const pic = r.icon || r.gh?.avatar;
  return (
    <div className="hl" style={{ background: `linear-gradient(140deg, ${a} 0%, ${b} 55%, ${c} 100%)` }}>
      <b>{initials(r.name || r.slug)}</b>
      {pic && <img className="hl-av" src={px(pic, 96)} alt={`${r.name} icon`} loading="lazy" />}
    </div>
  );
}

type Col = { id: string; title: string; items: Repo[] };
export default function Explore({ repos, settings, totalStars, cols }: { repos: Repo[]; settings: Settings; totalStars: number; cols: Col[] }) {
  const ig = settings.instagram;
  const top = [...repos].sort((a, b) => (b.gh?.stars || 0) - (a.gh?.stars || 0));
  const mx = top[0]?.gh?.stars || 1;
  const spot = repos.find((r) => r.featured) || top[0];
  const cats: Record<string, number> = {}; repos.forEach((r) => (cats[r.category] = (cats[r.category] || 0) + 1));
  const topCats = Object.entries(cats).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([c]) => c);
  const withImg = top.filter((r) => r.cover);
  const half = Math.ceil(Math.min(withImg.length, 20) / 2);
  const rowA = withImg.slice(0, half), rowB = withImg.slice(half, half * 2).length >= 3 ? withImg.slice(half, half * 2) : withImg.slice(0, half).reverse();
  const feed = [...repos.filter((r) => r.featured), ...repos.filter((r) => !r.featured)];
  return (
    <div className="wrap">
      <Ticker repos={repos} />
      <Nav on="home" count={repos.length} ig={ig} />
      <section className="ehero">
        <div className="ein">
          <span className="ek">The open-source app shelf</span>
          <h1>Good apps,<span className="ser">no price tag.</span></h1>
          <p>Hand-picked GitHub repos for normal people. Real screenshots, real stars, one-tap install.</p>
          <form className="ehs" action="/search"><Icon n="search" s={19} /><input name="q" placeholder="Try: AirDrop for Windows" aria-label="Search" /><button className="btn sm">Search</button></form>
          <div className="etags">{topCats.map((c) => <Link key={c} href={`/search?c=${encodeURIComponent(c)}`}>{c}</Link>)}</div>
        </div>
        <div className="erows" aria-label="Apps on git.mate">
          {[rowA, rowB].map((row, ri) => <div key={ri} className={`erow ${ri ? "b" : "a"}`}><div className="etrack" style={{ animationDuration: `${Math.max(60, row.length * (ri ? 9 : 8))}s` }}>{[...row, ...row].map((r, i) => (
            <Link key={r.slug + i} className="ecard" href={`/r/${r.slug}`} tabIndex={i >= row.length ? -1 : undefined} aria-hidden={i >= row.length ? true : undefined}>
              <div className="eph"><Fit src={r.images.find((u) => !isGif(u)) || r.cover} eager={i < 6} alt={`${r.name} screenshot`} /><i>{r.category}</i></div>
              <div className="em"><b>{r.name}</b><span>★ {k(r.gh?.stars)}</span></div>
              <small>{r.hook || r.about}</small>
            </Link>))}</div></div>)}
        </div>
      </section>
      <div className="sec" style={{ paddingBottom: 6, paddingTop: 14 }}><div className="sh"><h3 style={{ margin: 0 }}>Fresh from the reels</h3><Link href="/search?sort=new">See all</Link></div></div>
      <div className="stories">{repos.slice(0, 16).map((r, i) => <Link key={r.slug} className="st" href={`/r/${r.slug}`}><div className="ring"><Hl r={r} /></div>{i < 3 && <i className="new">NEW</i>}<span>{r.name}</span></Link>)}</div>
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
          <div className="laptop"><div className="lid"><img src={px(spot.images.filter((u) => !isGif(u))[1] || spot.cover, 828)} loading="lazy" alt={`${spot.name} screenshot`} /></div><div className="base" /></div>
        </section>
      </>}
      <section className="sec">
        <div className="chips" style={{ marginBottom: 12 }}><Link href="/search"><span className="on" style={{ display: "inline-flex" }}>For you</span></Link>{Object.entries(cats).map(([c, n]) => <Link key={c} href={`/search?c=${encodeURIComponent(c)}`}><span>{c} <em>{n}</em></span></Link>)}</div>
        <div className="fbar"><span className="mut" style={{ fontSize: 14 }}>{repos.length} apps · updated daily</span><Link className="sel" href="/search?sort=stars">Most stars <Icon n="list" s={14} /></Link></div>
        <div className="feed">
          {feed.slice(0, 5).map((r) => <Card key={r.slug} r={r} />)}
          <div className="promo">
            <div className="ph3">{repos.slice(1, 4).map((r) => <img key={r.slug} src={px(r.cover, 256)} alt="" loading="lazy" />)}</div>
            <b>Built something? Get a reel and a page here.</b>
            <p>Just send the repo link. {settings.bogo ? `Launch offer: 2 repos for $${settings.price}.` : `$${settings.price}, one time.`}</p>
            <Link className="btn" href="/feature">Feature my repo · ${settings.price}</Link>
          </div>
          {feed.slice(5, 14).map((r) => <Card key={r.slug} r={r} />)}
          <FeedMore repos={feed.slice(14).map(lite)} />
        </div>
      </section>
      <section className="sec" style={{ paddingTop: 0 }}><div className="duo">
        <div><div className="sh"><h2>Most starred here</h2></div><div className="lb">{top.slice(0, 7).map((r, i) => <Link key={r.slug} className="lbr" href={`/r/${r.slug}`}><span className="rk">{i + 1}</span><Av r={r} /><div><b>{r.name}</b><div className="bar"><i style={{ width: Math.max(3, ((r.gh?.stars || 0) / mx) * 100) + "%" }} /></div></div><em>★ {k(r.gh?.stars)}</em></Link>)}</div></div>
        <div><div className="sh"><h2>Collections</h2><Link href="/collections">All boards</Link></div><div className="boards" style={{ gridTemplateColumns: "repeat(2,minmax(0,1fr))" }}>{cols.slice(0, 4).map((c) => <BoardTile key={c.id} c={c} />)}</div></div>
      </div></section>
      <section className="band">
        <div><span className="pill"><Icon n="ig" s={12} /> @{ig}</span><h2 style={{ marginTop: 12 }}>One useful repo,<br />every day, in 30 seconds.</h2><p className="mut" style={{ margin: "10px 0 18px", maxWidth: 440 }}>Every app here started as a reel. Comment GITMATE under any reel and we send you the link.</p>
          <div className="acts"><a className="btn" href={`https://instagram.com/${ig}`} target="_blank" rel="noreferrer"><Icon n="ig" s={16} /> Follow on Instagram</a><Link className="btn o" href="/feature">Get featured</Link></div></div>
        {repos[1] && <div style={{ position: "relative", padding: "10px 30px" }}><div className="iphone"><div className="in"><img src={px(repos[1].cover, 640)} alt="" loading="lazy" /><div className="ov"><b>{repos[1].hook}</b>@{ig} · Follow</div></div></div><div className="cmt">GITMATE 🙏</div><div className="cmt r">Link sent to your DM ✓</div></div>}
      </section>
      <Footer ig={ig} />
      <Tabs on="home" />
    </div>
  );
}
// only what a feed card shows, so the page doesn't ship every repo's full data
const lite = (r: Repo): Repo => ({ slug: r.slug, repo: r.repo, name: r.name, hook: r.hook, about: r.about.length > 140 ? r.about.slice(0, 140) : r.about, problem: "", category: r.category, platforms: (r.platforms || []).slice(0, 3), ease: r.ease, features: [], images: r.images.slice(0, 6), cover: r.cover, icon: r.icon, featured: r.featured, fromDm: r.fromDm, reelViews: r.reelViews, status: r.status, addedAt: "", gh: r.gh ? { ...r.gh, weeks: undefined, languages: [], topics: [], description: "" } : undefined });
export function BoardTile({ c }: { c: Col }) {
  return <Link className="board" href={`/c/${c.id}`}><div className="col">{c.items.slice(0, 3).map((r) => <div key={r.slug}><img src={px(r.cover, 384)} alt={r.name} loading="lazy" /></div>)}</div><b>{c.title}</b><small>{c.items.length} apps · by git.mate</small></Link>;
}
