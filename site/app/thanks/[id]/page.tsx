import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { payUrl } from "@/lib/pay";
import { Footer, Icon, Nav } from "@/components/ui";
import { getOrder, getSettings } from "@/lib/db";
import { Copy } from "@/components/client";
import { bookedDate } from "@/lib/paid";
import { indiaPay } from "@/lib/upi";
import PayRef from "@/components/PayRef";
export const dynamic = "force-dynamic";
export const metadata = { title: "Order saved", robots: { index: false } };
type P = { params: Promise<{ id: string }>; searchParams: Promise<{ paid?: string }> };
export default async function Thanks({ params, searchParams }: P) {
  const { id } = await params;
  const back = (await searchParams).paid === "1";
  const [o, s] = await Promise.all([getOrder(id), getSettings()]);
  if (!o) notFound();
  const paid = o.status !== "unpaid";
  const h = await headers();
  const base = `${h.get("x-forwarded-proto") || "https"}://${h.get("x-forwarded-host") || h.get("host")}`;
  const pay = paid ? "" : await payUrl(o, s, base);
  const india = paid ? null : await indiaPay(o, s).catch(() => null);
  const booked = paid ? await bookedDate(o.id) : null;
  const day = booked?.date ? new Date(booked.date + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long" }) : "";
  return (
    <div className="wrap">
      <Nav on="feature" ig={s.instagram} />
      <section className="done">
        <span className="pill">{paid ? <><Icon n="check" s={12} w={3} /> Payment received</> : "Step 2 of 2"}</span>
        <h2 style={{ marginTop: 12 }}>{paid ? "You’re in the queue." : `Pay $${o.amount} to book your spot.`}</h2>
        <p className="mut">{paid ? (day ? `Your page is live on git.mate and your reel goes up on @${s.instagram} on ${day}.` : "Your page goes live on git.mate now. We’ll book your Instagram date within minutes, check back here.") : `Add your order code ${o.id} in the payment note so we can match it.`}</p>
        <div className="ticket">
          <span className="mono" style={{ fontSize: 12, opacity: .6, fontWeight: 700 }}>git.mate feature · {o.id}</span>
          {o.repos[0]?.image && <img src={o.repos[0].image} alt="" />}
          {o.repos.map((r) => <div key={r.url} style={{ marginTop: 10 }}><div style={{ fontSize: 22, fontWeight: 900, letterSpacing: "-.03em" }}>{r.name || r.url} {r.free && <span className="pill" style={{ background: "var(--p)", color: "var(--t)" }}>FREE</span>}</div><span className="mono" style={{ opacity: .6, fontSize: 12 }}>{r.url.replace("https://", "")}</span></div>)}
          <hr />
          <div style={{ display: "flex", justifyContent: "space-between" }}><span><small style={{ opacity: .6 }}>Status</small><br /><b>{{ unpaid: "Waiting for payment", paid: "In review", approved: "Approved", live: "Live", rejected: "Refunded" }[o.status]}</b></span><span><small style={{ opacity: .6 }}>Total</small><br /><b>${o.amount}</b></span></div>
        </div>
        {!paid && back && <p className="msg" style={{ maxWidth: 420, margin: "0 auto 12px" }}>Thanks! We got you back from PayPal. We’ll match your payment to code <b>{o.id}</b> and confirm within 24 hours.</p>}
        {!paid && !back && (pay ? <a className="btn" href={pay} style={{ minWidth: 260 }}>Pay ${o.amount} now</a> : !india && <p className="msg" style={{ maxWidth: 420, margin: "0 auto" }}>Payment link coming soon. DM @{s.instagram} your code <b>{o.id}</b> and we’ll send it.</p>)}
        {india && !back && <div className="panel upi">
          <h3>In India? Pay ₹{india.inr}{india.qr ? " by UPI" : ""}</h3>
          {india.qr && <div className="qr" role="img" aria-label={`UPI QR code for ₹${india.inr}`} dangerouslySetInnerHTML={{ __html: india.qr }} />}
          <a className="btn" href={india.link}>{india.qr ? "Open my UPI app" : `Pay ₹${india.inr}`}</a>
          {india.upi && <p className="mut">Or send ₹{india.inr} to <b>{india.upi}</b> with the note {o.id}</p>}
          <PayRef id={o.id} sent={o.payRef} />
        </div>}
        <div style={{ display: "flex", justifyContent: "center", gap: 8, marginTop: 14, alignItems: "center" }}><span className="mono mut" style={{ fontSize: 13 }}>Order code {o.id}</span><Copy text={o.id} /></div>
        <div className="tl" style={{ maxWidth: 360, margin: "24px auto 0", textAlign: "left" }}>{[["Order saved", "just now"], ["Payment", paid ? "done" : "now"], ["Review", "within 48 hours"], ["Page live on git.mate", paid ? "now" : "after payment"], ["Reel on @" + s.instagram, day || "booked date"]].map(([a, b], n) => <div key={a}><span><b style={{ opacity: n < (paid ? 2 : 1) ? 1 : .55 }}>{a}</b><em>{b}</em></span></div>)}</div>
        <Link className="btn g" href="/" style={{ marginTop: 8 }}>Back to git.mate</Link>
      </section>
      <Footer ig={s.instagram} />
    </div>
  );
}
