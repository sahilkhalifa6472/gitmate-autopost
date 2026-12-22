import { revalidatePath, revalidateTag } from "next/cache";
import { SITE_TAG } from "./db";
export { getRepo } from "./db";
export function revalidateAll() { try { revalidateTag(SITE_TAG); revalidatePath("/", "layout"); } catch {} }
