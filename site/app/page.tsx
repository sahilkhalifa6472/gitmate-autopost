import Link from "next/link";
import Explore from "@/components/Explore";
import { Countdown, Waitlist } from "@/components/client";
import { Footer, Icon, Ticker } from "@/components/ui";
import { base, collections, DM_BUILDERS, topReels, waitlistCount } from "@/lib/site";
import { k, px } from "@/lib/format";
import { JsonLd, listLd, siteLd } from "@/lib/seo";
export const revalidate = 3600;
export const metadata = { alternates: { canonical: "/" }, openGraph: { url: "/" } };

export default async function Home() {
  const b = await base();
  const ld = <><JsonLd data={siteLd(b.settings.instagram)} /><JsonLd data={listLd("Free open-source apps on git.mate", "/", b.repos)} /></>;
  if (b.settings.mode === "live") return <>{ld}<Explore {...b} cols={await collections(b.repos)} /></>;
  const { repos, settings, totalStars } = b;
  const wl = await waitlistCount();
  return (
    <div className="wrap teaser">
      {ld}
      <Ticker repos={repos} />
      <header className="nav"><Link className="logo" href="/"><span className="bead">&gt;_</span>git.mate</Link><div className="nr" style={{ marginLeft: "auto" }}><a className="btn sm" href={`https://instagram.com/${settings.instagram}`} target="_blank" rel="noreferrer"><Icon n="ig" s={16} /> Follow</a></div></header>
      <section className="sec" style={{ textAlign: "center", paddingTop: 34 }}>
        <span className="pill k"><Icon n="bolt" s={12} /> Something big is coming</span>
        <h1>The home for<br /><span className="ser">every</span> repo we feature.</h1>
        <p className="mut" style={{ fontSize: 17, maxWidth: 520, margin: "16px auto 22px" }}>Real screenshots, live GitHub stats, install steps anyone can follow. And a way to put your own repo in front of thousands of devs.</p>
        <div style={{ marginBottom: 22 }}><Countdown to={settings.launchAt} /></div>
        <Waitlist />
        <p className="mut" style={{ fontSize: 14, margin: "12px 0 0" }}><b style={{ color: "var(--t)" }}>{Math.max(DM_BUILDERS, wl)} builders</b> already in line · launch price <s>${settings.regular}</s> <b style={{ color: "var(--t)" }}>${settings.price}</b>{settings.bogo ? " + 1 free" : ""}</p>
      </section>
      <div className="blurgrid" aria-hidden="true">
        <div className="g">{repos.slice(0, 8).map((r) => <div key={r.slug}><img src={px(r.cover, 384)} alt={r.name} /></div>)}</div>
        <div className="fade" />
        <div className="lk"><Icon n="lock" s={18} /><b>Unlocks on launch day</b></div>
      </div>
      <div className="proofs" style={{ marginTop: -30, position: "relative" }}><div><b>{repos.length}+</b><small>hand-picked repos at launch</small></div><div><b>{k(totalStars)}</b><small>GitHub stars across them</small></div><div><b>{topReels(repos, 1)[0].v}</b><small>views on our best reel</small></div></div>
      <Footer ig={settings.instagram} />
    </div>
  );
}
