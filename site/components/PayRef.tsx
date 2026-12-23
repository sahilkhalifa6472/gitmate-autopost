"use client";
import { useState } from "react";

export default function PayRef({ id, sent }: { id: string; sent?: string }) {
  const [ref, setRef] = useState(""); const [done, setDone] = useState(sent || ""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  async function go(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    const r = await fetch("/api/payref", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, ref }) }).catch(() => null);
    const j = await r?.json().catch(() => ({}));
    setBusy(false);
    if (r?.ok) setDone(ref); else setErr(j?.error || "Could not save, try again.");
  }
  if (done) return <p className="msg" role="status">We have your reference {done}. We check it and confirm here within 24 hours.</p>;
  return (
    <form className="fm" onSubmit={go}>
      <label htmlFor="pRef">Paid? Enter the UPI reference number<input id="pRef" required value={ref} onChange={(e) => setRef(e.target.value)} inputMode="numeric" autoComplete="off" placeholder="12 digits, from your payment app" /></label>
      {err && <p className="msg err" role="alert">{err}</p>}
      <button className="btn g" disabled={busy}>{busy ? "Saving…" : "I have paid"}</button>
    </form>
  );
}
