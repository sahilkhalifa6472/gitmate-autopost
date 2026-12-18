import Link from "next/link";
import { notFound } from "next/navigation";
import { Footer, Icon, Nav, Tabs, Ticker } from "@/components/ui";
import { base, collections } from "@/lib/site";
import { k, px } from "@/lib/format";
// built on first visit, then cached (ISR) instead of rendering on every request
export const generateStaticParams = async () => [];
export const revalidate = 300;
type P = { params: Promise<{ id: string }> };
export default async function Page({ params }: P) {
  const { id } = await params;
  const { repos, settings } = await base();
  const c = (await collections(repos)).find((x) => x.id === id);
  if (!c) notFound();
  return (
    <div className="wrap">
      <Ticker repos={repos} />
      <Nav on="boards" count={repos.length} ig={settings.instagram} />
      <div className="chero"><div className="cl">{c.items.slice(0, 3).map((r) => <img key={r.slug} src={px(r.cover, 640)} alt="" />)}</div><div className="tx"><span className="pill w">Collection · {c.items.length} apps</span><h1>{c.title}</h1><p style={{ margin: 0, opacity: .8 }}>{c.blurb}</p></div></div>
      <section className="sec" style={{ paddingTop: 18 }}>
        <div className="clist">{c.items.map((r) => <Link key={r.slug} className="cli" href={`/r/${r.slug}`}><div className="im"><img src={px(r.cover, 256)} alt="" loading="lazy" /></div><div><b>{r.name}</b><p>{r.hook}. {r.about.length > 100 ? r.about.slice(0, 100) + "…" : r.about}</p><span className="mono mut" style={{ fontSize: 12 }}>★ {k(r.gh?.stars)} · {r.platforms.join(", ")}</span></div></Link>)}</div>
        <div style={{ marginTop: 20 }}><Link className="btn g" href="/collections"><Icon n="grid" s={16} /> All collections</Link></div>
      </section>
      <Footer ig={settings.instagram} />
      <Tabs on="boards" />
    </div>
  );
}
