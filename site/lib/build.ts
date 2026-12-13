import { fetchGH, fetchReadme, parseRepo } from "./github";
import { getRepo, revalidateAll } from "./revalidate";
import type { Repo } from "./types";
import { slugify } from "./format";

// Build a draft listing from just a GitHub link (what the owner pastes in admin)
export async function draftFromLink(link: string): Promise<Repo> {
  const repo = parseRepo(link);
  if (!repo) throw new Error("That is not a GitHub repo link");
  const gh = await fetchGH(repo);
  const rd = await fetchReadme(gh.fullName, gh.branch);
  const name = gh.name.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  const existing = await getRepo(slugify(gh.name));
  const { fullName: _f, name: _n, ...g } = gh;
  return {
    slug: existing && existing.repo.toLowerCase() !== gh.fullName.toLowerCase() ? slugify(gh.fullName) : slugify(gh.name),
    repo: gh.fullName, name, hook: "", about: gh.description, problem: "", category: "Other", platforms: [], ease: 4,
    features: rd.features, images: rd.images, cover: rd.images[0] || "", icon: "", featured: false, fromDm: false,
    status: "draft", addedAt: new Date().toISOString(), gh: g, ghAt: new Date().toISOString(),
  };
}

// Refresh GitHub numbers for one listing (keeps everything the owner wrote)
export async function refreshRepo(r: Repo): Promise<Repo> {
  const gh = await fetchGH(r.repo);
  const { fullName: _f, name: _n, ...g } = gh;
  return { ...r, gh: { ...g, weeks: g.weeks?.length ? g.weeks : r.gh?.weeks }, ghAt: new Date().toISOString() };
}
export { revalidateAll };
