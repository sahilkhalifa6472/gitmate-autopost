"use client";
// Card cover that keeps sliding through all of a repo's media (screenshots, GIFs, videos).
// Runs only while the card is on screen; one picture = a plain image, no timer.
import { useEffect, useRef, useState } from "react";
import { isGif, px } from "@/lib/format";

const isVid = (u: string) => /\.(mp4|webm|mov)(\?|#|$)/i.test(u);

export default function Slides({ srcs, alt, ar }: { srcs: string[]; alt: string; ar: number }) {
  const [i, setI] = useState(0);
  const [anim, setAnim] = useState(true);
  const box = useRef<HTMLDivElement>(null);
  const n = srcs.length;
  useEffect(() => {
    if (n < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let t: ReturnType<typeof setInterval> | undefined;
    const start = () => { if (!t) t = setInterval(() => { setAnim(true); setI((x) => x + 1); }, 2600 + (alt.length % 5) * 250); };
    const stop = () => { clearInterval(t); t = undefined; };
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? start() : stop()), { threshold: 0.3 });
    if (box.current) io.observe(box.current);
    return () => { stop(); io.disconnect(); };
  }, [n, alt]);
  // after sliding onto the copy of the first slide, jump back to the real one without animation
  const end = () => { if (i >= n) { setAnim(false); setI(0); } };
  const list = n > 1 ? [...srcs, srcs[0]] : srcs;
  return (
    <div ref={box} className="sl" style={{ aspectRatio: `1/${ar}` }}>
      <div className="slt" style={{ transform: `translateX(-${i * 100}%)`, transition: anim ? "transform .7s cubic-bezier(.65,0,.25,1)" : "none" }} onTransitionEnd={end}>
        {list.map((s, j) => (j > i + 1 && j !== n) || ((isGif(s) || isVid(s)) && j !== i) ? <span key={j} className="fit" /> : isVid(s)
          ? <video key={j} src={s} muted loop playsInline autoPlay preload="metadata" aria-hidden />
          : s.startsWith("/cv/") ? <img key={j} src={px(s, 640)} alt={j ? "" : alt} loading="lazy" decoding="async" />
          : <span key={j} className="fit">{!isGif(s) && <img className="fit-b" src={px(s, 32, 40)} alt="" aria-hidden loading="lazy" />}<img className="fit-f" src={px(s, 640)} alt={j ? "" : alt} loading="lazy" decoding="async" /></span>)}
      </div>
      {n > 1 && <span className="dots">{srcs.slice(0, 6).map((_, j) => <i key={j} className={j === i % n ? "on" : ""} />)}</span>}
    </div>
  );
}
