import { importReels } from "@/lib/reels";
import { revalidateAll } from "@/lib/build";
import { dbMissing } from "@/lib/db";
export const maxDuration = 60;
// Admin: add listings for posted reels (a few per call, GitHub limits) and refresh reel views.
export async function POST() {
  if (dbMissing) return Response.json({ error: "Connect the database first" }, { status: 503 });
  const r = await importReels(4);
  revalidateAll();
  return Response.json(r);
}
