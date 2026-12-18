import { allowed, deny } from "@/lib/guard";
import { hasUploadToken } from "@/lib/auth";
import { get, set } from "@/lib/store";
import { log } from "@/lib/data";

export const dynamic = "force-dynamic";

// Phone app over-the-air updates. The app asks GET /api/app on start; when version_code is higher
// than its own it downloads apk_url (public Vercel Blob) and asks Android to install it.
// Release (android/release.mjs, QUEUE_KEY): POST { version_code, version_name, apk_url, notes?, force? }
export type AppRelease = { version_code: number; version_name: string; apk_url: string; notes?: string; force?: boolean; size?: number; sha256?: string; at: string };

export async function GET(req: Request) {
  if (!(await allowed(req))) return deny();
  return Response.json({ release: await get<AppRelease | null>("app_release", null) });
}

export async function POST(req: Request) {
  if (!hasUploadToken(req.headers.get("x-upload-token"))) return deny();
  const b = await req.json().catch(() => ({}));
  const code = Math.round(Number(b.version_code));
  if (!code || code < 1 || typeof b.apk_url !== "string" || !/^https:\/\/.+\.apk$/i.test(b.apk_url)) {
    return Response.json({ error: "need version_code and an https apk_url ending in .apk" }, { status: 400 });
  }
  const r: AppRelease = {
    version_code: code, version_name: String(b.version_name || code).slice(0, 30), apk_url: b.apk_url,
    notes: typeof b.notes === "string" ? b.notes.slice(0, 1500) : undefined, force: b.force === true,
    size: Number(b.size) || undefined, sha256: typeof b.sha256 === "string" && /^[a-f0-9]{64}$/.test(b.sha256) ? b.sha256 : undefined,
    at: new Date().toISOString(),
  };
  await set("app_release", r);
  await log("info", `Phone app: version ${r.version_name} (${r.version_code}) released`);
  return Response.json({ ok: true, release: r });
}
