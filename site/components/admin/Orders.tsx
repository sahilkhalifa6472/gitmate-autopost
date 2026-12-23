"use client";
import { useState } from "react";
import type { Order } from "@/lib/types";
import { ago, k } from "@/lib/format";
import { Icon } from "../ui";
import { Filters, Head, Nothing, ORDER, post, sold, Tag, when, type Shared } from "./kit";

type F = "open" | Order["status"] | "all";
const STEPS: [Order["status"], string][] = [["unpaid", "Ordered"], ["paid", "Paid"], ["approved", "Approved"], ["live", "Reel out"]];

export default function Orders({ d, reload, flash, ask }: Shared) {
  const [f, setF] = useState<F>("open"); const [busy, setBusy] = useState("");
  const is = (o: Order, x: F) => x === "all" || (x === "open" ? ["unpaid", "paid", "approved"].includes(o.status) : o.status === x);
  const n = (x: F) => d.orders.filter((o) => is(o, x)).length;
  const list = d.orders.filter((o) => is(o, f));

  async function set(o: Order, status: Order["status"]) {
    if (status === "paid" && !(await ask({ title: `Got $${o.amount} for ${o.id}?`, text: `${o.repos.map((r) => r.name || r.url).join(" and ")} will go live on the site right away and the reel gets a date.`, yes: "Yes, payment received" }))) return;
    if (status === "rejected" && !(await ask({ title: `Reject ${o.id}?`, text: sold(o) ? `They already paid $${o.amount}. This does not send money back: refund it in PayPal / UPI yourself. The listing stays until you hide it.` : "The buyer's order page will show it as refunded.", yes: "Reject", danger: true }))) return;
    setBusy(o.id);
    try { await post("/api/admin/order", { id: o.id, status }); flash(`${o.id}: ${ORDER[status].label}`); await reload(); } catch (e: any) { flash(e.message); }
    setBusy("");
  }
  const copy = (t: string) => navigator.clipboard.writeText(t).then(() => flash("Copied"), () => flash("Could not copy"));
  return (
    <>
      <Head title="Orders" sub={`$${d.orders.filter(sold).reduce((a, o) => a + o.amount, 0)} earned from ${d.orders.filter(sold).length} paid orders`} />
      <Filters label="Show" on={f} set={setF} items={[["open", "Open", n("open")], ["unpaid", "Waiting", n("unpaid")], ["paid", "Paid", n("paid")], ["approved", "Approved", n("approved")], ["live", "Done", n("live")], ["rejected", "Rejected", n("rejected")], ["all", "All", n("all")]]} />
      {!list.length && <Nothing icon="cash" title={f === "open" ? "No open orders" : "Nothing here"}><p>New orders from the site show up here.</p></Nothing>}
      <div className="ad-orders">{list.map((o) => {
        const m = ORDER[o.status], at = STEPS.findIndex(([s]) => s === o.status), ig = o.ig?.replace(/^@/, "");
        return (
          <article key={o.id} className="ad-box ad-order">
            <header><div><h2>${o.amount} <button className="mono" title="Copy order code" onClick={() => copy(o.id)}>{o.id} <Icon n="copy" s={13} /></button></h2><p title={when(o.createdAt)}>{ago(o.createdAt)}</p></div><Tag tone={m.tone}>{m.label}</Tag></header>
            {at >= 0 && <ol className="ad-track">{STEPS.map(([s, l], i) => <li key={s} className={i < at || o.status === "live" ? "past" : i === at ? "now" : ""}>{l}</li>)}</ol>}
            <div className="ad-orepos">{o.repos.map((r) => <a key={r.url} href={r.url} target="_blank" rel="noreferrer"><Icon n="gh" s={17} /><span><b>{r.name || r.url}</b><small>{r.url.replace("https://github.com/", "")} · ★ {k(r.stars)}</small></span>{r.free && <Tag tone="off">Free</Tag>}</a>)}</div>
            {o.payRef && <p className="ad-ref">UPI reference <button className="mono" onClick={() => copy(o.payRef!)}>{o.payRef} <Icon n="copy" s={13} /></button></p>}
            {o.note && <blockquote>{o.note}</blockquote>}
            <div className="ad-contact">{ig && <a className="ad-btn sm" href={`https://ig.me/m/${encodeURIComponent(ig)}`} target="_blank" rel="noreferrer"><Icon n="ig" s={15} /> @{ig}</a>}{o.email && <a className="ad-btn sm" href={`mailto:${o.email}?subject=${encodeURIComponent(`git.mate order ${o.id}`)}`}><Icon n="chat" s={15} /> {o.email}</a>}</div>
            <footer><p>{m.hint}</p><div>
              {!["rejected", "live"].includes(o.status) && <button className="ad-btn" disabled={busy === o.id} onClick={() => set(o, "rejected")}>Reject</button>}
              {m.next && <button className="ad-btn main" disabled={busy === o.id} onClick={() => set(o, m.next!)}>{busy === o.id ? "Saving…" : m.button}</button>}
            </div></footer>
          </article>
        );
      })}</div>
    </>
  );
}
