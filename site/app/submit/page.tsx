import SubmitForm from "@/components/SubmitForm";
import { Footer, Icon, Nav, Tabs } from "@/components/ui";
import { base } from "@/lib/site";
export const revalidate = 300;
export const metadata = { title: "Submit your repo" };
export default async function Submit() {
  const { repos, settings: s } = await base();
  const end = Date.parse(s.offerEndsAt);
  const endsIn = s.regular > s.price && end > Date.now() ? new Date(end).toLocaleDateString("en-GB", { day: "numeric", month: "long" }) : "";
  return (
    <div className="wrap">
      <Nav on="feature" count={repos.length} ig={s.instagram} />
      <section className="sec" style={{ paddingTop: 22 }}>
        {s.bogo && <span className="pill k"><Icon n="bolt" s={12} /> Launch offer · buy 1, get 1 free</span>}
        <h2 style={{ marginTop: 12 }}>Just paste your repo link.</h2>
        <p className="mut" style={{ margin: "6px 0 0" }}>That’s it. We build everything else, the same way we make our reels.</p>
        <SubmitForm price={s.price} regular={s.regular} bogo={s.bogo} endsIn={endsIn} />
      </section>
      <Footer ig={s.instagram} />
      <Tabs on="submit" />
    </div>
  );
}
