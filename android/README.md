# git.mate phone app (Android, Kotlin + Jetpack Compose)

Light native app for the dashboard. Bottom tabs: Today, Schedule (what is posted at what time), Research (what Claude
learned, with a question to answer), Messages (sent today, active chats, interested, paid) and Stats.
The side menu has the design switch, light/dark and the other pages: Queue, Ideas, Website, Orders, all Instagram chats,
YouTube, posting times, auto-reply, logs. Login = the dashboard password. Uses the same API as the web dashboard.

**Designs**: Cover, Timetable, Chat, Widgets (`Design.kt`, one `Ui*.kt` file each). All four draw the same data from
`Feed.kt`, so a new field goes there first and then into each design. Colours and fonts come from `C` and `UiState`.

**Research notifications** (`Research.kt`): there is no push. The phone asks `GET /api/research` about every 15 minutes
(WorkManager; Android can delay it) and when the app opens. Answers typed in the notification go to `POST /api/research`
`{action:"reply"}` with the app login. Claude's runs read `GET /api/research?pending=1` and close it with `{action:"ack"}`.

**Website page** = the admin of gitmate.site (`/sahil-admin`): add / edit / hide listings, site orders, waitlist, collections,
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
(and side menu > Check for update), downloads the APK and opens Android's installer.
The first time Android asks to allow "install unknown apps" for git.mate.
