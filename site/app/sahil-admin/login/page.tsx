"use client";
import { useEffect, useState } from "react";
export default function Login() {
  const [pw, setPw] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  useEffect(() => { if (new URLSearchParams(location.search).get("e") === "session") setErr("Login didn't stick. Close other tabs, clear this site's cookies, then try again."); }, []);
  async function go(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    const r = await fetch("/api/login", { cache: "no-store", credentials: "same-origin", method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password: pw }) });
    if (r.ok) location.replace(`/sahil-admin?t=${Date.now()}`); else { setErr((await r.json().catch(() => ({}))).error || "Failed"); setBusy(false); }
  }
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 18 }}>
      <form className="panel fm" style={{ width: "min(380px,100%)" }} onSubmit={go}>
        <div className="logo"><span className="bead">&gt;_</span>git.mate admin</div>
        <label htmlFor="pw">Password<input id="pw" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus autoComplete="current-password" /></label>
        {err && <p className="msg err">{err}</p>}
        <button className="btn" disabled={busy || !pw}>{busy ? "Checking…" : "Log in"}</button>
      </form>
    </main>
  );
}
