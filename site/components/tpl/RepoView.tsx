import { Footer, Nav, Tabs, Ticker } from "@/components/ui";
import { Icon } from "@/components/ui";
import type { Repo, Settings } from "@/lib/types";
import type { Template } from "@/lib/tpl";
import { TemplateView } from "./Render";

// One listing page = desktop template + phone template (CSS shows the right one).
export function RepoView({ r, s, repos, td, tp, single }: { r: Repo; s: Settings; repos: Repo[]; td: Template; tp: Template; single?: "d" | "p" }) {
  const sim = repos.filter((x) => x.slug !== r.slug && (x.category === r.category || x.platforms.some((p) => r.platforms.includes(p)))).slice(0, 8);
  const ctx = { r, s, sim };
  const view = (t: Template, cls: string) => (
    <div className={`x-view x-th-${t.theme} ${cls}`}>
      <div className="wrap">
        <Ticker repos={repos} />
        <Nav count={repos.length} ig={s.instagram} />
        <TemplateView t={t} ctx={ctx} />
        <Footer ig={s.instagram} />
      </div>
    </div>
  );
  return (
    <>
      {single ? view(single === "d" ? td : tp, "") : td.id === tp.id ? view(td, "") : <>{view(td, "x-vd")}{view(tp, "x-vp")}</>}
      <div className="sticky"><a className="btn" href={`https://github.com/${r.repo}`} target="_blank" rel="noreferrer"><Icon n="gh" s={18} /> Get it free</a></div>
      <Tabs />
    </>
  );
}
