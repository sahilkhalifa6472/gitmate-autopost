import SearchClient from "@/components/SearchClient";
import { Footer, Nav, Tabs, Ticker } from "@/components/ui";
import { base } from "@/lib/site";
export const revalidate = 3600;
type SP = { searchParams: Promise<Record<string, string | undefined>> };
// filtered/search result URLs are endless near-duplicates: keep them out of the index, but let Google follow the links
export async function generateMetadata({ searchParams }: SP) {
  const sp = await searchParams;
  const filtered = Object.values(sp).some(Boolean);
  return { title: "Search free open-source apps", description: "Search hand-picked open-source apps by name, platform (Windows, Mac, Linux, Android) or category. Sort by GitHub stars or newest.", alternates: { canonical: "/search" }, ...(filtered ? { robots: { index: false, follow: true } } : {}) };
}
export default async function Search({ searchParams }: SP) {
  const sp = await searchParams;
  const { repos, settings } = await base();
  return (
    <div className="wrap">
      <Ticker repos={repos} />
      <Nav on="search" count={repos.length} ig={settings.instagram} />
      <SearchClient repos={repos} init={{ q: sp.q || "", p: sp.p || "", c: sp.c || "", sort: sp.sort || "" }} />
      <Footer ig={settings.instagram} />
      <Tabs on="search" />
    </div>
  );
}
