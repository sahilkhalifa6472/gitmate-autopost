"use client";
import { useEffect, useRef, useState } from "react";
import type { Gift } from "@/lib/giftbox";

const two = (n: number) => String(n).padStart(2, "0");
function Left({ to }: { to: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const s = Math.max(0, Math.floor((Date.parse(to) - now) / 1000));
  return <b aria-live="off">{Math.floor(s / 86400)}d {two(Math.floor(s / 3600) % 24)}h {two(Math.floor(s / 60) % 60)}m {two(s % 60)}s</b>;
}

// The locked box on the countdown page. Drag or scroll turns it; mouse over or a tap shakes it and opens the "not yet" bubble.
// The picture shows first, the 3D code loads after the page. Without WebGL the old looping video plays instead.
export default function GiftBox({ to }: { to: string }) {
  const root = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null), gift = useRef<Gift | null>(null);
  const drag = useRef({ on: false, x: 0, y: 0, at: 0, moved: 0 }), hide = useRef<ReturnType<typeof setTimeout>>(undefined), shown = useRef(false);
  const [state, setState] = useState<"wait" | "live" | "video">("wait"), [pop, setPop] = useState(0), [turned, setTurned] = useState(false);

  const excite = (forMs?: number) => {
    clearTimeout(hide.current); gift.current?.excite(true);
    if (!shown.current || forMs) setPop((n) => Math.abs(n) + 1);
    shown.current = true;
    if (forMs) hide.current = setTimeout(() => calm(0), forMs);
  };
  const calm = (wait = 500) => {
    clearTimeout(hide.current);
    hide.current = setTimeout(() => { gift.current?.excite(false); shown.current = false; setPop((n) => -Math.abs(n)); }, wait);
  };

  useEffect(() => {
    let off = false, seen = true; let io: IntersectionObserver | undefined;
    const reduced = matchMedia("(prefers-reduced-motion:reduce)").matches;
    const run = () => gift.current?.run(seen && !document.hidden);
    const scroll = () => { const room = document.documentElement.scrollHeight - innerHeight; if (!reduced && room > 60) gift.current?.scrollTo(Math.min(1, Math.max(0, scrollY / room))); };
    import("@/lib/giftbox").then(({ createGift }) => {
      if (off || !stage.current) return;
      gift.current = createGift(stage.current, reduced); setState("live");
      io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); }); io.observe(stage.current);
      scroll(); run();
      document.addEventListener("visibilitychange", run); window.addEventListener("scroll", scroll, { passive: true });
    }).catch(() => { if (!off) setState("video"); });
    return () => {
      off = true; io?.disconnect(); clearTimeout(hide.current);
      document.removeEventListener("visibilitychange", run); window.removeEventListener("scroll", scroll);
      gift.current?.dispose(); gift.current = null;
    };
  }, []);

  const on = (e: React.PointerEvent) => gift.current ? gift.current.hit(e.clientX, e.clientY) : true;
  const down = (e: React.PointerEvent) => {
    if (e.button || !on(e)) return;
    drag.current = { on: true, x: e.clientX, y: e.clientY, at: e.timeStamp, moved: 0 };
    e.currentTarget.setPointerCapture(e.pointerId); gift.current?.hold(true);
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current, mouse = e.pointerType === "mouse";
    if (d.on) {
      const dx = e.clientX - d.x, dy = e.clientY - d.y; d.moved += Math.abs(dx) + Math.abs(dy);
      gift.current?.drag(dx, mouse ? dy : 0, (e.timeStamp - d.at) / 1000); d.x = e.clientX; d.y = e.clientY; d.at = e.timeStamp;
      if (d.moved > 40) setTurned(true);
    } else if (mouse) {
      const b = e.currentTarget.getBoundingClientRect(), hit = on(e);
      gift.current?.look(((e.clientX - b.left) / b.width) * 2 - 1);
      root.current?.classList.toggle("on", hit);
      if (hit) excite(); else if (shown.current) calm();
    }
  };
  const up = (e: React.PointerEvent) => {
    const d = drag.current; if (!d.on) return;
    d.on = false; gift.current?.hold(false);
    if (e.timeStamp - d.at > 90) gift.current?.nudge(0); // stopped before letting go: no spin
    if (e.type === "pointerup" && e.pointerType !== "mouse" && d.moved < 12) { navigator.vibrate?.([70, 40, 70, 40, 140]); excite(4500); }
  };
  const keys = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); excite(4500); }
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); gift.current?.nudge(e.key === "ArrowLeft" ? -3 : 3); }
  };

  return (
    <div className="sbox" ref={root}>
      <div className={`sbx ${state}`} role="button" tabIndex={0} aria-label="The locked git.mate box. Press to shake it, arrow keys turn it."
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={(e) => { if (e.pointerType !== "mouse") return; root.current?.classList.remove("on"); gift.current?.look(0); if (shown.current && !drag.current.on) calm(); }} onKeyDown={keys}>
        <div className="sbg" ref={stage} />
        {state === "video" && <video src="/soon/box.mp4" poster="/soon/box.webp" autoPlay muted loop playsInline />}
      </div>
      <div role="status">{pop > 0 && <div className="spop" key={pop}><span>We know you’re excited.</span><small>But it opens in</small><Left to={to} /></div>}</div>
      {state === "live" && <p className={`shint${turned ? " off" : ""}`}>Drag to spin it</p>}
    </div>
  );
}
