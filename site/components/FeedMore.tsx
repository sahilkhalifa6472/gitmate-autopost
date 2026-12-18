"use client";
// Rest of the home feed, added in batches as the reader scrolls near the end,
// so the first page is small and fast (88+ cards in one go made the page heavy).
import { useEffect, useRef, useState } from "react";
import type { Repo } from "@/lib/types";
import { Card } from "./ui";

export default function FeedMore({ repos, step = 12 }: { repos: Repo[]; step?: number }) {
  const [n, setN] = useState(0);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = end.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) setN((x) => Math.min(repos.length, x + step)); }, { rootMargin: "1200px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [repos.length, step, n]);
  return <>{repos.slice(0, n).map((r) => <Card key={r.slug} r={r} />)}{n < repos.length && <div ref={end} style={{ height: 1, breakInside: "avoid" }} />}</>;
}
