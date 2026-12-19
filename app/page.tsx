import Link from "next/link";
import Nav from "@/components/Nav";
import Act from "@/components/Act";
import AutoRefresh from "@/components/AutoRefresh";
import Thumb from "@/components/Thumb";
import { getConfig, getQueue, getPlans } from "@/lib/data";
import { getLogs, storeKind, get } from "@/lib/store";
import { windowScores, InsightsState } from "@/lib/engine";
import { tzParts, tzToUtc, t12, d12 } from "@/lib/time";

export const dynamic = "force-dynamic";
const IST = "Asia/Kolkata";
const n = (v?: number) => (v == null ? "–" : v >= 10000 ? `${(v / 1000).toFixed(1)}k` : String(v));

export default async function Dashboard() {
  const [cfg, q, plans, logs, ins] = await Promise.all([getConfig(), getQueue(), getPlans(), getLogs(6), get<InsightsState | null>("insights_state", null)]);
  const { day, min } = tzParts(cfg.timezone);
  const today = plans[day] || [];
  const next = today.find((t) => !t.id && !t.skipped && t.min + 120 >= min);
  const nextMs = next ? tzToUtc(cfg.timezone, day, next.min) : null;
  const queued = q.filter((i) => i.status === "queued");
  const nextReel = queued.find((i) => i.force && i.kind !== "carousel") || queued.find((i) => i.kind !== "carousel");
  const posting = q.find((i) => i.status === "posting");
  const posted = q.filter((i) => i.status === "posted").sort((a, b) => Date.parse(b.posted_at!) - Date.parse(a.posted_at!));
  const failed = q.filter((i) => i.status === "failed");
  const totalViews = posted.reduce((s, i) => s + (i.latest?.views || 0), 0);
  const measured = posted.filter((i) => i.snapshot);
  const avg12 = measured.length ? Math.round(measured.reduce((s, i) => s + (i.snapshot!.views || 0), 0) / measured.length) : null;
  const scores = windowScores(cfg, q);
  const maxAvg = Math.max(1, ...scores.map((s) => s.avg || 0));
  const daysLeft = cfg.posts_per_day ? Math.floor(queued.length / cfg.posts_per_day) : 0;

  return (
    <>
      <Nav />
      <AutoRefresh seconds={30} run={!!posting || !!nextReel?.force} />
      <div className="wrap">
        <div className="ph"><h1>Dashboard</h1></div>
        <div className="chips">
          {cfg.username ? <span className="pill"><span className="dot on" />@{cfg.username} connected</span> : <span className="pill err">Instagram not connected · <Link href="/settings">Settings</Link></span>}
          {cfg.paused && <span className="pill err">Paused</span>}
          <span className="pill">{cfg.posts_per_day}/day · {cfg.timezone}</span>
          <span className="pill">Now {t12(cfg.timezone, Date.now())} NY · {t12(IST, Date.now())} IST</span>
        </div>
        {ins?.status === "no_permission" && <div className="warnbox">Views/reach can't be read: the Instagram token has no insights permission. Likes and comments still update. Fix: in the Meta app, add the <b>instagram_business_manage_insights</b> (or instagram_manage_insights) permission, generate a new token and paste it in <Link href="/settings">Settings</Link>. Insights load within 5 minutes after that.</div>}
        {storeKind === "file" && <div className="warnbox">No Upstash Redis connected. Data is only kept locally. Add Upstash Redis in Vercel → Storage.</div>}

        <div className="grid g2" style={{ marginTop: 14 }}>
          <div className="card">
            <div className="hero">
              {(posting || nextReel) && <Thumb item={(posting || nextReel)!} />}
              <div className="info">
                <div className="k">{posting ? "Posting now" : "Next post"}</div>
                {posting ? (
                  <><div className="big">Posting…</div><div className="ttl">#{posting.id} {posting.title}</div><div className="msg">Instagram is processing the video. It goes live in a few minutes.</div></>
                ) : nextReel?.force ? (
                  <><div className="big">Next run</div><div className="ttl">#{nextReel.id} {nextReel.title}</div><div className="msg">"Post now" requested. It starts within 5 minutes.</div></>
                ) : next && nextMs ? (
                  <><div className="big mono">{t12(cfg.timezone, nextMs)} <small style={{ fontSize: "0.45em" }}>NY</small></div><div className="big mono" style={{ fontSize: "1.4em" }}>{t12(IST, nextMs)} <small style={{ fontSize: "0.6em" }}>IST</small></div><div className="ttl">{nextReel ? `#${nextReel.id} ${nextReel.title}` : "Queue is empty"}</div><div className="msg">{d12(cfg.timezone, nextMs)} New York · {d12(IST, nextMs)} India</div></>
                ) : (
                  <><div className="ttl" style={{ marginTop: 6 }}>{nextReel ? `#${nextReel.id} ${nextReel.title}` : "Queue is empty"}</div><div className="msg">No more posts planned today. Tomorrow's random time is picked after midnight New York time.</div></>
                )}
                {nextReel && !posting && <div className="act"><Act url="/api/queue" method="PATCH" body={{ id: nextReel.id, action: "post_now" }} label="Post it now" cls="btn pri" confirm={`Post #${nextReel.id} now?`} /></div>}
              </div>
            </div>
          </div>
          <div className="card">
            <h2>Today's plan <small>{day}</small></h2>
            <div className="plan">
              {today.length ? today.map((t, i) => (
                <div className="slot" key={i}>
                  <span className="mono">{t12(cfg.timezone, tzToUtc(cfg.timezone, day, t.min))} NY <span style={{ color: "var(--mut)" }}>· {d12(IST, tzToUtc(cfg.timezone, day, t.min))} IST</span></span>
                  <span className="pill">{t.id ? `#${t.id}` : t.skipped ? (t.note || "skipped") : t.min <= min ? "due" : "planned"}</span>
                </div>
              )) : <div className="empty">Plan is made on the next run.</div>}
            </div>
          </div>
        </div>

        <div className="grid g4" style={{ marginTop: 12 }}>
          <div className="card stat"><span>In queue</span><b>{queued.length}</b><span>{daysLeft} day{daysLeft === 1 ? "" : "s"} of posts</span></div>
          <div className="card stat"><span>Posted</span><b>{posted.length}</b><span>{failed.length ? `${failed.length} failed` : "no failures"}</span></div>
          <div className="card stat"><span>Total views</span><b>{n(totalViews)}</b><span>latest numbers</span></div>
          <div className="card stat"><span>Avg views at 12h</span><b>{n(avg12 ?? undefined)}</b><span>{measured.length} reels measured</span></div>
        </div>

        <div className="sec">
          <div className="lbl">Recent posts</div>
          {posted.length ? (
            <div className="cards c3">
              {posted.slice(0, 10).map((i) => (
                <div className="card reel" key={i.id}>
                  <Thumb item={i} href={i.permalink} />
                  <div className="body">
                    <div className="hd"><span className="id">#{i.id}</span><span className="pill">posted</span></div>
                    <div className="ttl">{i.permalink ? <a href={i.permalink} target="_blank" style={{ textDecoration: "none" }}>{i.title}</a> : i.title}</div>
                    <div className="meta">{d12(cfg.timezone, Date.parse(i.posted_at!))} NY · {t12(IST, Date.parse(i.posted_at!))} IST</div>
                    <div className="metrics">
                      {([["views", i.latest?.views], ["reach", i.latest?.reach], ["likes", i.latest?.likes], ["shares", i.latest?.shares], ["saves", i.latest?.saved]] as [string, number | undefined][]).map(([k, v]) => <div key={k}><b>{n(v)}</b><span>{k}</span></div>)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : <div className="card empty">Nothing posted yet. Numbers show up 12 hours after each post.</div>}
        </div>

        <div className="grid g2" style={{ marginTop: 26 }}>
          <div className="card">
            <h2>Best time windows <small>avg views at 12h, NY</small></h2>
            <div className="bars">
              {cfg.windows.map((w, i) => (
                <div className="bar" key={i}>
                  <span className="mono">{w[0]}–{w[1]}</span>
                  <div className="tr"><div className="fl" style={{ width: `${scores[i]?.avg ? Math.max(4, (scores[i].avg! / maxAvg) * 100) : 0}%` }} /></div>
                  <span className="lb">{scores[i]?.n ? `${n(scores[i].avg!)} · ${scores[i].n} reel${scores[i].n > 1 ? "s" : ""}` : "no data"}</span>
                </div>
              ))}
            </div>
            <div className="msg">Windows with more views get picked more often. 25% of picks stay random to keep testing.</div>
          </div>
          <div className="card">
            <h2>Latest activity <small><Link href="/logs">all logs →</Link></small></h2>
            {logs.length ? logs.map((l: any, k: number) => (
              <div className="log" key={k}><span className={`lv ${l.level}`}>{l.level}</span><span className="m">{l.msg}</span><time>{d12(IST, Date.parse(l.at))} IST</time></div>
            )) : <div className="empty">No activity yet.</div>}
          </div>
        </div>
      </div>
    </>
  );
}
