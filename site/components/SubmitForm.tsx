"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "./ui";

type Look = { ok: boolean; name?: string; stars?: number; commits?: number; license?: string; image?: string; error?: string; langs?: string };
function useLookup(url: string) {
  const [d, setD] = useState<Look | null>(null); const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!/github\.com\/[\w.-]+\/[\w.-]+/i.test(url)) { setD(null); return; }
    setBusy(true);
    const t = setTimeout(() => fetch("/api/lookup?u=" + encodeURIComponent(url)).then((r) => r.json()).then(setD).catch(() => setD(null)).finally(() => setBusy(false)), 500);
    return () => clearTimeout(t);
  }, [url]);
  return { d, busy };
}
function Preview({ l, busy }: { l: Look | null; busy: boolean }) {
  if (busy) return <span className="mut" style={{ fontSize: 13 }}>Looking it up…</span>;
  if (!l) return null;
  if (!l.ok) return <span className="msg err" style={{ fontSize: 13 }}>{l.error || "Repo not found. Is it public?"}</span>;
  return <div className="pv">{l.image ? <div className="im"><img src={l.image} alt="" /></div> : <div className="im" />}<div><b>{l.name}</b><div className="mt" style={{ display: "flex", gap: 10, flexWrap: "wrap", font: '600 12px "JetBrains Mono"', color: "var(--m)", marginTop: 4 }}><span>★ {l.stars}</span><span>{l.commits} commits</span>{l.license && <span>{l.license}</span>}</div><p className="mut" style={{ margin: "6px 0 0", fontSize: 13 }}>{l.langs || "Found it. We’ll read your README."}</p></div></div>;
}

export default function SubmitForm({ endsAt, left, ...offer }: { price: number; regular: number; bogo: boolean; endsAt: string; left?: number }) {
  // this page is cached: check the end of the offer in the browser too, so nobody sees $9 and is asked for $19
  const [over, setOver] = useState(false);
  useEffect(() => { const c = () => setOver(Date.now() >= Date.parse(endsAt)); c(); const t = setInterval(c, 5000); return () => clearInterval(t); }, [endsAt]);
  const { regular } = offer, price = over ? Math.max(offer.price, regular) : offer.price, bogo = offer.bogo && !over;
  const endsIn = regular > price ? new Date(endsAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Asia/Kolkata" }) : "";
  const [r1, setR1] = useState(""); const [r2, setR2] = useState(""); const [email, setEmail] = useState(""); const [ig, setIg] = useState(""); const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const a = useLookup(r1), b = useLookup(r2); const router = useRouter();
  async function go(e: React.FormEvent) {
    e.preventDefault(); setErr(""); setBusy(true);
    const res = await fetch("/api/submit", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ repos: [r1, bogo ? r2 : ""].filter(Boolean), email, ig, note }) }).catch(() => null);
    const j = await res?.json().catch(() => ({}));
    if (res?.ok && j?.id) router.push("/thanks/" + j.id); else { setErr(j?.error || "Something went wrong, try again."); setBusy(false); }
  }
  const built = [["Cover image", "picked from your README screenshots"], ["Live GitHub stats", "stars, forks, issues, commits, contributors"], ["Plain-English description", "what it does, for normal people"], ["Feature list", "pulled from your README"], ["Install steps", "per platform, beginner friendly"], ["Reel script + 3D reel", "voice, motion, your real screenshots"]];
  return (
    <form className="stwo" style={{ marginTop: 20 }} onSubmit={go}>
      <div className="fm">
        <label htmlFor="fRepo">Your repo<div className="sbig" style={{ margin: 0 }}><Icon n="gh" s={20} /><input id="fRepo" required value={r1} onChange={(e) => setR1(e.target.value)} placeholder="github.com/you/your-app" inputMode="url" autoComplete="off" />{a.d?.ok && <span className="pill k"><Icon n="check" s={11} w={3} /> found</span>}</div></label>
        <Preview l={a.d} busy={a.busy} />
        {bogo && <><label htmlFor="fRepo2">Your FREE second repo <small>launch offer, optional · gets a site listing + Instagram story</small><div className="sbig" style={{ margin: 0, borderStyle: "dashed" }}><Icon n="plus" s={20} /><input id="fRepo2" value={r2} onChange={(e) => setR2(e.target.value)} placeholder="github.com/you/another-app" inputMode="url" autoComplete="off" /><span className="pill">FREE</span></div></label><Preview l={b.d} busy={b.busy} /></>}
        <div className="panel" style={{ padding: 16 }}><h3>We build this for you</h3><div className="tl" style={{ margin: "8px 0 0" }}>{built.map(([t, d]) => <div key={t}><span><b>{t}</b><p>{d}</p></span></div>)}</div></div>
        <label htmlFor="fMail">Email <small>optional</small><input id="fMail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@email.com" autoComplete="email" /></label>
        <label htmlFor="fIg">Instagram <small>we message you here and tag you in the reel</small><input id="fIg" required value={ig} onChange={(e) => setIg(e.target.value)} placeholder="@yourhandle" /></label>
        <label htmlFor="fNote">Anything we should know? <small>optional</small><textarea id="fNote" rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="The problem it fixes, a demo video link…" /></label>
      </div>
      <div className="panel sum" style={{ position: "sticky", top: 90 }}>
        <h3>Your order</h3>
        <div><span>{a.d?.name || "Repo 1"} · reel + listing</span><span>{regular > price && <s className="mut">${regular}</s>} <b>${price}</b></span></div>
        {bogo && <div><span>{b.d?.name || "Repo 2"} · listing + IG story</span><b>FREE</b></div>}
        <hr /><div><b>Total</b><b style={{ fontSize: 22 }}>${price}</b></div>
        {regular > price && <div className="mut" style={{ fontSize: 13 }}><span>You save</span><span>${regular * (bogo ? 2 : 1) - price}</span></div>}
        {endsIn && <div style={{ margin: "12px 0", padding: "10px 12px", borderRadius: 12, background: "var(--l2)", border: "1px solid var(--l)", fontSize: 13.5, display: "flex", gap: 8, alignItems: "center" }}><Icon n="clock" s={16} /><span>Launch price ends <b>{endsIn}</b>{left != null && <>, or after <b>{left} more</b> {left === 1 ? "order" : "orders"}</>}</span></div>}
        {err && <p className="msg err">{err}</p>}
        <button className="btn" style={{ width: "100%", marginTop: 10 }} disabled={busy || !r1 || !ig}>{busy ? "Saving…" : "Continue to payment"}</button>
        <small className="mut" style={{ display: "block", textAlign: "center", marginTop: 10 }}>Full refund if we don’t approve it</small>
      </div>
    </form>
  );
}
