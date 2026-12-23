# git.mate phone app (Android, Kotlin + Jetpack Compose)

Light (~1.2 MB) native app for the dashboard: Stats (Instagram + YouTube views, last 24h / 48h / 7 days,
top performing reels), Queue (post now, skip, retry, reorder, edit, delete, add a new reel from the phone),
Inbox (DMs + reply), YouTube (auto-upload, slots, comment bot), Posting settings, Auto-reply, Orders, Logs.
Login = the dashboard password. Uses the same API as the web dashboard.

**Site tab** = the admin of gitmate.site (`/sahil-admin`): add / edit / hide listings, site orders, waitlist, collections,
page design, settings, and Analytics (visits counted by the site itself, `site/lib/an.ts`). Own login (the website admin password, once; `Site.kt`), same `/api/admin/*` routes as the web admin.
The design builder opens inside the app as a web page. `SiteApiTest.kt` checks these calls against a local copy of the site.

## Build

Needs JDK 17+ and the Android SDK (platform 35, build-tools 35). `local.properties`: `sdk.dir=/path/to/sdk`.

    cd android
    ./gradlew assembleRelease      # app/build/outputs/apk/release/app-release.apk

Release builds are signed with the git.mate keystore. It is NOT in git: copy
`keystore.properties` from the project files (`gitmate-android/signing/`) into `android/`.
Every update must use this same keystore, otherwise Android refuses to update the installed app.

## OTA update (push a new version to the phone)

1. In `app/build.gradle.kts` raise `appVersionCode` by 1 and set `appVersionName`.
2. `./gradlew assembleRelease`
3. From the repo root: `GITMATE_QUEUE_KEY=... NODE_USE_ENV_PROXY=1 node android/release.mjs "What changed"`

The APK goes to Vercel Blob, `/api/app` stores the version. The app checks on every start
(and More > Check for update), downloads the APK and opens Android's installer.
The first time Android asks to allow "install unknown apps" for git.mate.
