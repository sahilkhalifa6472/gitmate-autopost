"use client";
import { STEPS } from "@/lib/steps";
import { useEffect, useState } from "react";
import { Icon } from "./ui";
import { px } from "@/lib/format";

// reload: at zero the page reloads itself, so everyone waiting sees the site open
export function Countdown({ to, reload }: { to: string; reload?: boolean }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const left = Math.max(0, Date.parse(to) - (now ?? Date.parse(to)));
  const done = now != null && left === 0;
  useEffect(() => { if (!reload || !done) return; const t = setTimeout(() => location.reload(), 2000 + Math.random() * 6000); return () => clearTimeout(t); }, [reload, done]);
  const parts = [[Math.floor(left / 864e5), "days"], [Math.floor(left / 36e5) % 24, "hours"], [Math.floor(left / 6e4) % 60, "min"], [Math.floor(left / 1e3) % 60, "sec"]] as const;
  return <div className="cd" role="timer" aria-label="Time left">{parts.map(([v, l]) => <div key={l}><b key={now == null ? "x" : v} className="flip">{now == null ? "--" : String(v).padStart(2, "0")}</b><small>{l}</small></div>)}</div>;
}

export function Waitlist() {
  const [email, setEmail] = useState(""); const [state, setState] = useState<"" | "busy" | "ok" | "err">(""); const [msg, setMsg] = useState("");
  async function go(e: React.FormEvent) {
    e.preventDefault(); setState("busy");
    const r = await fetch("/api/waitlist", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email }) }).catch(() => null);
    const j = await r?.json().catch(() => ({}));
    if (r?.ok) { setState("ok"); setMsg("You’re on the list. See you on Friday, 8 PM India time."); } else { setState("err"); setMsg(j?.error || "Could not save, try again."); }
  }
  if (state === "ok") return <p className="msg" style={{ maxWidth: 480, margin: "0 auto" }}><Icon n="check" s={15} w={3} /> {msg}</p>;
  return (
    <div style={{ maxWidth: 480, margin: "0 auto" }}>
      <form className="hs wl" onSubmit={go}>
        <input id="wl" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email" aria-label="Email" autoComplete="email" />
        <button className="btn sm" disabled={state === "busy"}>{state === "busy" ? "Saving…" : "Save my spot"}</button>
      </form>
      {state === "err" && <p className="mut" role="alert" style={{ fontSize: 13, margin: "8px 0 0" }}>{msg}</p>}
    </div>
  );
}

// Launch page: no email. People type their repo link, we copy "FEATURE <link>" and open our Instagram chat, they paste and send.
// (Instagram has no way to open a chat with the text already typed, so it goes through the clipboard.)
export function DmFeature({ ig }: { ig: string }) {
  const [repo, setRepo] = useState(""); const [copied, setCopied] = useState<"" | "ok" | "no">("");
  const msg = `FEATURE ${repo.trim() || "github.com/you/your-app"}`;
  const copy = () => { try { navigator.clipboard.writeText(`FEATURE ${repo.trim()}`.trim()).then(() => setCopied("ok"), () => setCopied("no")); } catch { setCopied("no"); } };
  return (
    <div className="dmf">
      <h2>Built something? Send us your repo.</h2>
      <label htmlFor="dmRepo">Your repo link<input id="dmRepo" type="text" inputMode="url" autoComplete="off" autoCapitalize="off" spellCheck={false} value={repo} onChange={(e) => { setRepo(e.target.value); setCopied(""); }} placeholder="github.com/you/your-app" /></label>
      <div className="dmb"><small>Your DM to @{ig}</small><p>{msg}</p></div>
      <a className="sbtn" href={`https://ig.me/m/${ig}`} target="_blank" rel="noreferrer" onClick={copy}><Icon n="ig" s={18} /> Copy and open Instagram</a>
      <p className="dmh" role="status">{copied === "ok" ? "Copied. Paste it in the chat and send." : copied === "no" ? `Type ${msg} in the chat and send.` : "Paste it in the chat and send. That’s all."}</p>
    </div>
  );
}

export function Gallery({ images, name }: { images: string[]; name: string }) {
  const [i, setI] = useState(0);
  if (!images.length) return null;
  return (
    <div className="gal">
      <div className="gmain"><img src={px(images[i], 1080, 80)} alt={`${name} screenshot ${i + 1}`} /><span className="pill b cnt">{i + 1} / {images.length}</span></div>
      {images.length > 1 && <div className="thumbs">{images.map((x, n) => <button key={x} aria-pressed={n === i} aria-label={`Screenshot ${n + 1}`} onClick={() => setI(n)}><img src={px(x, 128)} alt="" loading="lazy" /></button>)}</div>}
    </div>
  );
}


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


// echoes the broken URL in the 404 terminal
export function LostPath() {
  const [p, setP] = useState("/…");
  useEffect(() => { setP(decodeURIComponent(location.pathname).slice(0, 40)); }, []);
  return <span className="nf-path">{p}</span>;
}
