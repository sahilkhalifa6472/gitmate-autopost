// Research feed for the phone app: every study Claude runs is stored here, the app shows it as a notification,
// the owner answers from the phone, and the next Claude run reads the answers. Redis key "research" (newest first).
// "note" entries are messages the owner wrote to Claude without a question (app: "Write to Claude").
import { get, set, lock, unlock } from "./store";

export type ResearchNumber = { label: string; value: string; sub?: string; item_id?: number };
export type Research = {
  id: string;
  kind: "study" | "check" | "trend" | "note";
  title: string;             // "11 posts, 2 went viral"
  source?: string;           // "Sunday study"
  summary?: string;
  learned: string[];
  numbers?: ResearchNumber[];
  question?: { text: string; options: string[] };
  reply?: { text: string; at: string };
  ack?: { text?: string; at: string }; // a Claude run has read the reply (or note) and what it did with it
  at: string;
};

const MAX = 120;
export const getResearch = () => get<Research[]>("research", []);

// read-change-write under a lock, so an answer and a new study at the same moment never erase each other
export async function changeResearch<T>(f: (l: Research[]) => T): Promise<T> {
  let mine = false;
  for (let i = 0; i < 20 && !mine; i++) { mine = await lock("research", 10); if (!mine) await new Promise((r) => setTimeout(r, 150)); }
  if (!mine) throw new Error("busy, try again");
  try {
    const l = await getResearch();
    const out = f(l);
    await set("research", l.slice(0, MAX));
    return out;
  } finally { await unlock("research"); }
}

const s = (v: unknown, n: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : undefined);
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

export function parseResearch(b: any): Research | string {
  const title = s(b.title, 120);
  if (!title) return "title needed";
  const learned = (Array.isArray(b.learned) ? b.learned : []).map((x: unknown) => s(x, 300)).filter(Boolean).slice(0, 6) as string[];
  const numbers = (Array.isArray(b.numbers) ? b.numbers : []).slice(0, 8)
    .map((n: any) => ({ label: s(n?.label, 40) || "", value: s(String(n?.value ?? ""), 16) || "", sub: s(n?.sub, 24), item_id: Number(n?.item_id) || undefined }))
    .filter((n: ResearchNumber) => n.label && n.value);
  const qt = s(typeof b.question === "string" ? b.question : b.question?.text, 300);
  const options = (Array.isArray(b.question?.options) ? b.question.options : Array.isArray(b.options) ? b.options : []).map((x: unknown) => s(x, 40)).filter(Boolean).slice(0, 3) as string[];
  return {
    id: newId(), kind: ["study", "check", "trend"].includes(b.kind) ? b.kind : "study", title, source: s(b.source, 60), summary: s(b.summary, 800),
    learned, numbers: numbers.length ? numbers : undefined, question: qt ? { text: qt, options } : undefined, at: new Date().toISOString(),
  };
}
