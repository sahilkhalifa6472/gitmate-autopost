"use client";
// Site-wide micro animations, same feel as the @git.mate reels:
// blur-in words on headlines, scroll reveals with stagger, number count-ups,
// pointer 3D tilt on cards and screenshots. Skipped when the user prefers reduced motion.
import { usePathname } from "next/navigation";
import { useEffect } from "react";

const REVEAL = ".sec > *:not(h1):not(.feed):not(.sres), .proofs > div, .card, .box, .stat, .tl > div, .why, .plans > *, .colc, .foot > *:not(.big), .gal, .blurgrid, .rtitle, .plats, .cta, .faq details";
const TILT = ".gmain, .blurgrid .lk, .cd div, .proofs > div, .box.dark, .why";

function words(h: HTMLElement) {
  if (h.dataset.mw) return; h.dataset.mw = "1";
  let i = 0;
  const walk = (n: Node) => {
    if (n.nodeType === 3) {
      const parts = (n.textContent || "").split(/(\s+)/);
      const f = document.createDocumentFragment();
      for (const p of parts) {
        if (!p) continue;
        if (/^\s+$/.test(p)) { f.append(p); continue; }
        const s = document.createElement("span"); s.className = "mw"; s.textContent = p; s.style.animationDelay = `${0.08 + i++ * 0.07}s`; f.append(s);
      }
      n.parentNode!.replaceChild(f, n);
    } else if (n.nodeType === 1 && !(n as HTMLElement).classList.contains("mw")) {
      const el = n as HTMLElement;
      if (el.classList.contains("ser")) { el.classList.add("mw"); el.style.animationDelay = `${0.08 + i++ * 0.07}s`; return; }
      [...el.childNodes].forEach(walk);
    }
  };
  [...h.childNodes].forEach(walk);
}

function countUp(b: HTMLElement) {
  if (b.dataset.mc) return; b.dataset.mc = "1";
  const m = /^([^\d]*)([\d.,]+)(.*)$/.exec(b.textContent || ""); if (!m || m[1].includes("$")) return;
  const target = parseFloat(m[2].replace(/,/g, "")); if (!target) return;
  const dec = (m[2].split(".")[1] || "").length, t0 = performance.now(), D = 1300;
  const step = (t: number) => {
    const p = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - p, 4);
    b.textContent = m[1] + (target * e).toFixed(dec) + m[3];
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

export default function Motion() {
  const path = usePathname();
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = document.documentElement; root.classList.add("mo");
    document.querySelectorAll<HTMLElement>("h1").forEach(words);

    // threshold 0: a tall block (the 89-card feed) is never 8% on screen, so it would stay hidden.
    const io = new IntersectionObserver((es) => {
      for (const e of es) {
        if (!e.isIntersecting) continue;
        const el = e.target as HTMLElement; el.classList.add("in"); io.unobserve(el);
        el.querySelectorAll<HTMLElement>(":scope > b").forEach(countUp);
        if (el.matches(".stat")) el.querySelectorAll<HTMLElement>("b").forEach(countUp);
      }
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0 });
    const seen = new WeakSet<Element>();
    const scan = () => {
      const groups = new Map<Element | null, number>();
      document.querySelectorAll<HTMLElement>(REVEAL).forEach((el) => {
        if (seen.has(el)) return; seen.add(el);
        const n = groups.get(el.parentElement) || 0; groups.set(el.parentElement, n + 1);
        el.classList.add("rv"); el.style.setProperty("--d", el.classList.contains("card") ? "0s" : `${Math.min(n, 8) * 0.06}s`); io.observe(el);
      });
    };
    scan();
    const mo = new MutationObserver(() => scan()); mo.observe(document.body, { childList: true, subtree: true });

    const fine = matchMedia("(pointer: fine)").matches;
    const move = (ev: PointerEvent) => {
      const el = (ev.target as HTMLElement).closest<HTMLElement>(TILT); if (!el) return;
      const r = el.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width - 0.5, y = (ev.clientY - r.top) / r.height - 0.5;
      el.style.setProperty("--rx", `${(-y * 8).toFixed(2)}deg`); el.style.setProperty("--ry", `${(x * 10).toFixed(2)}deg`); el.classList.add("tilt");
    };
    const out = (ev: PointerEvent) => { const el = (ev.target as HTMLElement).closest<HTMLElement>(TILT); if (el && !el.contains(ev.relatedTarget as Node)) { el.style.removeProperty("--rx"); el.style.removeProperty("--ry"); } };
    if (fine) { document.addEventListener("pointermove", move); document.addEventListener("pointerout", out); }
    return () => { io.disconnect(); mo.disconnect(); document.removeEventListener("pointermove", move); document.removeEventListener("pointerout", out); };
  }, [path]);
  return null;
}
