"use client";
import { useEffect, useState } from "react";
import { Icon } from "./ui";

export function Countdown({ to }: { to: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const left = Math.max(0, Date.parse(to) - (now ?? Date.parse(to)));
  const parts = [[Math.floor(left / 864e5), "days"], [Math.floor(left / 36e5) % 24, "hours"], [Math.floor(left / 6e4) % 60, "min"], [Math.floor(left / 1e3) % 60, "sec"]] as const;
  return <div className="cd" role="timer" aria-label="Time left">{parts.map(([v, l]) => <div key={l}><b key={now == null ? "x" : v} className="flip">{now == null ? "--" : String(v).padStart(2, "0")}</b><small>{l}</small></div>)}</div>;
}

export function Waitlist() {
  const [email, setEmail] = useState(""); const [state, setState] = useState<"" | "busy" | "ok" | "err">(""); const [msg, setMsg] = useState("");
  async function go(e: React.FormEvent) {
    e.preventDefault(); setState("busy");
    const r = await fetch("/api/waitlist", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email }) }).catch(() => null);
    const j = await r?.json().catch(() => ({}));
    if (r?.ok) { setState("ok"); setMsg("You’re in. We’ll email you the moment it opens."); } else { setState("err"); setMsg(j?.error || "Could not save, try again."); }
  }
  if (state === "ok") return <p className="msg" style={{ maxWidth: 480, margin: "0 auto" }}><Icon n="check" s={15} w={3} /> {msg}</p>;
  return (
    <div style={{ maxWidth: 480, margin: "0 auto" }}>
      <form className="hs wl" onSubmit={go}>
        <input id="wl" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email for early access" aria-label="Email" autoComplete="email" />
        <button className="btn sm" disabled={state === "busy"}>{state === "busy" ? "Saving…" : "Get early access"}</button>
      </form>
      {state === "err" && <p className="mut" role="alert" style={{ fontSize: 13, margin: "8px 0 0" }}>{msg}</p>}
    </div>
  );
}

export function Gallery({ images, name }: { images: string[]; name: string }) {
  const [i, setI] = useState(0);
  if (!images.length) return null;
  return (
    <div className="gal">
      <div className="gmain"><img src={images[i]} alt={`${name} screenshot ${i + 1}`} /><span className="pill b cnt">{i + 1} / {images.length}</span></div>
      {images.length > 1 && <div className="thumbs">{images.map((x, n) => <button key={x} aria-pressed={n === i} aria-label={`Screenshot ${n + 1}`} onClick={() => setI(n)}><img src={x} alt="" loading="lazy" /></button>)}</div>}
    </div>
  );
}

const STEPS: Record<string, string[]> = {
  Windows: ["Open the <b>Releases</b> page on GitHub", "Download the <code>.exe</code> or <code>.msi</code> file", "Double click it. If Windows warns you, press <b>More info → Run anyway</b>"],
  Mac: ["Open the <b>Releases</b> page", "Download the <code>.dmg</code> file", "Drag the app into <b>Applications</b>. First time, right click → <b>Open</b>"],
  Android: ["Open the <b>Releases</b> page on your phone", "Download the <code>.apk</code> file", "Tap it and allow <b>Install unknown apps</b> once"],
  Linux: ["Open the <b>Releases</b> page", "Download the <code>.AppImage</code> or <code>.deb</code>", "Make it runnable with <code>chmod +x</code>, then open it"],
  iOS: ["Open the link from the README", "Install from the App Store or TestFlight", "Open it and allow what it asks for"],
  "Android TV": ["Open the project site from the README", "Follow the setup from your PC over Wi-Fi", "Restart the TV when it says so"],
  Web: ["Open the website from the README", "Sign in if it asks", "That’s it, it runs in your browser"],
  CLI: ["Open a terminal", "Copy the install command from the README", "Paste it, press Enter, then run the app’s command"],
};
export function Install({ platforms, url }: { platforms: string[]; url: string }) {
  const ps = platforms.length ? platforms : ["Windows"];
  const [p, setP] = useState(ps[0]);
  return (
    <div className="panel"><h3>How to install</h3>
      <div className="ptabs" role="tablist">{ps.map((x) => <span key={x} role="tab" tabIndex={0} aria-selected={x === p} className={x === p ? "on" : ""} onClick={() => setP(x)} onKeyDown={(e) => e.key === "Enter" && setP(x)}>{x}</span>)}</div>
      <ol className="steps">{(STEPS[p] || STEPS.Windows).map((s) => <li key={s}><span dangerouslySetInnerHTML={{ __html: s }} /></li>)}</ol>
      <a className="btn g" style={{ marginTop: 14, width: "100%" }} href={url + "/releases"} target="_blank" rel="noreferrer"><Icon n="gh" s={16} /> Open Releases</a>
    </div>
  );
}

export function Copy({ text }: { text: string }) {
  const [ok, setOk] = useState(false);
  return <button className="btn sm" onClick={() => navigator.clipboard?.writeText(text).then(() => { setOk(true); setTimeout(() => setOk(false), 1500); }).catch(() => {})}><Icon n={ok ? "check" : "copy"} s={14} /> {ok ? "Copied" : "Copy"}</button>;
}
