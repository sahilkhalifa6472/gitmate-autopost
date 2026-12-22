import { BoardTile } from "@/components/Explore";
import { Footer, Nav, Tabs, Ticker } from "@/components/ui";
import { base, collections } from "@/lib/site";
export const revalidate = 86400; // a day: every data change (admin save, daily cron, new reel listing, blog API) refreshes it at once
export const metadata = { title: "Collections of free open-source apps", description: "Hand-made boards of free open-source apps that go well together, from the @git.mate reels. Updated as new repos are featured.", alternates: { canonical: "/collections" } };
export default async function Page() {
  const { repos, settings } = await base();
  const cols = await collections(repos);
  return (
    <div className="wrap">
      <Ticker repos={repos} />
      <Nav on="boards" count={repos.length} ig={settings.instagram} />
      <section className="sec" style={{ paddingTop: 22 }}>
        <h1 className="h2">Collections</h1><p className="mut" style={{ margin: "6px 0 22px" }}>Boards of apps that go well together. We keep them updated.</p>
        {cols.length ? <div className="boards">{cols.map((c) => <BoardTile key={c.id} c={c} />)}</div> : <p className="mut">No collections yet.</p>}
      </section>
      <Footer ig={settings.instagram} />
      <Tabs on="boards" />
    </div>
  );
}
