import Link from "next/link";
import BlogList from "@/components/BlogList";
import { PostTile, toCard } from "@/components/Blog";
import { Footer, Icon, Nav, Tabs, Ticker } from "@/components/ui";
import { blog } from "@/lib/site";
import { SITE } from "@/lib/url";
import { k } from "@/lib/format";
export const revalidate = 86400; // a day: every data change (admin save, daily cron, new reel listing, blog API) refreshes it at once
export const metadata = {
  title: "Blog: the best open-source GitHub repos, explained",
  description: "Weekly top GitHub repos, plain-English guides to every open-source app we feature, and the best free apps for Windows, Mac, Linux and Android.",
  alternates: { canonical: "/blog", types: { "application/rss+xml": "/blog/rss.xml" } },
  openGraph: { title: "git.mate blog", description: "Weekly top GitHub repos and plain-English guides to the best free open-source apps." },
};

export default async function BlogHome() {
  const { repos, settings, posts, totalStars } = await blog();
  const by = new Map(repos.map((r) => [r.slug, r]));
  const cards = posts.map((p) => toCard(p, by));
  const lead = cards.find((c) => c.kind === "weekly") || cards[0];
  const side = cards.filter((c) => c !== lead && c.kind !== "weekly").slice(0, 3);
  const weeks = cards.filter((c) => c.kind === "weekly").slice(0, 8);
  const ld = { "@context": "https://schema.org", "@type": "Blog", name: "git.mate blog", url: `${SITE}/blog`, blogPost: posts.slice(0, 20).map((p) => ({ "@type": "BlogPosting", headline: p.title, url: `${SITE}/blog/${p.slug}`, datePublished: p.publishedAt })) };
  return (
    <div className="wrap blog">
      <Ticker repos={repos} />
      <Nav on="blog" count={repos.length} ig={settings.instagram} />
      <header className="bhero">
        <span className="ek">The git.mate journal</span>
        <h1>Repos worth <span className="ser">your time.</span></h1>
        <p>Every repo from our reels, explained in plain English. Plus the top GitHub finds of every week, so you never miss a good one.</p>
        <div className="bstats"><div><b>{posts.length}</b><small>posts</small></div><div><b>{repos.length}</b><small>repos covered</small></div><div><b>{k(totalStars)}</b><small>GitHub stars</small></div></div>
      </header>
      {lead && <section className="sec blead">
        <PostTile c={lead} big eager />
        <div className="bside">{side.map((c) => <PostTile key={c.slug} c={c} />)}</div>
      </section>}
      {weeks.length > 1 && <section className="sec" style={{ paddingTop: 4 }}>
        <div className="sh"><h2>Top repos, <span className="ser">week by week</span></h2></div>
        <div className="bweeks">{weeks.map((c, i) => <Link key={c.slug} href={`/blog/${c.slug}`} className="bwk"><em className="mono">#{String(weeks.length - i).padStart(2, "0")}</em><b>{c.title.replace(/^Top \d+ GitHub repos of the week \(|\)$/g, "")}</b><small>{c.description.split(":")[1]?.split(" and more")[0]?.trim()}</small><Icon n="arr" s={18} /></Link>)}</div>
      </section>}
      <section className="sec" style={{ paddingTop: 8 }}>
        <div className="sh"><h2>All posts</h2><a href="/blog/rss.xml">RSS</a></div>
        <BlogList cards={cards} />
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <Footer ig={settings.instagram} />
      <Tabs />
    </div>
  );
}
