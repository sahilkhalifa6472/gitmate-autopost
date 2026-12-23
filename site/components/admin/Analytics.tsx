"use client";
// Website visits (our own counter, lib/an.ts) and Instagram + YouTube views (from the dashboard).
import { useCallback, useEffect, useState, type ReactNode } from "react";
import type { Analytics as Web, Range } from "@/lib/an";
import type { ReelRange, ReelStats } from "@/lib/reelstats";
import { ago, k } from "@/lib/format";
import { Icon } from "../ui";
import { Box, Filters, Head, Nothing, plural } from "./kit";

const RANGE: [Range, string][] = [["today", "Today"], ["7d", "7 days"], ["30d", "30 days"], ["90d", "90 days"]];
const REEL: [ReelRange, string][] = [["24h", "24 hours"], ["48h", "48 hours"], ["7d", "7 days"]];
const PAGE: Record<string, string> = { "/": "Home", "/explore": "Explore", "/search": "Search", "/collections": "Collections", "/feature": "Get featured", "/submit": "Order form", "/thanks": "After the order", "/blog": "Blog", "/soon": "Countdown", "/privacy": "Privacy", "/terms": "Terms" };
const DEVICE: Record<string, string> = { phone: "Phone", pc: "Computer", tablet: "Tablet" };
const region = (c: string) => { try { return c === "??" ? "Unknown" : new Intl.DisplayNames(["en"], { type: "region" }).of(c) || c; } catch { return c; } };
const day = (d: string, o: Intl.DateTimeFormatOptions) => new Date(d.slice(0, 10) + "T00:00:00Z").toLocaleDateString("en-GB", { ...o, timeZone: "UTC" });
const hour = (h: number) => `${h % 12 || 12} ${h < 12 ? "AM" : "PM"}`;
const time = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}m ${Math.round(s % 60)}s` : `${Math.round(s)}s`);
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

export function useStats<T>(query: string) {
  const [d, setD] = useState<T | null>(null); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const load = useCallback(async (alive: () => boolean = () => true) => {
    setBusy(true);
    try {
      const r = await fetch("/api/admin/stats?" + query);
      if (r.status === 401) { location.href = "/sahil-admin/login"; return; }
      if (!r.ok) throw new Error(`The server answered ${r.status}`);
      const j = await r.json(); if (alive()) { setD(j); setErr(""); }
    } catch (e: any) { if (alive()) setErr(e.message || "No connection"); }
    if (alive()) setBusy(false);
  }, [query]);
  useEffect(() => { let on = true; load(() => on); return () => { on = false; }; }, [load]);
  return { d, err, busy, load };
}

function Change({ now, prev }: { now: number; prev?: number | null }) {
  if (!prev) return null;
  const p = pct(now - prev, prev);
  return <em className={p >= 0 ? "up" : "down"}>{p >= 0 ? "▲" : "▼"} {Math.abs(p)}%</em>;
}
function Kpi({ label, value, now, prev, sub }: { label: string; value: string; now?: number; prev?: number | null; sub?: ReactNode }) {
  return <div><small>{label}</small><b>{value}</b><span>{now != null && prev ? <><Change now={now} prev={prev} /> vs {k(prev)}</> : sub}</span></div>;
}

type Bar = { label: string; long: string; v: number; note?: string; off?: boolean };
/** Column chart. Hover, tap or focus a column to read it; the same numbers are in the table below. */
export function Columns({ bars, unit, name }: { bars: Bar[]; unit: string; name: string }) {
  const [on, setOn] = useState<number | null>(null);
  const top = Math.max(...bars.map((b) => b.v), 0), step = [1, 2, 5].flatMap((x) => Array.from({ length: 7 }, (_, i) => x * 10 ** i)).sort((a, b) => a - b).find((x) => x * 4 >= top) || 1;
  const lines = Math.max(1, Math.ceil(top / step)), max = step * lines, every = Math.ceil(bars.length / 7), b = on != null ? bars[on] : null;
  return (
    <figure className="an-chart">
      <div className="an-plot" role="group" aria-label={name} onPointerLeave={() => setOn(null)}>
        {Array.from({ length: lines + 1 }, (_, i) => <i key={i} className="an-grid" style={{ bottom: `${(i / lines) * 100}%` }}><span>{k(i * step)}</span></i>)}
        <div className="an-cols">{bars.map((x, i) => <button key={i} type="button" aria-label={`${x.long}: ${x.v} ${unit}`} className={on === i ? "on" : ""} onPointerEnter={() => setOn(i)} onFocus={() => setOn(i)} onBlur={() => setOn(null)} onClick={() => setOn(i)}>{!x.off && x.v > 0 && <i style={{ height: `${(x.v / max) * 100}%` }} />}</button>)}</div>
        {b && on != null && <p className="an-tip" style={{ left: `clamp(70px, ${((on + 0.5) / bars.length) * 100}%, calc(100% - 70px))` }}><b>{b.off ? "Not yet" : `${b.v.toLocaleString("en-IN")} ${unit}`}</b>{b.note && !b.off && <span>{b.note}</span>}<small>{b.long}</small></p>}
      </div>
      <div className="an-x" aria-hidden="true">{bars.map((x, i) => <span key={i}>{(bars.length - 1 - i) % every === 0 ? x.label : ""}</span>)}</div>
      <details><summary>Show as table</summary><div className="an-table"><table><tbody>{bars.filter((x) => !x.off).map((x, i) => <tr key={i}><th scope="row">{x.long}</th><td>{x.v.toLocaleString("en-IN")} {unit}</td>{x.note && <td>{x.note}</td>}</tr>)}</tbody></table></div></details>
    </figure>
  );
}
/** Ranked list with a thin bar under each row. */
function Ranked({ rows, total, empty }: { rows: { name: string; n: number; href?: string }[]; total?: number; empty: string }) {
  if (!rows.length) return <p className="an-empty">{empty}</p>;
  const max = Math.max(...rows.map((r) => r.n), 1);
  return <ol className="an-rank">{rows.map((r) => <li key={r.name}><span>{r.href ? <a href={r.href} target="_blank" rel="noreferrer">{r.name}</a> : r.name}</span><b>{r.n.toLocaleString("en-IN")}{total ? <small> {pct(r.n, total)}%</small> : null}</b><i><i style={{ width: `${(r.n / max) * 100}%` }} /></i></li>)}</ol>;
}

export default function Analytics() {
  const [tab, setTab] = useState<"web" | "reels">("web");
  return (
    <>
      <Head title="Analytics" sub="Who visits, what they open and what they tap" />
      <div className="an-tabs" role="group" aria-label="What to show"><button aria-pressed={tab === "web"} onClick={() => setTab("web")}>Website</button><button aria-pressed={tab === "reels"} onClick={() => setTab("reels")}>Reels and Shorts</button></div>
      {tab === "web" ? <Website /> : <Reels />}
    </>
  );
}

function Top<T extends string>({ items, on, set, busy, reload }: { items: [T, string][]; on: T; set: (v: T) => void; busy: boolean; reload: () => void }) {
  return <div className="an-top"><Filters items={items} on={on} set={set} label="Time" /><button className="ad-ic" disabled={busy} onClick={reload} aria-label="Refresh" title="Refresh"><Icon n="sync" s={17} /></button></div>;
}

function Website() {
  const [range, setRange] = useState<Range>("7d");
  const { d, err, busy, load } = useStats<Web>("range=" + range);
  const head = <Top items={RANGE} on={range} set={setRange} busy={busy} reload={() => load()} />;
  if (err && !d) return <>{head}<p className="ad-note bad">{err}</p></>;
  if (!d) return <>{head}<div className="ad-box"><p className="an-empty">Loading…</p></div></>;
  const n = d.now, p = d.prev, one = d.range === "today";
  const bars: Bar[] = d.series.map((s) => {
    const h = Number(s.at.slice(11, 13));
    return { label: one ? hour(h) : day(s.at, d.range === "7d" ? { weekday: "short" } : { day: "numeric", month: "short" }), long: one ? `${hour(h)} to ${hour((h + 1) % 24)}` : day(s.at, { weekday: "short", day: "numeric", month: "short" }), v: s.views, note: one ? plural(s.visitors, "new visitor") : plural(s.visitors, "visitor"), off: s.future };
  });
  const best = d.hours.indexOf(Math.max(...d.hours)), steps = Math.max(...d.funnel.map((f) => f.n), 1);
  return (
    <div className={`an ${busy ? "busy" : ""}`}>
      {head}
      {err && <p className="ad-note bad">Could not refresh: {err}</p>}
      {!d.since && <div className="ad-box"><Nothing icon="chart" title="No visits counted yet"><p>Counting starts when this version is live. Your own visits are never counted.</p></Nothing></div>}
      <div className="an-kpis">
        <Kpi label="Visitors" value={k(n.visitors)} now={n.visitors} prev={p?.visitors} sub={d.live ? `${d.live} on the site now` : "different people per day"} />
        <Kpi label="Page views" value={k(n.views)} now={n.views} prev={p?.views} sub={n.visits ? `${(n.views / n.visits).toFixed(1)} pages per visit` : ""} />
        <Kpi label="Time per visit" value={time(n.visits ? n.seconds / n.visits : 0)} sub={plural(n.visits, "visit")} />
        <Kpi label="GitHub clicks" value={k(n.github)} now={one ? undefined : n.github} prev={one ? null : p?.github} sub="people who went to get an app" />
      </div>
      <Box title={one ? "Page views per hour" : "Page views per day"} hint={d.live ? <span className="an-live">{plural(d.live, "person", "people")} on the site now</span> : one ? "India time" : undefined}><Columns bars={bars} unit={"views"} name="Page views" /></Box>
      <Box title="Listings people open" hint="Views of the page, and how many tapped GitHub or the reel there">
        {d.listings.length ? <div className="an-table wide"><table><thead><tr><th scope="col">Listing</th><th scope="col">Views</th><th scope="col">GitHub</th><th scope="col">Reel</th></tr></thead><tbody>
          {d.listings.map((r) => <tr key={r.slug}><th scope="row"><a href={`/r/${r.slug}`} target="_blank" rel="noreferrer">{r.name}</a></th><td>{r.views}</td><td>{r.github}{r.views > 0 && <small> {pct(r.github, r.views)}%</small>}</td><td>{r.reel}</td></tr>)}
        </tbody></table></div> : <p className="an-empty">No listing was opened in this time.</p>}
      </Box>
      <div className="ad-cols">
        <Box title="Where visits come from"><Ranked rows={d.sources} total={n.visits} empty="No visits yet." /></Box>
        <Box title="Countries"><Ranked rows={d.countries.map((c) => ({ name: region(c.name), n: c.n }))} total={n.visitors} empty="No visitors yet." /></Box>
        <Box title="Other pages"><Ranked rows={d.pages.map((x) => ({ name: PAGE[x.name] || x.name, n: x.n, href: x.name === "/thanks" ? undefined : x.name }))} empty="No page views yet." /></Box>
        <Box title="What people tap"><Ranked rows={d.clicks} empty="No taps yet." /></Box>
        <Box title="From visit to paid order" hint={d.money ? `$${d.money} from orders made in this time` : undefined}>
          <ol className="an-rank">{d.funnel.map((f) => <li key={f.name}><span>{f.name}</span><b>{f.n}</b><i><i style={{ width: `${(f.n / steps) * 100}%` }} /></i></li>)}</ol>
        </Box>
        <Box title="What people search" hint="Not found = an app to add next">
          {d.searches.length ? <ul className="an-search">{d.searches.map((s) => <li key={s.q + s.none}><span>{s.q}</span>{s.none && <em>Not found</em>}<b>{s.n}</b></li>)}</ul> : <p className="an-empty">No searches yet.</p>}
        </Box>
        <Box title="Phone or computer"><Ranked rows={d.devices.map((x) => ({ name: DEVICE[x.name] || x.name, n: x.n }))} total={n.visitors} empty="No visitors yet." /></Box>
        {!one && <Box title="Busy hours" hint={n.views ? `Most views come between ${hour(best)} and ${hour((best + 1) % 24)} India time` : "India time"}><Columns bars={d.hours.map((v: number, h: number) => ({ label: hour(h), long: `${hour(h)} to ${hour((h + 1) % 24)}`, v }))} unit="views" name="Views by hour of the day" /></Box>}
      </div>
      {d.since && <p className="an-foot">Counted since {day(d.since, { day: "numeric", month: "long", year: "numeric" })}. Someone who comes on two days counts as two visitors. Your own visits are left out.</p>}
    </div>
  );
}

function Reels() {
  const [range, setRange] = useState<ReelRange>("7d");
  const { d, err, busy, load } = useStats<ReelStats>("reels=" + range);
  const head = <Top items={REEL} on={range} set={setRange} busy={busy} reload={() => load()} />;
  if (!d) return <>{head}{err ? <p className="ad-note bad">{err}</p> : <div className="ad-box"><p className="an-empty">Loading…</p></div>}</>;
  if (!d.ready) return <>{head}<div className="ad-box"><Nothing icon="reel" title="No numbers yet"><p>The dashboard saves Instagram and YouTube views every hour. They show here after the first save.</p></Nothing></div></>;
  const both = d.totals.reduce((a, t) => a + t.gained, 0), name = { ig: "Instagram", yt: "YouTube" }, max = Math.max(d.top[0]?.gained || 0, 1);
  return (
    <div className={`an ${busy ? "busy" : ""}`}>
      {head}
      <div className="an-kpis three">
        <Kpi label="New views" value={k(both)} sub="Instagram and YouTube together" />
        {d.totals.map((t) => <Kpi key={t.platform} label={name[t.platform]} value={k(t.gained)} now={t.gained} prev={t.prev} sub={`${k(t.views)} in total, ${plural(t.posts, "post")}`} />)}
      </div>
      {d.partialSince && <p className="ad-note">View history starts {ago(d.partialSince)}, so older posts count from then.</p>}
      <Box title="Best posts in this time" hint={`Updated ${ago(d.updatedAt)}`}>
        <ol className="an-posts">{d.top.map((r, i) => <li key={i}><a href={r.url} target="_blank" rel="noreferrer">
          <span className="im">{r.thumb && <img src={r.thumb} alt="" loading="lazy" referrerPolicy="no-referrer" />}</span>
          <span className="tx"><b>{r.title}</b><small>{name[r.platform]} · {ago(r.at)} · {k(r.views)} total · {k(r.likes)} likes · {k(r.comments)} comments</small><i><i style={{ width: `${(r.gained / max) * 100}%` }} /></i></span>
          <strong>+{k(r.gained)}</strong></a></li>)}</ol>
      </Box>
    </div>
  );
}
