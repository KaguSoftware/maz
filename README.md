# MAZ website

Next.js 16 site for Mohammed Azzam Ahdab, in English and Arabic. All content (text, projects,
photos, contact details, colours, legal pages) lives in Supabase and is edited at **/admin**.

## Setup

```sh
npm install
cp .env.example .env.local   # fill in the keys
npm run dev                  # http://localhost:3000
```

Create an admin account (prints a generated password once; change it in Settings after signing in):

```sh
npm run admin:create -- you@example.com
```

## How it works

| Where | What |
| --- | --- |
| `src/lib/content/` | Reads the site content from Supabase (`fetch.ts`), builds the model the pages use (`model.ts`) and the next-intl messages (`messages.ts`). Cached under the `content` tag. |
| `src/app/[locale]/` | The public site. Pages call `getContent()` and `getTranslations()`. |
| `src/app/admin/` | The admin panel: two separate panels switched at the top of the sidebar. **Management** (`/admin/manage`, his contracting business; where sign-in lands) and **Website** (`/admin`, the site's content). Every page checks the session and the `admins` table. |
| `src/lib/admin/manage/` | Management: tables, field definitions and labels (`model.ts`), validation (`schemas.ts`), the money arithmetic (`finance.ts`, unit tested). All saves go through `actions/manage.ts`. |
| `src/lib/admin/actions/` | Server actions behind every save. Each validates with zod (`schemas.ts`), writes as the signed-in admin (row level security enforces admin-only writes), then expires the `content` cache so the site updates at once. |
| `supabase/migrations/` | Database schema, policies and functions. |

Saves in the admin show on the site immediately. Edits made directly in the Supabase dashboard
show within 5 minutes.

### Database

- `site_*` tables: the content of the current design. Visitors can read published content only;
  only admins can write. `site_config.contactForm` (where contact-form messages go) is private.
- `projects`, `translations`, `media`, … (no prefix): the published site before the redesign,
  kept exactly as it was. Nothing writes to them. See `content-snapshot/README.md`.
- `mgmt_*` tables: private business records (clients, jobs, quotes, negotiation log, variations,
  payment schedules, payments received, expenses, suppliers, material prices, workers, days worked,
  wages). Admins only: visitors and other signed-in users can neither read nor write them. Money
  records (payments, expenses, days worked, wages) block deleting the job, worker or supplier they
  belong to. Amounts are SAR. Each management page reads everything it shows in one call
  (`mgmt_read`), and each save is one call run alongside the admin check; triggers price days
  worked and move a job along when a quote is sent or accepted. Saves show on screen at once
  (optimistic) and roll back with the reason if the server refuses.
- Storage bucket `media`: every photo. Photos from the published site cannot be deleted from
  the admin; uploads can, when nothing uses them.

## Tests

```sh
npm run test               # unit tests, no network
npm run test:integration   # against the real Supabase project: security rules and content
npm run test:e2e           # production build + browser: every public page, every admin feature
npm run test:all
```

Integration and e2e tests need `.env.local` with `SUPABASE_SECRET_KEY`. They use throwaway
accounts and delete them afterwards. The e2e suite edits real content: it snapshots the
editable tables first and restores them exactly at the end, even if a test fails.

## Scripts

| Command | What |
| --- | --- |
| `npm run admin:create -- <email> [password]` | Create or reset an admin. `--remove <email>` deletes one. |
| `npm run verify:published` | Checks the published-site tables and photos against `content-snapshot/live`. |
| `npm run seed:site` | Fills the `site_*` tables from the snapshots. Refuses if content exists, so it can never overwrite admin edits. |

## Deploying

Set the four variables from `.env.example` in the hosting environment. In Supabase, turn off
public sign-ups (Authentication → Sign In / Providers): admins are created with the script.

Run the server in the same region as the database (Supabase project: Tokyo, `ap-northeast-1`;
on Vercel: Settings → Functions → Region `hnd1`). Public pages are prerendered and served from
the CDN, but every admin page and save makes one database round trip: about 5 ms in the same
region, about 300 ms from Europe or the Middle East.

## Git notes

```sh
git checkout parsa -- path/to/your-file.js

git fetch
to search for it `git branch -r | grep "part-of-branch-name"`
git switch `branch/name` eg: `git switch feature/expertise`


delete a branch: git branch -D BRANCH
modify a branch name: git branch -m OLDBRAMCHNAME NEWBRANCHNAME
```
