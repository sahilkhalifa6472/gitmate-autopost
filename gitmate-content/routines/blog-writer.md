git.mate daily BLOG job for www.gitmate.site/blog. Do the whole job end to end without asking questions. The owner writes Hinglish; your final summary should be short Hinglish. This task already runs on a schedule; do not create or offer another one.

HOW THE BLOG WORKS (site/lib/blog.ts in repo sahilkhalifa6472/gitmate-autopost):
- Every live listing on the site automatically has a data-built guide at /blog/what-is-<listing-slug>, every finished week (Mon-Sun IST) has /blog/top-github-repos-week-of-<monday YYYY-MM-DD>, and there are automatic "best free open-source apps for Windows/Mac/..." roundups. Nothing breaks if this task skips a day.
- This task REPLACES automatic posts with hand-written, better ones (same slug) through the API:
  API = https://www.gitmate.site/api/blog, header `x-blog-key: $GITMATE_QUEUE_KEY` (never print or store the key).
  GET -> { stored, missing: [{slug, repo, name, listing, addedAt}], weeks: [{slug, title, written, repos}] }
  POST JSON { slug, title, description, body, kind, repos: [listing slugs], tags, faq: [{q,a}], cover? } -> saved + site revalidated.
  DELETE ?slug= -> back to the automatic version.

EACH RUN:
1. GET the API. If it answers 401: stop and tell the owner GITMATE_QUEUE_KEY is missing/wrong.
2. MONDAY (IST) or any week in `weeks` with written=false from the last 14 days: write that weekly post first (same slug, kind "weekly", repos = the listed repos in order, you may re-rank). Title like "Top 7 GitHub repos of the week (Dec 14 – Dec 20, 2026)". Intro with a theme of the week, then one H2 per repo (`## 1. Name`), a 2-3 sentence plain-English take, `::repo <listing-slug>` on its own line, 2-3 bullets, a link to its guide (/blog/what-is-<slug>). End with "How we pick" + `::cta`.
3. Then write repo guides for the NEWEST 3 items in `missing` (newest addedAt first). For each:
   - Research: GitHub README + repo page (stars, license, releases, install), the reel facts in /mnt/project-files/dev-reels/<slug>/caption.txt or script.txt if there is a folder, and one web search to check claims. Never invent numbers or features.
   - slug = the `slug` from missing (what-is-...), kind "repo", repos = [listing slug] (listing path is /r/<listing-slug>).
   - title <= 62 chars, main keyword first: "<Name>: <what it does in plain words>" (add platform if short).
   - description 140-158 chars: what it is + who it helps + "free and open source".
   - body 900-1300 words, markdown: hook paragraph about the pain (no heading), `::repo <listing-slug>` line, then H2s: What is <Name>? / What <Name> can do (bullets) / <Name> vs <the paid or popular alternative> (honest) / How to install <Name> (H3 per platform, numbered steps from the README) / Is <Name> safe and free? / Who should use it, then `::cta` near the end. Short paragraphs, US English, friendly "mate" tone but no slang overload, no emoji, no em-dashes.
   - faq: 4-5 real questions people google ("Is X free?", "Does X work on Mac?", "X vs Y?").
   - Allowed markdown: ## / ###, paragraphs, - lists, 1. lists, > quote, ``` code, **bold**, *italic*, `code`, [text](https or /path), ![alt](https image from the README), `::repo <slug>`, `::cta`.
4. POST each post, then open https://www.gitmate.site/blog/<slug> to check it renders (200, title right).
5. Short Hinglish summary: which posts went live (links). Save nothing to memory unless a rule changed.
