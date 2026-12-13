"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Props = { ready: boolean; connected: boolean; channel?: string; enabled: boolean; slots: string; startAfter: string; note?: string;
  items: { id: number; title: string; yt_id?: string; publish_at?: string; error?: string }[] };

export default function YtCard(p: Props) {
  const router = useRouter();
  const [slots, setSlots] = useState(p.slots);
  const [start, setStart] = useState(p.startAfter);
  const [msg, setMsg] = useState(p.note || "");
  const [busy, setBusy] = useState(false);
  async function post(body: unknown, ok: string) {
    setBusy(true); setMsg("");
    const r = await fetch("/api/youtube", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    setMsg(r.ok ? ok + (j.run ? ` ${JSON.stringify(j.run)}` : "") : `Error: ${j.error}`);
    router.refresh();
  }
  return (
    <div className="card" style={{ marginTop: 16 }}>
      <h2>YouTube Shorts</h2>
      <div className="row">
        {!p.ready ? <span className="pill err">YT_CLIENT_ID / YT_CLIENT_SECRET missing in Vercel env</span>
          : p.connected ? <span className="pill"><span className="dot on" />{p.channel || "channel"} connected</span>
          : <a className="btn pri" href="/api/youtube/connect">Connect YouTube</a>}
        {p.connected && <span className={`pill ${p.enabled ? "" : "err"}`}><span className={`dot ${p.enabled ? "on" : ""}`} />{p.enabled ? "auto-upload ON" : "auto-upload OFF"}</span>}
      </div>
      <div className="msg">Every reel posted on Instagram is uploaded to YouTube once and scheduled into the next free slot (IST).</div>
      <label>Slots (IST, comma separated)</label>
      <input value={slots} onChange={(e) => setSlots(e.target.value)} placeholder="20:00,06:30" />
      <label>No slot before (YYYY-MM-DD, optional)</label>
      <input value={start} onChange={(e) => setStart(e.target.value)} placeholder="2026-12-31" />
      <div className="row" style={{ marginTop: 10 }}>
        <button className="btn" disabled={busy} onClick={() => post({ slots, start_after: start }, "Saved.")}>Save</button>
        {p.connected && <button className="btn" disabled={busy} onClick={() => post({ enabled: !p.enabled }, p.enabled ? "Turned off." : "Turned on.")}>{p.enabled ? "Turn off" : "Turn on"}</button>}
        {p.connected && <button className="btn" disabled={busy} onClick={() => post({ run: true }, "Ran once:")}>Upload next now</button>}
        {p.connected && <button className="btn sm" disabled={busy} onClick={() => post({ disconnect: true }, "Disconnected.")}>Disconnect</button>}
      </div>
      {msg && <div className="msg">{msg}</div>}
      {p.items.length > 0 && (
        <div style={{ marginTop: 12 }}>
          {p.items.slice(-12).reverse().map((i) => (
            <div key={i.id} className="msg">#{i.id} {i.title} · {i.yt_id ? <a href={`https://youtube.com/shorts/${i.yt_id}`} target="_blank">{i.publish_at ? new Date(i.publish_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }) : "uploaded"}</a> : <span style={{ color: "#e66" }}>{i.error}</span>}</div>
          ))}
        </div>
      )}
    </div>
  );
}
