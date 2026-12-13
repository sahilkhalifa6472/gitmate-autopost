import { Footer, Nav, Tabs } from "@/components/ui";
import { base } from "@/lib/site";

export const UPDATED = "14 December 2026";

export async function Legal({ title, children }: { title: string; children: React.ReactNode }) {
  const { repos, settings } = await base();
  return (
    <div className="wrap">
      <Nav ig={settings.instagram} count={repos.length} />
      <article className="sec legal" style={{ maxWidth: 760, margin: "0 auto", lineHeight: 1.65 }}>
        <h1>{title}</h1>
        <p className="mut">Last updated: {UPDATED}</p>
        {children}
      </article>
      <Footer ig={settings.instagram} />
      <Tabs />
    </div>
  );
}
