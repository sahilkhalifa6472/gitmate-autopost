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
3. Then write repo guides for the NEWEST 3 items in `missing` (newest addedAt first). After that, if time allows, REWRITE one older stored post that is under 1800 words (GET its current body first) to the new standard below. For each:
   - Research properly, this is most of the work: the full GitHub README, the releases page (latest version + date), open/closed issues (what real users complain about or ask for), the license, the docs/wiki if any, the reel facts in /mnt/project-files/dev-reels/<slug>/caption.txt or script.txt if there is a folder, and 2-3 web searches (the paid/popular alternative and its price, any review or Reddit/HN thread). Never invent numbers, features, prices or experiences. Do not write "we tested it" or "I used it for a week" unless that really happened; say "according to the README", "users on GitHub report", etc.
   - slug = the `slug` from missing (what-is-...), kind "repo", repos = [listing slug] (listing path is /r/<listing-slug>).
   - title <= 62 chars, main keyword first: "<Name>: <what it does in plain words>" (add platform if short).
   - description 140-158 chars: what it is + who it helps + "free and open source".
   - LENGTH: body 1800-2600 words. Long because it is useful, never padded: every section must teach something the reader did not know.
   - STRUCTURE (markdown): hook of 2-3 short paragraphs about a real, specific situation the reader is in (no heading), `::repo <listing-slug>` line, then H2s:
     What is <Name>? (what it is, who made it, when it started, how big it is now, in plain words) /
     The problem it solves (why the normal way is annoying, with a concrete example) /
     Key features, explained (H3 per main feature: what it does, how it works in practice, when you would use it; not a bare bullet list) /
     <Name> vs <paid or popular alternative> (honest table: price, platforms, privacy, ease, and where the alternative is better) /
     How to install <Name> (H3 per platform, numbered steps from the README, exact commands in ``` blocks, first-run tips, common install errors and fixes) /
     How to use it: a quick walkthrough (a real task from start to finish) /
     Limitations and things to know (honest: missing features, bugs from issues, learning curve) /
     Is <Name> safe and free? (license explained in plain words, where the code lives, permissions it needs) /
     Who should use it (and who should not) /
     Final thoughts (2 short paragraphs, opinionated), then `::cta`.
     Add 1-3 README screenshots with ![alt](https image) where they help.
   - HUMAN TONE (owner rule 2026-12-21, very important): write like a real developer friend explaining it over chai, not like AI.
     * Mix sentence lengths. Short punchy lines next to longer ones. Use "you" a lot, contractions (it's, you'll, don't).
     * Have an opinion: say what is genuinely good and what is annoying. Small honest asides are good ("the setup screen is a bit confusing the first time").
     * Concrete details beat adjectives: numbers, file names, menu names, real commands, real examples.
     * BANNED words/phrases: delve, dive into, deep dive, in today's fast-paced world, in the ever-evolving, landscape, realm, seamless/seamlessly, robust, leverage, unlock, elevate, game-changer, revolutionize, harness, cutting-edge, a testament to, navigate the, look no further, whether you're a ... or a ..., it's worth noting, in conclusion, at the end of the day, empower, effortless, supercharge.
     * No em-dashes, no emoji, no "Let's" openers on every section, no section that starts by repeating its heading, no list of 3 adjectives, no generic closing like "Happy coding!".
     * Do not start two paragraphs in a row the same way. Paragraphs 1-4 sentences.
     * Before POSTing, read the post once as a picky human editor: cut filler, fix anything that sounds like a template, check every fact against the source.
   - faq: 5-7 real questions people google ("Is X free?", "Does X work on Mac?", "X vs Y?", "Is X safe?", "How do I update X?"), answers 2-4 sentences each.
   - Allowed markdown: ## / ###, paragraphs, - lists, 1. lists, > quote, ``` code, tables (| a | b |), **bold**, *italic*, `code`, [text](https or /path), ![alt](https image from the README), `::repo <slug>`, `::cta`.
   - WEEKLY posts follow the same tone rules: 300-400 words per repo, 2000+ words in total.
4. POST each post, then open https://www.gitmate.site/blog/<slug> to check it renders (200, title right).
5. Short Hinglish summary: which posts went live (links). Save nothing to memory unless a rule changed.
