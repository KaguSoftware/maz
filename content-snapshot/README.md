# Content snapshots

## `redesign/`: the new design before it moved to the database

The new design's structure (`structure.json`: projects, galleries, trades, walls, photos, settings) and its English and Arabic text (`messages/`), exactly as they were in `src/content/` and `messages/` on 2026-12-21. They seeded the `site_*` tables (`scripts/lib/site-seed-data.mjs`) and were then removed from the app: the database is now the only source.

## `live/`: the published site

A full copy of everything visitors see on the published MAZ site, saved before moving to a database-backed (dynamic) site. Use it as the seed data for the database. Use it again afterwards to check that nothing went missing.

- **Source:** `main` at `2ad81d532de88b144ec48d6f56d51dc19182f104`, the same commit as `origin/main` on 2026-12-21.
- **Git tag:** `live-snapshot-2026-12-21` points at that commit. It pins the full published tree, all 272 images included.
- **Extracted from git objects only.** Uncommitted redesign changes in the working tree are not mixed in.

## Files in `live/`

| File | What it holds |
| --- | --- |
| `projects.json` | All 14 projects in published order. Each has id, category, cover, ordered gallery (107 images) and name, description and details in **English and Arabic**. One record per row for a `projects` table. |
| `pages.json` | Every page section (home, about, contact, material manufacturing, projects, navbar, footer) with text resolved to `{ key, en, ar }` and its image paths, links and icon names. Styling classes are left out. |
| `site.json` | Site settings: locales, brand, logo, map link, contact details, and the contact-form email setup (Resend sender and recipient). |
| `strings.json` | All 203 translation strings, flattened to `key → { en, ar }`. Every key has both languages. |
| `media.json` | All 274 media files (272 in `public/`, plus the favicon and one image under `src/`). Each entry has size, SHA-256 and the source files that reference it. Use the hashes to check uploads to object storage. |
| `summary.json` | Counts plus the integrity check. It ran clean: no missing translations and no broken image references. |
| `raw/` | Verbatim copies of `messages/en.json`, `messages/ar.json` and every `src/` file from that commit. Nothing was lost to the transformation. |

The image files are not copied here (88 MB). They live in git at the tagged commit. To get any of them back: `git show live-snapshot-2026-12-21:public/<file> > <file>`.

## Things to know

- **The redesign rewrote most of the copy.** About 174 of 203 English strings (159 of 203 Arabic) on the published site do not appear word for word in the redesign's `messages/`. That includes most project descriptions and details. The original wording now exists only here and on `main`.
- **Projects and images carried over to the redesign.** All 14 project ids are present. The only gallery changes: KFU no longer shows `/IMG_1140.JPG`, and TTP uses `/IMG_0064.JPG` in place of `/IMG_0064.webp`.
- **154 of the files in `public/` are not referenced** by the published site (unused variants, originals). They are still listed in `media.json`.
- Text is saved exactly as published, flaws included. For example, the ARCADE English description ends with a stray `￼` (U+FFFC) character.
- The contact form sends to the address hard-coded in `src/app/actions.ts` (recorded in `site.json`). A dynamic site will likely want this as a setting.

## Regenerating

The extractor is plain Node 24 with no dependencies. It reads only from a git ref:

```sh
node content-snapshot/extract.mjs "$PWD" "$PWD/content-snapshot/live" live-snapshot-2026-12-21
```
