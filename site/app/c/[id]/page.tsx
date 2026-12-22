import Link from "next/link";
import { notFound } from "next/navigation";
import { Footer, Icon, Nav, Tabs, Ticker } from "@/components/ui";
import { base, collections } from "@/lib/site";
import { k, px } from "@/lib/format";
import { collectionLd, JsonLd } from "@/lib/seo";
// built on first visit, then cached (ISR) instead of rendering on every request
export const generateStaticParams = async () => [];
export const revalidate = 86400; // a day: every data change (admin save, daily cron, new reel listing, blog API) refreshes it at once
type P = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: P) {
  const { id } = await params;
  const { repos } = await base();
  const c = (await collections(repos)).find((x) => x.id === id);
  if (!c) return { title: "Page not found", robots: { index: false } };
  const names = c.items.slice(0, 4).map((r) => r.name).join(", ");
  const description = `${c.blurb ? c.blurb.replace(/[.!]?$/, ". ") : ""}${c.items.length} free open-source apps: ${names}${c.items.length > 4 ? " and more" : ""}.`.slice(0, 160);
  return { title: `${c.title}: ${c.items.length} free open-source apps`, description, alternates: { canonical: `/c/${c.id}` }, openGraph: { url: `/c/${c.id}`, title: c.title, description } };
}
export default async function Page({ params }: P) {
  const { id } = await params;
  const { repos, settings } = await base();
  const c = (await collections(repos)).find((x) => x.id === id);
  if (!c) notFound();
  return (
    <div className="wrap">
      <JsonLd data={collectionLd(c)} />
      <Ticker repos={repos} />
      <Nav on="boards" count={repos.length} ig={settings.instagram} />
      <div className="chero"><div className="cl">{c.items.slice(0, 3).map((r) => <img key={r.slug} src={px(r.cover, 640)} alt={`${r.name} screenshot`} />)}</div><div className="tx"><span className="pill w">Collection · {c.items.length} apps</span><h1>{c.title}</h1><p style={{ margin: 0, opacity: .8 }}>{c.blurb}</p></div></div>
      <section className="sec" style={{ paddingTop: 18 }}>
        <div className="clist">{c.items.map((r) => <Link key={r.slug} className="cli" href={`/r/${r.slug}`}><div className="im"><img src={px(r.cover, 256)} alt={`${r.name} screenshot`} loading="lazy" /></div><div><b>{r.name}</b><p>{r.hook}. {r.about.length > 100 ? r.about.slice(0, 100) + "…" : r.about}</p><span className="mono mut" style={{ fontSize: 12 }}>★ {k(r.gh?.stars)} · {r.platforms.join(", ")}</span></div></Link>)}</div>
        <div style={{ marginTop: 20 }}><Link className="btn g" href="/collections"><Icon n="grid" s={16} /> All collections</Link></div>
      </section>
      <Footer ig={settings.instagram} />
      <Tabs on="boards" />
    </div>
  );
}
