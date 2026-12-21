// Seeds Supabase with the published site content saved in content-snapshot/live.
// Images are read from the git tag below (the published commit), verified against their
// recorded SHA-256 and uploaded to the public `media` bucket. Safe to re-run (upserts).
//
// Prereq: supabase/migrations/*.sql applied.
// Usage:  node --env-file=.env.local scripts/seed-supabase.mjs              images + rows (needs SUPABASE_SECRET_KEY)
//         node --env-file=.env.local scripts/seed-supabase.mjs --media-only only images (key via SUPABASE_SECRET_KEY or SUPABASE_UPLOAD_KEY)
//         node scripts/seed-supabase.mjs --sql out.sql                      write the row data as SQL, no network
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

const TAG = 'live-snapshot-2026-12-21';
const SNAP = path.resolve('content-snapshot/live');
const BUCKET = 'media';

const args = process.argv.slice(2);
const sqlOut = args.includes('--sql') ? args[args.indexOf('--sql') + 1] : null;
const mediaOnly = args.includes('--media-only');

const read = (f) => JSON.parse(fs.readFileSync(path.join(SNAP, f), 'utf8'));
const projects = read('projects.json');
const pages = read('pages.json');
const site = read('site.json');
const strings = read('strings.json');
const media = read('media.json');

// ---------- build rows (pure) ----------
// Repo path on the published commit → object path in the bucket.
const storagePath = (m) => {
  if (m.url) return m.url.slice(1);
  if (m.path === 'src/app/favicon.ico') return 'favicon.ico';
  if (m.path === 'src/components/layout/manufacturing/kemaloriginal/image.png') return 'kemaloriginal/image.png';
  throw new Error(`No storage path for ${m.path}`);
};
const byUrl = new Map(media.filter((m) => m.url).map((m) => [m.url, storagePath(m)]));
const bySource = new Map(media.map((m) => [m.path, storagePath(m)]));
const toPath = (src) => {
  const p = byUrl.get(src) ?? bySource.get(src);
  if (!p) throw new Error(`Image not in media manifest: ${src}`);
  return p;
};

const mediaRows = media.map((m) => ({
  path: storagePath(m), bytes: m.bytes, sha256: m.sha256, referenced: m.referencedBy.length > 0, source: m.path,
}));

const categoryRows = pages.projects.categories
  .filter((c) => c.value !== 'All')
  .map((c) => ({ value: c.value, position: c.position, label_en: c.label.en, label_ar: c.label.ar }));

const projectRows = projects.map((p) => ({
  id: p.id, position: p.position, category: p.category.value,
  name_en: p.name.en, name_ar: p.name.ar,
  description_en: p.description.en, description_ar: p.description.ar,
  details_en: p.details.en, details_ar: p.details.ar,
  cover_path: toPath(p.cover), published: true,
}));

const imageRows = projects.flatMap((p) =>
  p.images.map((im) => ({ project_id: p.id, position: im.position, path: toPath(im.src) })));

// Project and category text live in their own tables.
const translationRows = Object.entries(strings)
  .filter(([k]) => !k.startsWith('Projects.products.') && !(k.startsWith('Projects.filters.') && k !== 'Projects.filters.All'))
  .map(([k, v]) => ({ key: k, en: v.en, ar: v.ar }));

// Page structure: resolved text → translation key, image src → bucket path.
const keysOnly = (v) => {
  if (Array.isArray(v)) return v.map(keysOnly);
  if (v && typeof v === 'object') {
    if ('key' in v && 'en' in v && 'ar' in v) return v.key;
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, keysOnly(x)]));
  }
  if (typeof v === 'string' && (byUrl.has(v) || bySource.has(v))) return toPath(v);
  return v;
};
const sectionRows = Object.entries(pages).flatMap(([page, secs]) =>
  Object.entries(secs)
    .filter(([section]) => !(page === 'projects' && section === 'categories'))
    .map(([section, data]) => ({ page, section, data: keysOnly(data) })));

const settingRows = [
  { key: 'locales', value: site.locales, is_public: true },
  { key: 'defaultLocale', value: site.defaultLocale, is_public: true },
  { key: 'brand', value: site.brand, is_public: true },
  { key: 'logo', value: toPath(site.logo), is_public: true },
  { key: 'favicon', value: toPath(site.favicon), is_public: true },
  { key: 'mapUrl', value: site.mapUrl, is_public: true },
  { key: 'contact', value: { email: site.contact.email.key, phone: site.contact.phone.key, location: site.contact.location.key }, is_public: true },
  { key: 'contactForm', value: site.contactForm, is_public: false },
];

// Insertion order respects foreign keys.
const TABLES = [
  ['media', mediaRows, 'path'],
  ['categories', categoryRows, 'value'],
  ['projects', projectRows, 'id'],
  ['project_images', imageRows, 'project_id, position'],
  ['translations', translationRows, 'key'],
  ['page_sections', sectionRows, 'page, section'],
  ['site_settings', settingRows, 'key'],
];

// ---------- mode: emit SQL ----------
if (sqlOut) {
  const lit = (v) =>
    v === null || v === undefined ? 'null'
    : typeof v === 'number' || typeof v === 'boolean' ? String(v)
    : typeof v === 'object' ? `'${JSON.stringify(v).replaceAll("'", "''")}'::jsonb`
    : `'${String(v).replaceAll("'", "''")}'`;
  const out = ['-- Generated by scripts/seed-supabase.mjs from content-snapshot/live. Idempotent.', 'begin;'];
  for (const [table, rows, conflict] of TABLES) {
    const cols = Object.keys(rows[0]);
    const keyCols = conflict.split(',').map((s) => s.trim());
    const updates = cols.filter((c) => !keyCols.includes(c)).map((c) => `${c} = excluded.${c}`).join(', ');
    out.push(`insert into public.${table} (${cols.join(', ')}) values\n` +
      rows.map((r) => `  (${cols.map((c) => lit(r[c])).join(', ')})`).join(',\n') +
      `\non conflict (${conflict}) do ${updates ? `update set ${updates}` : 'nothing'};`);
  }
  out.push('commit;', '');
  fs.writeFileSync(sqlOut, out.join('\n\n'));
  console.log(`Wrote ${sqlOut}: ${TABLES.map(([t, r]) => `${t}=${r.length}`).join(' ')}`);
  process.exit(0);
}

// ---------- network modes ----------
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY || (mediaOnly ? process.env.SUPABASE_UPLOAD_KEY : null);
if (!url || !key) throw new Error('Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (see .env.local).');
const db = createClient(url, key, { auth: { persistSession: false } });

const MIME = { webp: 'image/webp', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', ico: 'image/x-icon', svg: 'image/svg+xml' };
let uploaded = 0;
for (const m of media) {
  const buf = execFileSync('git', ['show', `${TAG}:${m.path}`], { maxBuffer: 1 << 28 });
  if (createHash('sha256').update(buf).digest('hex') !== m.sha256) throw new Error(`Hash mismatch for ${m.path}`);
  const { error } = await db.storage.from(BUCKET).upload(storagePath(m), buf, {
    contentType: MIME[m.path.split('.').pop().toLowerCase()] ?? 'application/octet-stream',
    cacheControl: '31536000',
    upsert: true,
  });
  if (error) throw new Error(`upload ${m.path}: ${error.message}`);
  process.stdout.write(`\r  uploaded ${++uploaded}/${media.length}`);
}
console.log(`\n✓ media files (${uploaded})`);
if (mediaOnly) process.exit(0);

for (const [table, rows] of TABLES) {
  const q = table === 'project_images'
    ? db.from(table).upsert(rows, { onConflict: 'project_id,position' })
    : db.from(table).upsert(rows);
  const { error } = await q;
  if (error) throw new Error(`${table}: ${error.message}`);
  const { count } = await db.from(table).select('*', { count: 'exact', head: true });
  console.log(`${count === rows.length ? '✓' : '✗'} ${table}: ${count}/${rows.length}`);
}
console.log('Seed complete.');
