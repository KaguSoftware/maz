// Checks Supabase against content-snapshot/live using only the public (visitor) key:
// every image downloaded and hashed, every project/string compared exactly, private settings hidden.
// Usage: node --env-file=.env.local scripts/verify-supabase.mjs
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const read = (f) => JSON.parse(fs.readFileSync(`content-snapshot/live/${f}`, 'utf8'));
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); };

// Images: download each public URL and compare SHA-256.
const { data: media, error: mErr } = await db.from('media').select('*');
if (mErr) throw mErr;
const expected = new Map(read('media.json').map((m) => [m.path, m.sha256])); // some files are byte-identical copies, so key by path
check(media.length === expected.size, `media rows ${media.length} != ${expected.size}`);
let n = 0;
await Promise.all(Array.from({ length: 8 }, async () => {
  while (n < media.length) {
    const m = media[n++];
    const url = db.storage.from('media').getPublicUrl(m.path).data.publicUrl;
    const res = await fetch(url);
    const sha = createHash('sha256').update(Buffer.from(await res.arrayBuffer())).digest('hex');
    check(res.ok && sha === m.sha256 && expected.get(m.source) === sha, `image mismatch: ${m.path}`);
  }
}));
console.log(`images checked: ${media.length}`);

// Projects + galleries.
const { data: projects } = await db.from('projects').select('*, project_images(position, path)').order('position');
for (const s of read('projects.json')) {
  const p = projects.find((x) => x.id === s.id);
  if (!p) { fails.push(`missing project ${s.id}`); continue; }
  for (const f of ['name', 'description', 'details']) for (const l of ['en', 'ar'])
    check(p[`${f}_${l}`] === s[f][l], `${s.id}.${f}_${l} differs`);
  check(p.position === s.position && p.category === s.category.value, `${s.id} position/category differs`);
  const gal = p.project_images.sort((a, b) => a.position - b.position).map((i) => '/' + i.path);
  check(JSON.stringify(gal) === JSON.stringify(s.images.map((i) => i.src)), `${s.id} gallery differs`);
}
console.log(`projects checked: ${projects.length}`);

// Strings: every published string must be in translations, projects or categories.
const { data: tr } = await db.from('translations').select('*');
const { data: cats } = await db.from('categories').select('*');
const t = new Map(tr.map((r) => [r.key, r]));
for (const [k, v] of Object.entries(read('strings.json'))) {
  const pm = k.match(/^Projects\.products\.([^.]+)\.(name|description|details)$/);
  const cm = k.match(/^Projects\.filters\.(.+)$/);
  let got;
  if (pm) { const p = projects.find((x) => x.id === pm[1]); got = p && { en: p[`${pm[2]}_en`], ar: p[`${pm[2]}_ar`] }; }
  else if (cm && cm[1] !== 'All') { const c = cats.find((x) => x.value.replace(/\s+/g, '') === cm[1]); got = c && { en: c.label_en, ar: c.label_ar }; }
  else got = t.get(k);
  check(got && got.en === v.en && got.ar === v.ar, `string differs: ${k}`);
}
console.log(`strings checked: ${Object.keys(read('strings.json')).length}`);

// Sections + settings, and the private setting must not be readable publicly.
const { count: sections } = await db.from('page_sections').select('*', { count: 'exact', head: true });
check(sections === 21, `page_sections ${sections}`);
const { data: settings } = await db.from('site_settings').select('key');
check(settings.length === 7 && !settings.some((s) => s.key === 'contactForm'), 'private contactForm setting is publicly readable');
await db.from('projects').update({ name_en: 'x' }).eq('id', 'KFU').select();
const { data: kfu } = await db.from('projects').select('name_en').eq('id', 'KFU').single();
check(kfu.name_en !== 'x', 'public key can write to projects');

if (fails.length) { console.error(`✗ ${fails.length} problems:\n` + fails.join('\n')); process.exit(1); }
console.log('✓ Supabase matches the published site exactly.');
