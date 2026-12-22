# gitmate.site

Public showcase site for @git.mate. Lives in `site/` of this repo, deployed as its **own** Vercel project, so the content dashboard (repo root) is untouched.

## Vercel project
- New project from this same repo, **Root Directory = `site`**, framework Next.js.
- `vercel.json` here skips builds when nothing in `site/` changed. In the *dashboard* project set Settings → Git → Ignored Build Step to `git diff --quiet HEAD^ HEAD -- . ':(exclude)site'` so site-only commits don't redeploy the dashboard.
- Domain: add `gitmate.site` (+ `www`) to this project only.

## Env vars
| name | what |
|---|---|
| `SUPABASE_URL`, `SUPABASE_SECRET_KEY` | same Supabase project as the dashboard (see SETUP.md, "Database"). Used once the data copy is done |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | old: same Upstash store as the dashboard (connect it in Storage). Site keys use the `gmsite:` prefix, dashboard uses `gm:` |
| `SITE_ADMIN_PASSWORD` | password for `/sahil-admin` |
| `CRON_SECRET` | any long random string (daily GitHub refresh) |
| `GITHUB_TOKEN` | optional, fine-grained token with public read only (5000 req/h instead of 60) |
| `SITE_URL` | optional, defaults to https://gitmate.site |
| `BLOB_READ_WRITE_TOKEN` | optional but recommended: connect a public Blob store to this project (Storage > Connect). Drawn covers and link previews are then saved once and reused, instead of being drawn again after every deploy (that drawing was most of the site's CPU) |

Without database env vars it falls back to `.data/site.json` (local dev only).

## First run
1. Open `/sahil-admin`, log in.
2. Listings → **Import starter repos** (14 reel repos + 8 collections).
3. Settings → paste the payment link, keep mode `teaser` until launch day, then switch to `live`.

## Dev
```
npm install
npm run dev   # http://localhost:3100
```
