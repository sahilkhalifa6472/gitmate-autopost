// Admin-only preview of a template (saved id or an unsaved draft passed as base64 JSON). Protected by middleware.
import { RepoView } from "@/components/tpl/RepoView";
import { clean, pick, type Template } from "@/lib/tpl";
import { allTemplates, base, findRepo } from "@/lib/site";
export const dynamic = "force-dynamic";

export default async function Preview({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const q = await searchParams;
  const [{ repos, settings }, tpls] = await Promise.all([base(), allTemplates()]);
  const r = (q.slug && (await findRepo(q.slug))) || repos[0];
  if (!r) return <p style={{ padding: 30 }}>Add a repo first.</p>;
  let t: Template = pick(tpls, q.id);
  if (q.t) { try { t = clean(JSON.parse(Buffer.from(q.t, "base64url").toString("utf8"))); } catch {} }
  return <RepoView r={r} s={settings} repos={repos} td={t} tp={t} single="d" />;
}
