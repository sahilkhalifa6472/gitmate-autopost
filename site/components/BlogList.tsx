"use client";
// Blog index list: kind filter chips + "show more" batches (all cards come from the server once).
import { useEffect, useState } from "react";
import type { PostCard } from "@/lib/blogk";
import { PostTile } from "./BlogTile";

const TABS: [string, string][] = [["all", "All posts"], ["weekly", "Top of the week"], ["repo", "Repo guides"], ["list", "Best of"], ["guide", "Guides"]];
export default function BlogList({ cards, step = 12 }: { cards: PostCard[]; step?: number }) {
  const [t, setT] = useState("all");
  const [n, setN] = useState(step);
  useEffect(() => { const q = new URLSearchParams(location.search).get("t"); if (q && TABS.some(([k]) => k === q)) setT(q); }, []);
  const pick = (k: string) => { setT(k); setN(step); const u = new URL(location.href); if (k === "all") u.searchParams.delete("t"); else u.searchParams.set("t", k); history.replaceState(null, "", u); };
  const list = t === "all" ? cards : cards.filter((c) => c.kind === t);
  const counts: Record<string, number> = { all: cards.length }; cards.forEach((c) => (counts[c.kind] = (counts[c.kind] || 0) + 1));
  return (
    <>
      <div className="chips btabs" role="tablist">{TABS.filter(([k]) => counts[k]).map(([k, l]) => <span key={k} role="tab" aria-selected={t === k} className={t === k ? "on" : ""} onClick={() => pick(k)}>{l} <em>{counts[k]}</em></span>)}</div>
      <div className="bgrid">{list.slice(0, n).map((c) => <PostTile key={c.slug} c={c} />)}</div>
      {n < list.length && <div style={{ textAlign: "center", marginTop: 22 }}><button className="btn o" onClick={() => setN(n + step * 2)}>Show more posts ({list.length - n})</button></div>}
    </>
  );
}
