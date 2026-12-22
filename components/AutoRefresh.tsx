"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

// Only while the page is really on screen: a forgotten background tab kept reading the database all day.
export default function AutoRefresh({ seconds = 60 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => { const t = setInterval(() => { if (document.visibilityState === "visible") router.refresh(); }, seconds * 1000); return () => clearInterval(t); }, [router, seconds]);
  return null;
}
