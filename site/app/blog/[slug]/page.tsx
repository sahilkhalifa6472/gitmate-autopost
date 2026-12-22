import Link from "next/link";
import { notFound } from "next/navigation";
import { Cover, Cta, PostTile, RepoBox, day, toCard } from "@/components/Blog";
import { Footer, Icon, Nav, Tabs } from "@/components/ui";
import { KIND_LABEL, readMin, type Post } from "@/lib/blog";
import { headings, inline, renderMd } from "@/lib/md";
import { blog } from "@/lib/site";
import { SITE } from "@/lib/url";
// built on first visit, then cached (ISR)
export const generateStaticParams = async () => [];
export const revalidate = 86400; // a day: every data change (admin save, daily cron, new reel listing, blog API) refreshes it at once
type P = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  const d = await blog();
  const p = d.posts.find((x) => x.slug === slug);
  return p ? { ...d, p } : null;
}
const abs = (u?: string) => (!u ? undefined : u.startsWith("/") ? SITE + u : u);
export async function generateMetadata({ params }: P) {
  const d = await load((await params).slug);
  if (!d) return {};
  const { p, repos } = d;
  const img = p.cover || repos.find((r) => r.slug === p.repos[0])?.cover;
  return {
    title: { absolute: `${p.title} · git.mate` }, description: p.description, keywords: p.tags,
    alternates: { canonical: `/blog/${p.slug}` },
    // auto-built repo guides are short and repeat the /r/ page: keep them out of Google until a hand-written guide replaces them
    ...(p.auto && p.kind === "repo" ? { robots: { index: false, follow: true } } : {}),
    openGraph: { type: "article", title: p.title, description: p.description, publishedTime: p.publishedAt, modifiedTime: p.updatedAt, ...(img ? { images: [abs(img)!] } : {}) },
    twitter: { card: "summary_large_image", title: p.title, description: p.description },
  };
}

export default async function PostPage({ params }: P) {
  const d = await load((await params).slug);
  if (!d) notFound();
  const { p, repos, posts, settings } = d;
  const by = new Map(repos.map((r) => [r.slug, r]));
  const main = by.get(p.repos[0]);
  const toc = headings(p.body).filter((h) => h.level === 2);
  const url = `${SITE}/blog/${p.slug}`;
  const card = toCard(p, by);
  // related: same kind first, then posts sharing a tag/repo
  const rel = posts.filter((x) => x.slug !== p.slug).map((x) => ({ x, s: (x.kind === p.kind ? 2 : 0) + x.tags.filter((t) => p.tags.includes(t)).length * 3 + x.repos.filter((r) => p.repos.includes(r)).length * 4 }))
    .sort((a, b) => b.s - a.s).slice(0, 3).map(({ x }) => toCard(x, by));
  const body = renderMd(p.body, (kind, arg, key) => {
    if (kind === "cta") return <Cta key={key} ig={settings.instagram} />;
    const r = by.get(arg); return r ? <RepoBox key={key} r={r} /> : null;
  });
  const ld: object[] = [
    { "@context": "https://schema.org", "@type": "BlogPosting", headline: p.title, description: p.description, url, mainEntityOfPage: url, datePublished: p.publishedAt, dateModified: p.updatedAt,
      image: card.covers.map(abs), author: { "@type": "Organization", name: "git.mate", url: SITE }, publisher: { "@type": "Organization", name: "git.mate", logo: { "@type": "ImageObject", url: `${SITE}/icon.png` } }, keywords: p.tags.join(", "),
      ...(main ? { about: { "@type": "SoftwareApplication", name: main.name, applicationCategory: main.category, operatingSystem: main.platforms.join(", ") || undefined, url: `https://github.com/${main.repo}`, offers: { "@type": "Offer", price: 0, priceCurrency: "USD" } } } : {}) },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Blog", item: `${SITE}/blog` }, { "@type": "ListItem", position: 2, name: p.title, item: url }] },
  ];
  if (p.faq.length) ld.push({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: p.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) });
  if (p.kind === "weekly" || p.kind === "list") ld.push({ "@context": "https://schema.org", "@type": "ItemList", itemListElement: p.repos.map((s, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE}/r/${s}`, name: by.get(s)?.name })) });
  const tocList = <ol>{toc.map((h) => <li key={h.id}><a href={`#${h.id}`}>{h.text}</a></li>)}{p.faq.length > 0 && <li><a href="#faq">Questions</a></li>}</ol>;
  const share = encodeURIComponent(url), st = encodeURIComponent(p.title);
  return (
    <div className="wrap blog">
      <div className="bprog" aria-hidden="true" />
      <Nav on="blog" count={repos.length} ig={settings.instagram} />
      <article className="bart">
        <header className="bhead">
          <nav className="bcrumb" aria-label="Breadcrumb"><Link href="/blog">Blog</Link><Icon n="arr" s={12} /><Link href={`/blog?t=${p.kind}`}>{KIND_LABEL[p.kind]}</Link></nav>
          <h1>{p.title}</h1>
          <p className="blede">{p.description}</p>
          <div className="bby">
            <span className="bead">&gt;_</span>
            <span><b>{p.author && p.author !== "git.mate" ? p.author : "git.mate team"}</b><small>{day(p.publishedAt)}{p.updatedAt > p.publishedAt && day(p.updatedAt) !== day(p.publishedAt) ? ` · updated ${day(p.updatedAt)}` : ""} · {readMin(p)} min read</small></span>
            <span className="bshare">
              <a href={`https://x.com/intent/post?url=${share}&text=${st}`} target="_blank" rel="noopener" aria-label="Share on X"><Icon n="x" s={15} /></a>
              <a href={`https://wa.me/?text=${st}%20${share}`} target="_blank" rel="noopener" aria-label="Share on WhatsApp"><Icon n="share" s={15} /></a>
              <a href={`https://www.linkedin.com/sharing/share-offsite/?url=${share}`} target="_blank" rel="noopener" aria-label="Share on LinkedIn"><Icon n="link" s={15} /></a>
            </span>
          </div>
        </header>
        <div className="bhcov"><Cover c={{ ...card, covers: card.covers.length ? card.covers : [] }} big eager /></div>
        <div className="blay">
          {toc.length > 2 && <aside className="btoc"><details><summary>On this page</summary>{tocList}</details><nav className="btoc-d" aria-label="On this page"><b>On this page</b>{tocList}</nav></aside>}
          <div className="bbody">
            {body}
            {p.faq.length > 0 && <section className="bfaq" id="faq"><h2>Questions people ask</h2>{p.faq.map((f, i) => <details key={i} open={i === 0}><summary>{f.q}</summary><p>{inline(f.a)}</p></details>)}</section>}
            <div className="btags">{p.tags.map((t) => <span key={t} className="pill">{t}</span>)}</div>
          </div>
        </div>
      </article>
      {rel.length > 0 && <section className="sec"><div className="sh"><h2>Read next</h2><Link href="/blog">All posts</Link></div><div className="bgrid">{rel.map((c) => <PostTile key={c.slug} c={c} />)}</div></section>}
      {ld.map((x, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(x).replace(/</g, "\\u003c") }} />)}
      <Footer ig={settings.instagram} />
      <Tabs />
    </div>
  );
}
