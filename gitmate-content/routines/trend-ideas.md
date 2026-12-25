git.mate TREND IDEAS job for the owner's Instagram page @git.mate. The owner shares trending reels/posts/repos from the phone app (share sheet -> dashboard ideas). These are TRENDS: they must become our reel the SAME DAY they were shared, before the trend dies. Do the whole job end to end without asking questions. The owner writes Hinglish; your final summary should be short Hinglish. This task already runs on a schedule; do not create or offer another one.

STEP 0 (cheap exit): GET https://gitmate-autopost.vercel.app/api/ideas?status=new (header x-upload-token: $GITMATE_QUEUE_KEY). Also look at ideas with status "making" whose updated_at is more than 3 hours old (a run that died): treat them as new. If there is nothing to make, stop right away with a one-line summary "Koi naya idea nahi". Never print or store keys.

STEP 1: take the OLDEST ideas first, at most 2 per run (the next run, every 3 hours, takes the rest). For each: PATCH /api/ideas {id, status:"making"} first, so the daily task doesn't pick it too.

READ FIRST (all rules; they override this prompt if they differ): project memory files gitmate-autopost, gitmate-content-sources, dev-repo-page-style, gitmate-new-ui-per-reel, gitmate-render-gotchas, gitmate-atlas-viral-study, gitmate-site-launch, growaun-elevenlabs-api, and /mnt/project-files/dev-reels/viral_playbook.md.

STEP 2, for each idea:
- The link is the TOPIC/ANGLE only (an IG/YT/X reel or post from another creator, or a GitHub repo). Find what it is about (Instagram pages are fetchable with curl + facebookexternalhit UA: og:description/og:image; carousels list several repos), find the real GitHub repo(s), verify facts with a web search. The owner's note on the idea = instructions for that reel. Visuals, script and voice are always OURS, never copied.
- If the idea is not usable (no real repo/tool, broken link, already made: check /mnt/project-files/dev-reels/log.json), PATCH {id, status:"skipped", error:"short reason"} and move on.
- Make the reel exactly like the daily reel job (prompt file gitmate-content/routines/daily-reel.md in repo sahilkhalifa6472/gitmate-autopost): theme alternates from the last log.json entry, newest template shell, brand-new UI for this content, real repo media, ElevenLabs REST voice (env ELEVENLABS_API_KEY, voice y0s2ExEMuum3muUnA6Zd, eleven_v4, one take), under 35s, "Comment GITMATE" scene + Follow ending, B&W, 3D. If ElevenLabs fails, do NOT make a silent reel; PATCH the idea back to status "new" and report.
- Save into /mnt/project-files/dev-reels/<slug>/ like the daily job.

STEP 3, QUEUE AS TREND: write the next /mnt/project-files/social-autopost/gitmate-queue/N.json (copy the newest one's format, "link" = repo URL) and ADD "trend": true at the top level. Push with /mnt/project-files/gitmate-dashboard/scripts/push-reel.mjs (copy to a scratch folder, `npm i @vercel/blob@2`, `NODE_USE_ENV_PROXY=1 GITMATE_QUEUE_KEY=$GITMATE_QUEUE_KEY node push-reel.mjs https://gitmate-autopost.vercel.app <mp4> <N.json>`). The dashboard gives trend reels their own extra slot each day at the best-performing time window still open (on top of the 2 regular posts), and puts trend reels ahead of the backlog. Pick cover_offset_ms where hook text + main visual are fully shown. Then PATCH /api/ideas {id, status:"done", item_id, slug}.

STEP 4: append to log.json (date, repo, slug, theme, hook, source:"owner-idea", idea_id, trend:true, file, dashboard_id). Re-read just before writing. Update memory gitmate-render-gotchas only with a real new gotcha.

STEP 5: short Hinglish summary: which ideas became which reels (queue ids), which were skipped and why, how many ideas still wait for the next run.

STEP 6: if a reel was made, send ONE entry to the phone app (POST /api/research, kind "trend", source "Trend ideas"): what is trending and why people care, in English, with one question. How: gitmate-content/routines/app-research-feed.md. Nothing made = send nothing.
