import Link from "next/link";
import Slides from "./Slides";
import type { Repo } from "@/lib/types";
import { I } from "./icons";
import { ago, isGif, k, owner, px } from "@/lib/format";

import { ThemeToggle } from "./Theme";
export function Icon({ n, s = 20, w = 2 }: { n: string; s?: number; w?: number }) {
  return <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: I[n] || "" }} />;
}
export const PI: Record<string, string> = { Windows: "win", Mac: "mac", Android: "and", Linux: "lin", "Android TV": "tv", iOS: "mac", Web: "grid", CLI: "commit" };

export function Av({ r, round }: { r: Repo; round?: boolean }) {
  const src = r.icon || r.gh?.avatar;
  return <span className="av" style={round ? { borderRadius: "50%" } : undefined}>{src ? <img src={px(src, 96)} alt="" loading="lazy" /> : r.name[0]}</span>;
}

export function Ticker({ repos }: { repos: Repo[] }) {
  if (!repos.length) return null;
  const items = [...repos, ...repos];
  return <div className="tick" aria-hidden="true"><div style={{ animationDuration: `${Math.max(40, repos.length * 5)}s` }}>{items.map((r, i) => <span key={i}><b>{r.name}</b> · ★ {k(r.gh?.stars)} · updated {ago(r.gh?.pushedAt)}</span>)}</div></div>;
}

export function Nav({ on, count, ig }: { on?: string; count?: number; ig: string }) {
  const L = [["/", "Explore", "home"], ["/search", "Categories", "search"], ["/collections", "Collections", "boards"], ["/blog", "Blog", "blog"], ["/feature", "Get featured", "feature"]];
  return (
    <header className="nav">
      <Link className="logo" href="/"><span className="bead">&gt;_</span>git.mate</Link>
      <nav className="nl">{L.map(([h, l, k2]) => <Link key={h} href={h} className={on === k2 ? "on" : ""}>{l}</Link>)}</nav>
      <Link className="srch" href="/search"><Icon n="search" s={17} /><span>Search {count ? count + " hand-picked apps" : "apps"}</span><kbd>/</kbd></Link>
      <div className="nr">
        <ThemeToggle />
        <Link className="ib mob" href="/blog" aria-label="Blog"><Icon n="book" s={21} /></Link>
        <Link className="ib mob" href="/search" aria-label="Search"><Icon n="search" s={21} /></Link>
        <a className="btn sm igb" href={`https://instagram.com/${ig}`} target="_blank" rel="noreferrer"><Icon n="ig" s={16} /> Follow</a>
      </div>
    </header>
  );
}

export function Tabs({ on }: { on?: string }) {
  const T = [["/", "home", "Home", "home"], ["/search", "search", "Search", "search"], ["/feature", "plus", "", "feature"], ["/collections", "grid", "Boards", "boards"], ["/submit", "up", "Submit", "submit"]];
  return <nav className="tabs" aria-label="Main">{T.map(([h, i, l, k2]) => <Link key={h} href={h} aria-label={l || "Get featured"} className={`${on === k2 ? "on" : ""} ${k2 === "feature" ? "plus" : ""}`}><Icon n={i} s={21} />{l}</Link>)}</nav>;
}

export function Footer({ ig }: { ig: string }) {
  return (
    <footer className="foot">
      <div>
        <Link className="logo" href="/"><span className="bead">&gt;_</span>git.mate</Link>
        <p style={{ margin: "10px 0 14px", maxWidth: 340 }}>Hand-picked open-source apps from the @{ig} reels. A human opens every repo before it goes live here.</p>
        <a className="btn sm" href={`https://instagram.com/${ig}`} target="_blank" rel="noreferrer"><Icon n="ig" s={16} /> Follow @{ig}</a>
        <a className="btn sm" style={{ marginLeft: 8 }} href="https://www.youtube.com/@gitmatedev" target="_blank" rel="noreferrer" aria-label="git.mate on YouTube"><svg width="20" height="14" viewBox="0 0 28 20" aria-hidden="true"><rect width="28" height="20" rx="5" fill="#FF0000" /><path d="M11 5.5v9l7.5-4.5z" fill="#fff" /></svg> YouTube</a>
      </div>
      <div className="fcols">
        <div><b>Explore</b><Link href="/">Trending</Link><Link href="/search?sort=new">New this week</Link><Link href="/search?sort=stars">Most starred</Link><Link href="/collections">Collections</Link><Link href="/blog">Blog</Link><Link href="/blog?t=weekly">Top repos this week</Link></div>
        <div><b>Apps for</b><Link href="/search?p=Windows">Windows</Link><Link href="/search?p=Mac">Mac</Link><Link href="/search?p=Android">Android</Link><Link href="/search?p=Linux">Linux</Link></div>
        <div><b>Builders</b><Link href="/feature">Get featured</Link><Link href="/submit">Submit a repo</Link></div>
        <div><b>git.mate</b><a href={`https://instagram.com/${ig}`}>Instagram</a><a href="https://www.youtube.com/@gitmatedev">YouTube</a><Link href="/about">About</Link><Link href="/contact">Contact</Link><Link href="/feature#faq">Questions</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/disclaimer">Disclaimer</Link></div>
      </div>
      <div className="big" aria-hidden="true">git.mate</div>
    </footer>
  );
}

// whole picture visible: blurred copy fills the box, sharp copy fits inside (auto covers just fill)
export function Fit({ src, eager, alt = "" }: { src: string; eager?: boolean; alt?: string }) {
  const ld = eager ? "eager" : "lazy";
  if (src.startsWith("/cv/") || isGif(src)) return <img className="fit-f" src={isGif(src) ? src : px(src, 384)} alt={alt} loading={ld} decoding="async" />;
  return <span className="fit"><img className="fit-b" src={px(src, 32, 40)} alt="" aria-hidden loading={ld} /><img className="fit-f" src={px(src, 384)} alt={alt} loading={ld} decoding="async" /></span>;
}
// cover first, then every other screenshot / GIF / video (max 6)
const media = (r: Repo) => [...new Set([r.cover, ...r.images].filter(Boolean))].slice(0, 6);
export function Card({ r, hideAbout }: { r: Repo; hideAbout?: boolean }) {
  const ar = [1.25, 1, 1.4, 1.1, 1.3][[...r.slug].reduce((a, c) => a + c.charCodeAt(0), 0) % 5];
  return (
    <Link className={`card ${r.featured ? "ft" : ""}`} href={`/r/${r.slug}`}>
      <div className="cv">
        <Slides srcs={media(r)} alt={`${r.name} screenshot`} ar={ar} />
        <div className="gr" />
        <div className="tl">
          {r.featured && <span className="pill k">★ Featured</span>}
          {r.fromDm && <span className="pill w">From our DMs</span>}
          {!r.featured && !r.fromDm && r.ease === 5 && <span className="pill b">1-click install</span>}
        </div>
        <span className="hk">{r.hook}</span>
      </div>
      <div className="ci">
        <Av r={r} />
        <span><b>{r.name}</b><small>@{owner(r.repo)}</small></span>
        {!hideAbout && <p>{r.about}</p>}
        <span className="mt"><span>★ <b>{k(r.gh?.stars)}</b></span><span><Icon n="fork" s={12} /> {k(r.gh?.forks)}</span>{r.platforms.slice(0, 3).map((p) => <Icon key={p} n={PI[p] || "grid"} s={13} />)}{r.reelViews && <span><Icon n="reel" s={12} /> {r.reelViews}</span>}</span>
      </div>
    </Link>
  );
}
