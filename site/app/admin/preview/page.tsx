// Admin-only preview of a template (saved id or an unsaved draft passed as base64 JSON). Protected by middleware.
import { RepoView } from "@/components/tpl/RepoView";
import { TemplateView } from "@/components/tpl/Render";
import { THEMES, WIDGETS } from "@/lib/tpl";
import { clean, pick, type Template } from "@/lib/tpl";
import { allTemplates, base, findRepo } from "@/lib/site";
export const dynamic = "force-dynamic";

export default async function Preview({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const q = await searchParams;
  const [{ repos, settings }, tpls] = await Promise.all([base(), allTemplates()]);
  const r = (q.slug && (await findRepo(q.slug))) || repos[0];
  if (!r) return <p style={{ padding: 30 }}>Add a repo first.</p>;
  // one widget alone, no nav/footer: used for the thumbnails in the builder
  if (q.w && WIDGETS[q.w] && WIDGETS[q.w].variants[q.v]) {
    const theme = (q.theme && q.theme in THEMES ? q.theme : "light") as Template["theme"];
    const one: Template = { id: "one", name: "one", theme, rows: [{ cols: [{ span: 12, items: [{ w: q.w, v: q.v }] }] }] };
    const sim = repos.filter((x) => x.slug !== r.slug).slice(0, 8);
    return <div className={`x-view x-th-${theme} x-bare`}><div className="wrap"><TemplateView t={one} ctx={{ r, s: settings, sim }} /></div></div>;
  }
  let t: Template = pick(tpls, q.id);
  if (q.t) { try { t = clean(JSON.parse(Buffer.from(q.t, "base64url").toString("utf8"))); } catch {} }
  return <RepoView r={r} s={settings} repos={repos} td={t} tp={t} single="d" />;
}
