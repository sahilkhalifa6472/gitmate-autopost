#!/usr/bin/env node
// OTA release of the git.mate phone app.
//   1. bump appVersionCode (+1) and appVersionName in android/app/build.gradle.kts
//   2. cd android && ./gradlew assembleRelease   (needs android/keystore.properties, see README.md)
//   3. GITMATE_QUEUE_KEY=... NODE_USE_ENV_PROXY=1 node android/release.mjs "What changed"
// Uploads the APK to Vercel Blob and tells the dashboard (POST /api/app); every installed app
// shows "Update ready" the next time it opens.
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import { upload } from "@vercel/blob/client";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = process.env.GITMATE_URL || "https://gitmate-autopost.vercel.app";
const key = process.env.GITMATE_QUEUE_KEY;
if (!key) { console.error("GITMATE_QUEUE_KEY is not set"); process.exit(1); }
const notes = process.argv[2] || "";
const apk = process.argv[3] || path.join(here, "app/build/outputs/apk/release/app-release.apk");
const gradle = fs.readFileSync(path.join(here, "app/build.gradle.kts"), "utf8");
const code = Number(gradle.match(/appVersionCode = (\d+)/)?.[1]);
const name = gradle.match(/appVersionName = "([^"]+)"/)?.[1];
if (!code || !name || !fs.existsSync(apk)) { console.error("version or APK missing", { code, name, apk }); process.exit(1); }

const cur = await fetch(`${root}/api/app`, { headers: { "x-upload-token": key } }).then((r) => r.json());
if (cur.release && cur.release.version_code >= code) { console.error(`version_code ${code} is not newer than the live ${cur.release.version_code}: bump it first`); process.exit(1); }

const buf = fs.readFileSync(apk);
const sha256 = crypto.createHash("sha256").update(buf).digest("hex");
const blob = await upload(`app/gitmate-${name}-${code}.apk`, new Blob([buf], { type: "application/vnd.android.package-archive" }), {
  access: "public", handleUploadUrl: `${root}/api/blob-upload`, clientPayload: key,
});
const r = await fetch(`${root}/api/app`, {
  method: "POST", headers: { "content-type": "application/json", "x-upload-token": key },
  body: JSON.stringify({ version_code: code, version_name: name, apk_url: blob.url, notes, size: buf.length, sha256 }),
});
console.log(r.status, await r.text());
