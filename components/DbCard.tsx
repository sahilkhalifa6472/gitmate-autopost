"use client";
import { useCallback, useEffect, useRef, useState } from "react";

const SB: Record<string, string> = { "no keys": "keys not added in Vercel", "no setup": "connected, setup.sql not run yet", empty: "ready for the copy", "in use": "in use" };

export default function DbCard() {
  const [st, setSt] = useState<{ supabase: string; upstash: string } | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const load = useCallback(async () => {
    try { const r = await fetch("/api/db"); if (!r.ok) throw new Error(`error ${r.status}`); setSt(await r.json()); } catch (e: any) { setMsg(`✗ ${e.message}`); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const copy = async (f?: File) => {
    setBusy(true); setMsg("Copying and checking, up to a minute…");
    try {
      const r = await fetch(`/api/db?from=${f ? "file" : "upstash"}`, { method: "POST", ...(f ? { body: f, headers: { "content-type": "application/octet-stream" } } : {}) });
      const j = await r.json().catch(() => ({ error: `error ${r.status}` }));
      setMsg(j.ok ? `✓ Everything copied and checked: ${Object.entries(j.copied).map(([k, v]) => `${v} ${k}`).join(", ")}. The dashboard now runs on Supabase.` : `✗ ${j.error}. Nothing was switched.`);
    } catch (e: any) { setMsg(`✗ ${e.message}. Reload this page to see the state.`); }
    if (file.current) file.current.value = "";
    setBusy(false); load();
  };
  const ready = st?.supabase === "empty";
  return (
    <div className="card">
      <h2>Status</h2>
      <div className="row">
        <span className={`pill ${st && !["empty", "in use"].includes(st.supabase) ? "err" : ""}`}><span className={`dot ${st?.supabase === "in use" ? "on" : ""}`} />Supabase: {st ? SB[st.supabase] || st.supabase : "checking…"}</span>
        <span className="pill"><span className={`dot ${st?.upstash === "ok" ? "on" : ""}`} />Upstash: {st ? st.upstash : "checking…"}</span>
      </div>
      {st?.supabase !== "in use" && <>
        <div className="row" style={{ marginTop: 14 }}>
          <button className="btn pri" disabled={busy || !ready || st?.upstash !== "ok"} onClick={() => copy()}>Copy from Upstash</button>
          <button className="btn" disabled={busy || !ready} onClick={() => file.current?.click()}>Use a backup file (.rdb)</button>
          <input ref={file} type="file" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) copy(f); }} />
        </div>
        <div className="msg">If Upstash is suspended: Upstash console → the database → Backups → Backup &amp; Export, then choose that file here.</div>
      </>}
      {msg && <div className="msg">{msg}</div>}
    </div>
  );
}
