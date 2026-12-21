#!/usr/bin/env node
// Adds a finished reel to the dashboard queue: uploads the mp4 to Vercel Blob, then POSTs the metadata.
// Usage: GITMATE_QUEUE_KEY=... node push-reel.mjs https://YOUR-APP.vercel.app path/to/reel.mp4 path/to/N.json
// N.json: { title, slug, instagram: { caption, hashtags?, cover_offset_ms }, video: { duration_sec } }
// Needs @vercel/blob installed next to it (npm i @vercel/blob@2).
import fs from "fs";
import path from "path";
import { upload } from "@vercel/blob/client";

const [base, mp4, jsonFile] = process.argv.slice(2);
const token = process.env.GITMATE_QUEUE_KEY;
if (!base || !mp4 || !jsonFile || !token) {
  console.error("Usage: GITMATE_QUEUE_KEY=... node push-reel.mjs <dashboard url> <mp4> <json>");
  process.exit(1);
}
const root = base.replace(/\/$/, "");
const meta = JSON.parse(fs.readFileSync(jsonFile, "utf8"));
const ig = meta.instagram || {};

// The comment auto-reply needs the repo link. Take it from N.json, else from the reel folder's meta.json
// ("repo"), next to video.source or dev-reels/<slug>/. No link = refuse, or the reel's comments get no replies.
const isUrl = (x) => typeof x === "string" && /^https?:\/\//.test(x);
function findLink() {
  if (isUrl(meta.link)) return meta.link;
  if (isUrl(meta.repo)) return meta.repo;
  if (Array.isArray(meta.links) && isUrl(meta.links[0]?.url)) return meta.links[0].url; // list reel: first repo
  const dirs = [meta.video?.source && path.dirname(meta.video.source), meta.slug && path.join(path.dirname(jsonFile), "../../dev-reels", meta.slug),
    meta.slug && `/mnt/project-files/dev-reels/${meta.slug}`].filter(Boolean);
  for (const d of dirs) {
    try { const m = JSON.parse(fs.readFileSync(path.join(d, "meta.json"), "utf8")); const l = [m.link, m.repo].find(isUrl); if (l) return l; } catch {}
  }
  return undefined;
}
const link = findLink();
if (!link && !process.env.ALLOW_NO_LINK) {
  console.error(`no repo link for ${meta.slug}: add "link" to ${jsonFile} (or set ALLOW_NO_LINK=1)`);
  process.exit(2);
}

// skip if this slug is already queued
const list = await fetch(`${root}/api/queue`, { headers: { "x-upload-token": token } });
if (!list.ok) throw new Error(`queue list failed: ${list.status} ${await list.text()}`);
const { items } = await list.json();
if (meta.slug && items.some((i) => i.slug === meta.slug && i.status !== "skipped")) {
  console.log(`already in queue: ${meta.slug}`);
  process.exit(0);
}

const buf = fs.readFileSync(mp4);
const blob = await upload(`reels/${meta.slug || path.basename(mp4, ".mp4")}.mp4`, new Blob([buf], { type: "video/mp4" }), {
  access: "public",
  handleUploadUrl: `${root}/api/blob-upload`,
  clientPayload: token,
  contentType: "video/mp4",
  multipart: buf.length > 20e6,
});
console.log(`uploaded ${(buf.length / 1e6).toFixed(1)} MB -> ${blob.url}`);

const res = await fetch(`${root}/api/queue`, {
  method: "POST",
  headers: { "content-type": "application/json", "x-upload-token": token },
  body: JSON.stringify({
    title: meta.title, slug: meta.slug, caption: ig.caption, hashtags: ig.hashtags || [],
    cover_offset_ms: ig.cover_offset_ms, duration_sec: meta.video?.duration_sec, video_url: blob.url,
    link,
    links: Array.isArray(meta.links) ? meta.links : undefined, // list reel: one DM card per repo
    post_on: meta.post_on || undefined,
    trend: meta.trend === true || undefined,
  }),
});
const out = await res.json();
if (!res.ok) throw new Error(`queue add failed: ${JSON.stringify(out)}`);
console.log(`queued as #${out.id}`);
