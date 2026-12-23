import Link from "next/link";
import { Av, Footer, Icon, Nav, Tabs, Ticker } from "@/components/ui";
import { base, topReels } from "@/lib/site";
import { px } from "@/lib/format";
export const revalidate = 3600; // the launch price can end any day
export const metadata = { title: "Get your repo featured", description: "Send your GitHub link. We make a 3D motion reel on @git.mate and a permanent page with live GitHub stats.", alternates: { canonical: "/feature" } };

export default async function Feature() {
  const { repos, settings: s } = await base();
  const a = repos.find((r) => r.featured) || repos[0];
  const b = repos.find((r) => r.platforms.includes("Android") && r.slug !== a?.slug) || repos[1];
  const ends = new Date(s.offerEndsAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Asia/Kolkata" });
  const gets = [["reel", "A reel made for you", "30 second 3D motion reel with voice, using your real screenshots."], ["grid", "A listing page", "Cover, gallery, install steps and your live GitHub numbers."], ["star", "Featured badge", "Top of the For you feed and a ring around your card."], ["chat", "Link in DMs", "Everyone who comments GITMATE gets your repo link."], ["sync", "Stats that update", "Stars, forks and commits refresh every day by themselves."], ["ig", "Tag + credit", "We tag your Instagram and name you as the builder."]];
  const faq = [["Do I have to write anything?", "No. Send the GitHub link. We read your README, pick the screenshots, write the copy and make the reel."], ["Does my repo need many stars?", "No. We pick for a clear demo and real usefulness. Some of our best reels were repos with under 50 stars."], ["What makes a good reel?", "An app people can see. Screenshots or a short demo video in your README help a lot."], ["When will it be posted?", "We book paid reels in order. We post one paid reel a day. Your order page shows your exact date, so keep that link."], ["What if you say no?", "Full refund, with a short note on why."]];
  return (
    <div className="wrap">
      <Ticker repos={repos} />
      <Nav on="feature" count={repos.length} ig={s.instagram} />
      <section className="fh">
        <div>
          <span className="pill k"><Icon n="bolt" s={12} /> {s.regular > s.price ? <>Launch offer · until {ends}</> : "Feature pack"}</span>
          <h1>Your repo,<br />in a <span className="ser">reel</span>.</h1>
          <p className="lead">Paste your link. We make a 3D motion reel on @{s.instagram} and a permanent page here with live GitHub stats.{s.bogo ? " Launch offer: 2 repos for the price of 1." : ""}</p>
          <div className="acts"><Link className="btn" href="/submit">Submit my repo · {s.regular > s.price && <s style={{ opacity: .5 }}>${s.regular}</s>} ${s.price}</Link><Link className="btn o" href={a ? `/r/${a.slug}` : "/"}>See an example</Link></div>
        </div>
        {a && b && <div className="stage3d" aria-hidden="true">
          <div className="lp"><div className="bb"><i /><i /><i /></div><img src={px(a.images[0] || a.cover, 828)} alt="" /><div className="in"><Av r={a} /> {a.name} <span className="pill k" style={{ marginLeft: "auto" }}>★ Featured</span></div></div>
          <div className="ph"><div><img src={px(b.cover, 640)} alt="" /><b>{b.hook}</b></div></div>
          <div className="tag"><Icon n="check" s={15} w={3} /> Live on reel + site</div>
        </div>}
      </section>
      <div className="proofs">{topReels(repos).map((t) => <div key={t.name}><b>{t.v}</b><small>views, {t.name} reel{t.dm ? " (sent to us by DM)" : ""}</small></div>)}</div>
      <section className="sec"><div className="ftwo">
        <div><h2>What you get</h2><p className="mut" style={{ margin: "6px 0 18px" }}>Everything in one pack. You only send the link.</p><div className="gets">{gets.map(([i, t, d]) => <div key={t} className="get"><i><Icon n={i} s={19} /></i><b>{t}</b><small>{d}</small></div>)}</div></div>
        <div className="price">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><span className="mono" style={{ fontSize: 12, fontWeight: 700, opacity: .6 }}>{s.regular > s.price ? "Launch offer" : "Feature pack"}</span>{s.bogo && <span className="pill" style={{ background: "var(--p)", color: "var(--t)" }}>Buy 1, get 1 free</span>}</div>
          <div className="amt">${s.price}{s.regular > s.price && <s>${s.regular}</s>}</div>
          <span style={{ opacity: .75 }}>{s.bogo ? "2 repos featured, one time" : "one time"}</span>
          <ul><li>Just send the repo link, we do the rest</li><li>Reel on @{s.instagram}</li><li>Listing page with live metrics</li>{s.bogo && <li>FREE 2nd repo: listing + Instagram story</li>}<li>Booked post date, shown on your order page</li><li>Full refund if we don’t approve it</li></ul>
          <Link className="btn" href="/submit">Claim launch price</Link>
          <small>{s.regular > s.price ? `${s.spotsLeft != null ? `${s.spotsLeft} of ${s.offerSpots} launch spots left. ` : ""}Price goes to $${s.regular} after ${ends}` : "One payment, no subscription"}</small>
        </div>
      </div></section>
      <section className="sec" style={{ paddingTop: 0 }} id="faq"><div className="ftwo">
        <div><h2>How it works</h2><div className="tl" style={{ marginTop: 18 }}>{[["Paste your link", `Only the GitHub link. Pay $${s.price}${s.bogo ? " (2nd repo free)" : ""}.`, "30 seconds"], ["We check it", "A human opens your repo and tries it.", "within 48 hours"], ["We make the reel", "Your screenshots, our voice, 3D motion.", "one a day, in order"], ["Live", "Reel posted, your page goes live the same day.", "booked date"]].map(([t, d, e]) => <div key={t}><span><b>{t}</b><p>{d}</p><em>{e}</em></span></div>)}</div></div>
        <div><h2>Questions</h2><div style={{ marginTop: 14 }}>{faq.map(([q, a2], n) => <details key={q} open={n === 0}><summary>{q}</summary><p>{a2}</p></details>)}</div></div>
      </div></section>
      <Footer ig={s.instagram} />
      <Tabs on="feature" />
    </div>
  );
}
