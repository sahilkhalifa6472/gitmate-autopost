import { NextRequest } from "next/server";
import { saveCollections } from "@/lib/db";
import { revalidateAll } from "@/lib/build";
import { slugify } from "@/lib/format";
import type { Collection } from "@/lib/types";
export async function POST(req: NextRequest) {
  const { collections } = await req.json().catch(() => ({}));
  const c: Collection[] = (Array.isArray(collections) ? collections : []).map((x: any) => ({ id: slugify(x.id || x.title), title: String(x.title || "").slice(0, 80), blurb: String(x.blurb || "").slice(0, 200), slugs: (x.slugs || []).map(String).slice(0, 30) })).filter((x: Collection) => x.id && x.title);
  await saveCollections(c); revalidateAll();
  return Response.json({ ok: true, collections: c });
}
