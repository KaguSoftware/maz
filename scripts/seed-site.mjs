// Fills the new design's site_* tables once, from scripts/lib/site-seed-data.mjs.
// Refuses to run when site_projects already has rows, so it can never overwrite edits made in the admin.
// Images are already in the `media` bucket (scripts/seed-supabase.mjs uploaded them).
// Usage: node --env-file=.env.local scripts/seed-site.mjs [--force]
import { createClient } from '@supabase/supabase-js';
import { buildSiteSeed } from './lib/site-seed-data.mjs';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) throw new Error('Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (see .env.local).');
const db = createClient(url, key, { auth: { persistSession: false } });

const ok = async (label, q) => {
  const { error } = await q;
  if (error) throw new Error(`${label}: ${error.message}`);
};

const { count } = await db.from('site_projects').select('*', { count: 'exact', head: true });
if (count && !process.argv.includes('--force')) {
  console.error(`site_projects already has ${count} rows. Not seeding, to protect admin edits. Pass --force to overwrite everything.`);
  process.exit(1);
}

const s = buildSiteSeed();
await ok('site_media', db.from('site_media').upsert(s.media));
await ok('site_trades', db.from('site_trades').upsert(s.trades));
await ok('clear site_projects', db.from('site_projects').delete().neq('id', ''));
await ok('site_projects', db.from('site_projects').insert(s.projects));
await ok('site_project_images', db.from('site_project_images').insert(s.projectImages));
await ok('clear site_factory_photos', db.from('site_factory_photos').delete().gt('id', 0));
await ok('site_factory_photos', db.from('site_factory_photos').insert(s.factoryPhotos));
await ok('clear site_text', db.from('site_text').delete().neq('key', ''));
await ok('site_text', db.from('site_text').insert(s.text));
await ok('site_config', db.from('site_config').upsert(s.config));

const expected = {
  site_media: s.media.length, site_trades: s.trades.length, site_projects: s.projects.length,
  site_project_images: s.projectImages.length, site_factory_photos: s.factoryPhotos.length,
  site_text: s.text.length, site_config: s.config.length,
};
let good = true;
for (const [table, n] of Object.entries(expected)) {
  const { count: got } = await db.from(table).select('*', { count: 'exact', head: true });
  if (got !== n) good = false;
  console.log(`${got === n ? '✓' : '✗'} ${table}: ${got}/${n}`);
}
process.exit(good ? 0 : 1);
