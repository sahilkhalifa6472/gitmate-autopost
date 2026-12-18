import { allowed, deny } from "@/lib/guard";
import { getLogs } from "@/lib/store";

export const dynamic = "force-dynamic";

// GET /api/logs?n=200 (phone app Logs screen)
export async function GET(req: Request) {
  if (!(await allowed(req))) return deny();
  const n = Math.max(1, Math.min(800, Number(new URL(req.url).searchParams.get("n")) || 200));
  return Response.json({ logs: await getLogs(n) });
}
