// Blog pictures: the blog task makes its images itself and uploads them straight to Vercel Blob with
// @vercel/blob's upload() (handleUploadUrl = this route, clientPayload = the blog key). This route only
// signs the upload; the picture never passes through or gets processed on Vercel.
// Then POST /api/blog with { cover: "<the blob url>" } (and blob urls inside the post body).
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { safeEqual } from "@/lib/auth";

export const dynamic = "force-dynamic";
const okKey = (k?: string | null) => !!k && k.length >= 8 && [process.env.BLOG_KEY, process.env.CRON_SECRET].some((w) => !!w && w.length >= 8 && safeEqual(k, w));

export async function POST(req: Request) {
  const body = (await req.json()) as HandleUploadBody;
  try {
    const out = await handleUpload({
      body, request: req,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        if (!okKey(clientPayload) || !/^blog\/[\w./-]+\.(webp|jpe?g|png)$/i.test(pathname)) throw new Error("unauthorized");
        return { allowedContentTypes: ["image/webp", "image/jpeg", "image/png"], maximumSizeInBytes: 2 * 1024 * 1024, addRandomSuffix: true };
      },
      onUploadCompleted: async () => {},
    });
    return Response.json(out);
  } catch (e: any) {
    return Response.json({ error: e.message }, { status: 400 });
  }
}
