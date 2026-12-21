"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

// AI chat settings: extra instructions (money talk is always blocked)
export default function SalesForm({ notes }: { notes: string }) {
  const router = useRouter();
  const [v, setV] = useState({ notes });
  const [msg, setMsg] = useState("");
  return (
    <form className="grid" style={{ gap: 10, marginTop: 10 }} onSubmit={async (e) => {
      e.preventDefault(); setMsg("");
      const r = await fetch("/api/sales", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "cfg", ...v }) });
      setMsg(r.ok ? "Saved" : "Failed"); router.refresh();
    }}>
      <label className="sub" style={{ margin: 0 }}>Extra instructions for the AI (optional)<textarea rows={3} value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} placeholder="e.g. Launch is on 27 Dec" /></label>
      <div><button className="btn pri sm">Save</button> {msg && <span className="msg">{msg}</span>}</div>
    </form>
  );
}
