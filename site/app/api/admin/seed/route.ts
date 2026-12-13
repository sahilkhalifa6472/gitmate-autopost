import fs from "fs";
import path from "path";
import { getCollections, getRepo, saveCollections, saveRepo } from "@/lib/db";
import { revalidateAll } from "@/lib/build";
import type { Collection, Repo } from "@/lib/types";
// One-time import of the starter repos (the reels we already made) + starter collections
export async function POST() {
  const d = JSON.parse(fs.readFileSync(path.join(process.cwd(), "public", "seed", "seed.json"), "utf8")) as { repos: Repo[]; collections: Collection[] };
  let added = 0;
  for (const r of d.repos) if (!(await getRepo(r.slug))) { await saveRepo(r); added++; }
  if (!(await getCollections()).length) await saveCollections(d.collections);
  revalidateAll();
  return Response.json({ ok: true, added });
}
