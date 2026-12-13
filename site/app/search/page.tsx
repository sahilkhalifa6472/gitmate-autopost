import SearchClient from "@/components/SearchClient";
import { Footer, Nav, Tabs, Ticker } from "@/components/ui";
import { base } from "@/lib/site";
export const revalidate = 300;
export const metadata = { title: "Search apps" };
type SP = { searchParams: Promise<Record<string, string | undefined>> };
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
