import { revalidatePath } from "next/cache";
export { getRepo } from "./db";
export function revalidateAll() { try { revalidatePath("/", "layout"); } catch {} }
