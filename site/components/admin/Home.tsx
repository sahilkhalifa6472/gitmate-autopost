"use client";
// First screen: is the site open, what needs the owner now, and the main numbers.
import type { Repo } from "@/lib/types";
import type { Analytics } from "@/lib/an";
import { applyOffer } from "@/lib/offer";
import { ago, k } from "@/lib/format";
import { Icon } from "../ui";
import { useStats } from "./Analytics";
import { Box, Head, Nothing, ORDER, plural, sold, Tag, thumb, when, type Page, type Shared } from "./kit";

export default function Home({ d, go, state, onEdit }: Shared & { state: string; onEdit: (r: Repo) => void }) {
  const s = d.settings, n = (st: string) => d.orders.filter((o) => o.status === st).length;
  const paid = d.orders.filter(sold), money = paid.reduce((a, o) => a + o.amount, 0);
  const live = d.repos.filter((r) => r.status === "live").length, drafts = d.repos.filter((r) => r.status === "draft").length;
  const offer = applyOffer(s, paid.length), offerOn = offer.price === s.price && offer.price < s.regular;
  const { d: today } = useStats<Analytics>("range=today");
  const todo: [string, string, string, Page][] = [];
  if (n("paid")) todo.push(["cash", `${plural(n("paid"), "paid order")} to approve`, "Check the repo, then approve", "orders"]);
  if (n("unpaid")) todo.push(["clock", `${plural(n("unpaid"), "order")} waiting for payment`, "Money in PayPal / UPI? Confirm it", "orders"]);
  if (d.reelsPending) todo.push(["reel", `${plural(d.reelsPending, "posted reel")} not on the site yet`, "Add them as listings in one tap", "listings"]);
  if (drafts) todo.push(["grid", `${plural(drafts, "draft listing")} not published`, "Finish and publish, or delete", "listings"]);
  if (!s.indiaPay || !s.inrRate) todo.push(["tag", "India payment is not set", "Buyers in India can't pay by UPI until you fill it", "settings"]);
  const kpi: [string, string, string, Page][] = [
    ["Money earned", `$${money}`, plural(paid.length, "paid order"), "orders"],
    ["Visitors today", today ? k(today.now.visitors) : "…", today?.live ? `${today.live} on the site now` : today ? plural(today.now.views, "page view") : "", "analytics"],
    ["Live listings", String(live), `${d.repos.length} in total`, "listings"],
    ["Open orders", String(n("unpaid") + n("paid") + n("approved")), `${n("paid")} to approve`, "orders"],
  ];
  return (
    <>
      <Head title="Home" sub="Everything on gitmate.site at a glance" />
      {d.storeKind !== "redis" && <p className="ad-note bad">No database connected: nothing you save here is kept online.</p>}
      <div className="ad-hero">
        <div><small>Website</small><b>{state}</b>
          <p>{s.mode !== "live" ? "Visitors see the teaser page. Turn the site on in Settings." : d.locked ? `Opens by itself on ${when(d.opensAt)}. Listings and blog are already open.` : "Everyone can browse, search and order."}</p></div>
        <div><small>Price right now</small><b>${offer.price}{offerOn && <s>${s.regular}</s>}</b>
          <p>{offerOn ? <>Launch price until {when(s.offerEndsAt)}{offer.spotsLeft != null && `, ${offer.spotsLeft} of ${s.offerSpots} spots left`}{offer.bogo && ". 2nd repo free"}</> : "Regular price"}</p>
          {offerOn && offer.spotsLeft != null && <i className="ad-bar"><i style={{ width: `${Math.min(100, (paid.length / s.offerSpots) * 100)}%` }} /></i>}</div>
      </div>
      <div className="ad-kpis">{kpi.map(([l, v, t, p]) => <button key={l} onClick={() => go(p)}><small>{l}</small><b>{v}</b><em>{t}</em></button>)}</div>
      <div className="ad-cols">
        <Box title="Needs you">
          {todo.length ? <div className="ad-rows">{todo.map(([ic, t, h, p]) => <button key={t} className="ad-row" onClick={() => go(p)}><i className="ad-rowic"><Icon n={ic} s={18} /></i><span><b>{t}</b><small>{h}</small></span><Icon n="arr" s={16} /></button>)}</div>
            : <Nothing icon="check" title="All done"><p>Nothing is waiting for you.</p></Nothing>}
        </Box>
        <Box title="Latest orders" action={d.orders.length > 0 && <button className="ad-link" onClick={() => go("orders")}>See all</button>}>
          {d.orders.length ? <div className="ad-rows">{d.orders.slice(0, 4).map((o) => <button key={o.id} className="ad-row" onClick={() => go("orders")}><span><b>{o.repos[0]?.name || o.id}{o.repos.length > 1 && ` + ${o.repos.length - 1}`}</b><small>${o.amount} · {ago(o.createdAt)}</small></span><Tag tone={ORDER[o.status].tone}>{ORDER[o.status].label}</Tag></button>)}</div>
            : <Nothing icon="cash" title="No orders yet"><p>They show up here as soon as someone submits a repo.</p></Nothing>}
        </Box>
      </div>
      <Box title="New on the site" action={<button className="ad-link" onClick={() => go("listings")}>All listings</button>}>
        <div className="ad-new">{d.repos.slice(0, 6).map((r) => <button key={r.slug} onClick={() => onEdit(r)}><span>{thumb(r) && <img src={thumb(r)} alt="" loading="lazy" />}</span><b>{r.name}</b><small>★ {k(r.gh?.stars)} · {ago(r.addedAt)}</small></button>)}</div>
      </Box>
    </>
  );
}
