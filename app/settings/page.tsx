import Link from "next/link";
import Nav from "@/components/Nav";
import SettingsForm from "@/components/SettingsForm";
import { getConfig } from "@/lib/data";
import { storeKind } from "@/lib/store";
import YtCard from "@/components/YtCard";
import { getYt, ytReady, ytTitle } from "@/lib/youtube";
import { ytCommentEvents } from "@/lib/ytcomments";
import { getQueue } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ yt?: string }> }) {
  const cfg = await getConfig();
  const yt = await getYt();
  const ytItems = (await getQueue()).filter((i) => i.yt_id || i.yt_error).map((i) => ({ id: i.id, title: ytTitle(i), yt_id: i.yt_id, publish_at: i.yt_publish_at, error: i.yt_error }));
  const ytNote = (await searchParams).yt;
  const env = {
    "Database": storeKind === "redis",
    "Vercel Blob": !!process.env.BLOB_READ_WRITE_TOKEN,
    "CRON_SECRET": (process.env.CRON_SECRET || "").length >= 8,
    "QUEUE_KEY": (process.env.QUEUE_KEY || "").length >= 16,
  };
  return (
    <>
      <Nav />
      <div className="wrap">
        <div className="ph"><h1>Settings</h1></div>
        <div className="sub">Account, posting schedule and setup checks.</div>
        <SettingsForm username={cfg.username} timezone={cfg.timezone} windows={cfg.windows.map((w) => w.join("-")).join(",")} posts={cfg.posts_per_day} paused={cfg.paused} />
        <YtCard ready={await ytReady()} connected={!!yt.refresh_token} channel={yt.channel_title} enabled={yt.enabled} slots={yt.slots.join(",")} startAfter={yt.start_after || ""} note={ytNote ? `YouTube: ${ytNote}` : ""} items={ytItems} commentsOk={!!yt.scope?.includes("youtube.force-ssl")} commentsOn={yt.comments !== false} commentLog={await ytCommentEvents(8)} />
        <div className="card" style={{ marginTop: 16 }}>
          <h2>Setup checks <small><Link href="/database">Database →</Link></small></h2>
          <div className="row">{Object.entries(env).map(([k, v]) => <span key={k} className={`pill ${v ? "" : "err"}`}><span className={`dot ${v ? "on" : ""}`} />{k}</span>)}</div>
          <div className="msg" style={{ lineHeight: 1.7 }}>
            5-minute timer: at cron-job.org create a job every 5 minutes for <span className="kbd">https://YOUR-APP.vercel.app/api/cron?key=CRON_SECRET</span>.
            Vercel's own cron (free plan) only runs once a day as a backup.
          </div>
        </div>
      </div>
    </>
  );
}
