import { notFound } from "next/navigation";
import { RepoView } from "@/components/tpl/RepoView";
import { pick } from "@/lib/tpl";
import { allTemplates, base, findRepo } from "@/lib/site";
// built on first visit, then cached (ISR) instead of rendering on every request
export const generateStaticParams = async () => [];
export const revalidate = 300;

type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P) {
  const r = await findRepo((await params).slug);
  if (!r) return {};
  return { title: `${r.name}: ${r.hook}`, description: r.about, alternates: { canonical: `/r/${r.slug}` }, ...(r.cover ? { openGraph: { images: [r.cover] } } : {}) };
}

export default async function RepoPage({ params }: P) {
  const { slug } = await params;
  const r = await findRepo(slug);
  if (!r || r.status !== "live") notFound();
  const [{ repos, settings }, tpls] = await Promise.all([base(), allTemplates()]);
  const td = pick(tpls, r.tplDesktop || settings.tplDesktop);
  const tp = pick(tpls, r.tplPhone || settings.tplPhone);
  return <RepoView r={r} s={settings} repos={repos} td={td} tp={tp} />;
}
