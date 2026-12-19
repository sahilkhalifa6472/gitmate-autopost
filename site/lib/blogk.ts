// client-safe blog bits (no database imports)
export type Kind = "repo" | "weekly" | "list" | "guide";
export const KIND_LABEL: Record<Kind, string> = { repo: "Repo guide", weekly: "Top of the week", list: "Best of", guide: "Guide" };
export type PostCard = { slug: string; kind: Kind; title: string; description: string; date: string; min: number; covers: string[]; tag: string };
export const day = (t: string) => new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "Asia/Kolkata" });
