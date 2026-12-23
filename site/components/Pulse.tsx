"use client";
// Counts visits for the owner's Analytics page. No cookie and no visitor id: only page, clicks, time and where the visit
// came from. Sends one small beacon a few seconds after the page opens and one when the page is hidden.
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { pulse, waiting } from "@/lib/pulse";

const SEEN = "gm-seen", IDLE = 30 * 60e3; // a new visit starts after 30 quiet minutes
let last = "", lastAt = 0, start = 0, from: { r: string; u: string } | null = null, timer: ReturnType<typeof setTimeout> | undefined;
const mine = () => location.pathname.startsWith("/sahil-admin") || navigator.webdriver;

function send() {
  clearTimeout(timer); timer = undefined;
  if (mine()) { waiting.length = 0; return; }
  const z = start ? Math.min(1800, Math.round((Date.now() - start) / 1000)) : 0;
  if (!waiting.length && z < 2) return;
  start = document.visibilityState === "visible" ? Date.now() : 0;
  const body = JSON.stringify({ e: waiting.splice(0), z, ...(from ? { n: 1, ...from } : {}) }); from = null;
  if (!navigator.sendBeacon?.("/api/hi", body)) fetch("/api/hi", { method: "POST", body, keepalive: true }).catch(() => {});
}
function page() {
  const path = location.pathname, now = Date.now();
  if (path === last && now - lastAt < 1000) return;
  last = path; lastAt = now;
  if (mine()) return;
  try {
    if (now - Number(sessionStorage.getItem(SEEN) || 0) > IDLE) {
      const q = new URLSearchParams(location.search);
      from = { r: document.referrer.slice(0, 300), u: (q.get("utm_source") || q.get("ref") || "").slice(0, 40) };
    }
    sessionStorage.setItem(SEEN, String(now));
  } catch {}
  pulse("p", path); timer ??= setTimeout(send, 4000);
}
function click(ev: MouseEvent) {
  const el = ev.target as HTMLElement; if (!el.closest) return;
  const tagged = el.closest<HTMLElement>("[data-ev]");
  if (tagged) { pulse(tagged.dataset.ev!, location.pathname); return; }
  const a = el.closest<HTMLAnchorElement>("a[href]"); if (!a) return;
  if (a.protocol === "upi:") { pulse("pay", "UPI"); return; }
  if (!/^https?:$/.test(a.protocol) || a.host === location.host) return;
  const h = a.hostname.replace(/^www\./, ""), at = location.pathname;
  if (/paypal|razorpay|gumroad/.test(h)) pulse("pay", h);
  else if (h === "github.com") pulse("gh", at);
  else if (h === "ig.me") pulse("dm", at);
  else if (h === "instagram.com") pulse(/^\/(reel|p)\//.test(a.pathname) ? "reel" : "ig", at);
  else if (h === "wa.me" || /\/intent\/|share-offsite/.test(a.pathname)) pulse("share", at);
  else pulse("out", h);
}

export default function Pulse() {
  const path = usePathname();
  useEffect(page, [path]);
  useEffect(() => {
    start = Date.now();
    const vis = () => { if (document.visibilityState === "hidden") send(); else start = Date.now(); };
    document.addEventListener("click", click, true); document.addEventListener("visibilitychange", vis);
    return () => { document.removeEventListener("click", click, true); document.removeEventListener("visibilitychange", vis); };
  }, []);
  return null;
}
