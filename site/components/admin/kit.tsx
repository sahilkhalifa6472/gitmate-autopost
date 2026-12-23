"use client";
// Small shared pieces of /sahil-admin: data shape, API call, confirm dialog, status labels.
import { useEffect, useState, type ReactNode } from "react";
import type { Collection, Order, Repo, Settings } from "@/lib/types";
import type { Template } from "@/lib/tpl";
import { Icon } from "../ui";

export type Data = {
  repos: Repo[]; orders: Order[]; waitlist: [string, string][]; settings: Settings; collections: Collection[]; templates: Template[];
  reelsPending?: number; paypal?: string; storeKind: string; githubToken: boolean; opensAt: string; locked: boolean;
};
export type Page = "home" | "analytics" | "listings" | "add" | "orders" | "waitlist" | "collections" | "templates" | "settings";
export type Shared = { d: Data; reload: () => Promise<void>; flash: (m: string) => void; go: (p: Page) => void; ask: Ask };

export async function post(url: string, body: unknown) {
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401) { location.href = "/sahil-admin/login"; throw new Error("Log in again"); }
  if (!r.ok) throw new Error(j.error || "Failed");
  return j;
}

export const sold = (o: Order) => ["paid", "approved", "live"].includes(o.status);
export const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
export const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;
/** small picture for lists: our own light copy when there is one */
export const thumb = (r: Repo) => (r.cover && (r.thumbs?.[r.cover] || r.cover)) || r.art?.cover || r.icon || r.gh?.avatar || "";

export type Tone = "ok" | "warn" | "bad" | "off" | "new";
export function Tag({ tone, children }: { tone: Tone; children: ReactNode }) { return <span className={`ad-tag t-${tone}`}>{children}</span>; }
export const LABEL: Record<Repo["status"], string> = { live: "Live", draft: "Draft", hidden: "Hidden" };
export const REPO_TONE: Record<Repo["status"], Tone> = { live: "ok", draft: "warn", hidden: "off" };

/** What each order status means in plain words, and the next step. */
export const ORDER: Record<Order["status"], { label: string; tone: Tone; next?: Order["status"]; button?: string; hint: string }> = {
  unpaid: { label: "Waiting for payment", tone: "warn", next: "paid", button: "Payment received", hint: "Check PayPal / UPI for this order code, then confirm." },
  paid: { label: "Paid", tone: "new", next: "approved", button: "Approve", hint: "Listing is live and the reel gets its date. Check the repo, then approve." },
  approved: { label: "Approved", tone: "ok", next: "live", button: "Reel is posted", hint: "Mark it done once the reel is on Instagram." },
  live: { label: "Done", tone: "ok", hint: "Listing and reel are both out." },
  rejected: { label: "Rejected", tone: "bad", hint: "Rejected or refunded." },
};

export function Head({ title, sub, children, back }: { title: string; sub?: ReactNode; children?: ReactNode; back?: () => void }) {
  return (
    <div className="ad-head">
      {back && <button className="ad-ic" onClick={back} aria-label="Back"><Icon n="back" s={18} /></button>}
      <div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>
      {children && <div className="ad-head-r">{children}</div>}
    </div>
  );
}
export function Box({ title, hint, children, action }: { title?: ReactNode; hint?: ReactNode; children: ReactNode; action?: ReactNode }) {
  return <section className="ad-box">{title && <header><div><h2>{title}</h2>{hint && <p>{hint}</p>}</div>{action}</header>}{children}</section>;
}
export function Filters<T extends string>({ items, on, set, label }: { items: [T, string, number?][]; on: T; set: (v: T) => void; label: string }) {
  return <div className="ad-filters" role="group" aria-label={label}>{items.map(([v, l, n]) => <button key={v} aria-pressed={on === v} onClick={() => set(v)}>{l}{n != null && <em>{n}</em>}</button>)}</div>;
}
export function Switch({ on, set, title, hint }: { on: boolean; set: (v: boolean) => void; title: string; hint?: ReactNode }) {
  return <div className="ad-switch"><span><b>{title}</b>{hint && <small>{hint}</small>}</span><button type="button" className="sw" role="switch" aria-checked={on} aria-pressed={on} aria-label={title} onClick={() => set(!on)} /></div>;
}
export function Nothing({ icon, title, children }: { icon: string; title: string; children?: ReactNode }) {
  return <div className="ad-none"><i><Icon n={icon} s={22} /></i><b>{title}</b>{children}</div>;
}

// ---- confirm dialog (replaces window.confirm) ----
type Q = { title: string; text?: ReactNode; yes: string; danger?: boolean };
export type Ask = (q: Q) => Promise<boolean>;
export function useAsk(): [Ask, ReactNode] {
  const [q, setQ] = useState<(Q & { done: (v: boolean) => void }) | null>(null);
  const close = (v: boolean) => { q?.done(v); setQ(null); };
  useEffect(() => {
    if (!q) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") close(false); };
    addEventListener("keydown", k); return () => removeEventListener("keydown", k);
  });
  const ask: Ask = (x) => new Promise((done) => setQ({ ...x, done }));
  return [ask, q && (
    <div className="ad-dim" onClick={() => close(false)}>
      <div className="ad-dialog" role="alertdialog" aria-modal="true" aria-label={q.title} onClick={(e) => e.stopPropagation()}>
        <h2>{q.title}</h2>{q.text && <div className="ad-dialog-t">{q.text}</div>}
        <div><button className="ad-btn" onClick={() => close(false)}>Cancel</button><button className={`ad-btn ${q.danger ? "bad" : "main"}`} autoFocus onClick={() => close(true)}>{q.yes}</button></div>
      </div>
    </div>
  )];
}
