import { notFound } from "next/navigation";
import { RepoView } from "@/components/tpl/RepoView";
import { pick } from "@/lib/tpl";
import { allTemplates, base, findRepo, ogImage } from "@/lib/site";
import { JsonLd, repoDescription, repoKeywords, repoLd, repoTitle } from "@/lib/seo";
// built on first visit, then cached (ISR) instead of rendering on every request
export const generateStaticParams = async () => [];
export const revalidate = 86400; // a day: every data change (admin save, daily cron, new reel listing, blog API) refreshes it at once

type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P) {
  const r = await findRepo((await params).slug);
  if (!r || r.status !== "live") return { title: "Page not found", robots: { index: false } };
  const title = repoTitle(r), description = repoDescription(r), url = `/r/${r.slug}`;
  const og = ogImage(r);
  const img = r.art?.og ? { url: og, width: 1200, height: 630, alt: `${r.name} on git.mate` } : { url: og, alt: `${r.name} on git.mate` };
  return {
    title: { absolute: `${title} · git.mate` }, description, keywords: repoKeywords(r), alternates: { canonical: url },
    openGraph: { type: "article", url, title, description, images: [img], publishedTime: r.addedAt || undefined, modifiedTime: r.ghAt || undefined, section: r.category, tags: r.gh?.topics },
    twitter: { card: "summary_large_image", title, description, images: [img] },
  };
}

export default async function RepoPage({ params }: P) {
  const { slug } = await params;
  const r = await findRepo(slug);
  if (!r || r.status !== "live") notFound();
  const [{ repos, settings }, tpls] = await Promise.all([base(), allTemplates()]);
  const td = pick(tpls, r.tplDesktop || settings.tplDesktop);
  const tp = pick(tpls, r.tplPhone || settings.tplPhone);
  return <><JsonLd data={repoLd(r)} /><RepoView r={r} s={settings} repos={repos} td={td} tp={tp} /></>;
}
