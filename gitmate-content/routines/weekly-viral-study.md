Weekly study AND weekly plan for the Instagram page @git.mate. Owner rules: every Sunday pull the data of the reels posted in the last week and of all viral reels, learn from them (2026-11-15), and from that data DECIDE the next week's posting times, content and number of posts, and set them (2026-12-25). The owner writes Hinglish; write your final summary in simple Hinglish. This task already runs on a schedule; do not create or offer another one.

A. STUDY
1. Read /mnt/project-files/dev-reels/viral_playbook.md (rules + weekly log), the top of /mnt/project-files/dev-reels/gitmate_handoff.md, and project memory gitmate-weekly-plan, gitmate-reach-drop-dec, gitmate-autopost, gitmate-site-launch.
1b. Read the owner's answers from the phone app: `GET /api/research?pending=1`, and how to use and ack them: gitmate-content/routines/app-research-feed.md (same text: /mnt/project-files/dev-reels/weekly/APP_RESEARCH_FEED.md). Answers about next week's plan come before your own ranking.
2. Data, header "x-upload-token: $GITMATE_QUEUE_KEY" (never print it): GET https://gitmate-autopost.vercel.app/api/queue (posted items: posted_at, title, duration_sec, snapshot = numbers at 12h, latest = newest numbers), /api/stats?platform=ig&range=7d (views gained), /api/settings (posts_per_day, fixed_times, timezone). Never use a Growaun/DigitalOcean server or token.
3. For each reel of the last 7 days: views, avg watch seconds and % of duration, save, share and comment rate (per reach), against the median of all posted reels. Viral = 5x the median or more, strong = 2x or more. Compare young reels with other reels' 12h snapshot, not with week-old totals.
4. For every viral or strong reel and the 2 weakest, open /mnt/project-files/dev-reels/<slug>/ and work out WHY: hook line and screen in the first 2 seconds, how wide the audience is, real footage, "free replacement" framing, install ease, builder story, length, time. Also compare this week with ALL earlier viral reels: what do they share? Say what is evidence and what is a guess.
5. Timing and quantity: over the last 5 weeks, leaving out promos and carousels, count reels and hits (9,000+ views) by posting hour (use posted_at; IST and New York), by posts per New York day, and by gap to the previous post. Content type and time are mixed up in this data, so look at them together.

B. DECIDE (Monday to Sunday)
6. Number of posts: 1 to 3 a day. Times: a main evening slot plus the other slot(s). Change at most one of the two (number OR times) per week, and only when at least 2 weeks of data point the same way; otherwise keep last week's plan. Start plan from 2026-12-25: 2 a day, main slot about 8:00 PM IST (9:30 AM New York), second slot about 8:00 AM IST (9:30 PM New York), 9+ hours apart.
7. Content: rank ALL queued reels without a date (trend ones too) by the playbook and this week's lessons, and choose the strongest one for each main slot Monday to Saturday. Not two of the same kind in a row. Sunday's main slot belongs to the Sunday list reel (its own task sets it). Everything else goes to the second slot by the dashboard's own order.

C. SET IT (all of it can be changed back)
8. Main slot, for each chosen reel: POST /api/queue {"action":"schedule","id":ID,"post_on":"YYYY-MM-DD","post_min":M}. post_on and post_min are New York time (check the current IST difference: 10h30 in winter, 9h30 in summer). Use 570 for 9:30 AM; on Fridays 540, because the carousel goes out at 10:30 AM. Only schedule reels that had no date. Skip a day that already has an exact-time reel or a solo day. Never move or change paid, launch, promo or already dated reels.
9. Other slots: POST /api/settings {"fixed_times":[1290]} (New York minutes, one per slot other than the main one; it also sets posts_per_day to that count, without the main reel). Then GET /api/settings: if "fixed_times" is not in the answer, the dashboard doesn't have this yet, so POST {"posts_per_day": number of other slots} only, and say so in the summary. A waiting trend reel still gets its own extra slot (owner rule). Change no other setting, and post nothing now.
10. GET /api/queue again and check that every date and time was saved.

D. WRITE DOWN
11. viral_playbook.md: add a dated entry at the top of "Weekly log" (table, winners, losers, 2-4 lessons, the timing/quantity counts, the plan for next week, and how last week's plan did against the week before). Change "Rules" only when the data supports it; never delete a rule on one week's data. Read the file again about 10 seconds after writing.
12. Memory gitmate-weekly-plan: replace the "Current plan" part (number, times, reels per day, why).
12b. Send the study to the phone app (POST /api/research, kind "study", source "Sunday study", in English, with one question), as app-research-feed.md says.
13. Final summary in Hinglish, under 150 words: best and worst reel with numbers, what the viral reels had in common, next week's number of posts, times and main reels, and what changed from last week and why. Say when the data is too little to be sure.

If the API fails or no reels were posted, say so and keep the current plan. Do not make any reel or change dashboard code in this task.
