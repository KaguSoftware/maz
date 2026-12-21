// Extracts all published content from a git ref (default: main) into a structured,
// DB-ready snapshot. Reads only from git objects, never from the working tree.
// Usage: node extract.mjs <repoDir> <outDir> [ref]
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [repo, outDir, ref = 'main'] = process.argv.slice(2);
const git = (...a) => execFileSync('git', ['-C', repo, ...a], { maxBuffer: 1 << 30 });
const show = (p) => git('show', `${ref}:${p}`);
const sha = git('rev-parse', ref).toString().trim();
const files = git('ls-tree', '-r', '--name-only', ref).toString().trim().split('\n');

const write = (rel, data) => {
  const p = path.join(outDir, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, typeof data === 'string' || Buffer.isBuffer(data) ? data : JSON.stringify(data, null, 2) + '\n');
};

// ---------- 1. raw, verbatim copies (lossless) ----------
const en = JSON.parse(show('messages/en.json'));
const ar = JSON.parse(show('messages/ar.json'));
write('raw/messages/en.json', show('messages/en.json'));
write('raw/messages/ar.json', show('messages/ar.json'));
const srcFiles = files.filter((f) => f.startsWith('src/') && /\.(tsx?|css)$/.test(f));
for (const f of [...srcFiles, 'next.config.ts']) write(`raw/${f}`, show(f));

// ---------- 2. load constants modules ----------
const tmp = fs.mkdtempSync(path.join(outDir, '..', '.extract-'));
async function loadConstants(file) {
  let code = show(file).toString();
  const icons = [];
  code = code.replace(/import\s*{([^}]*)}\s*from\s*["']lucide-react["'];?/g, (_, names) => {
    icons.push(...names.split(',').map((s) => s.trim()).filter(Boolean));
    return '';
  });
  code = code.replace(/^\s*\/\/\s*import.*$/gm, '').replace(/import\s*(type\s*)?{[^}]*}\s*from\s*["'][^"']*types["'];?/g, '');
  const header = icons.length ? `const { ${icons.join(', ')} } = new Proxy({}, { get: (_, k) => 'icon:' + String(k) });\n` : '';
  const out = path.join(tmp, file.replace(/[\/\[\]]/g, '_') + '.mts');
  fs.writeFileSync(out, header + code);
  return import(pathToFileURL(out).href);
}

const C = {};
for (const f of files.filter((f) => f.endsWith('constants.ts'))) {
  const key = f.replace('src/components/', '').replace('/constants.ts', '');
  C[key] = await loadConstants(f);
}

// ---------- 3. resolve i18n keys ----------
const get = (obj, key) => key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
const isKey = (s) => typeof s === 'string' && /^[A-Za-z]+(\.[A-Za-z0-9_]+)+$/.test(s) && typeof get(en, s) === 'string';
const referencedKeys = new Set();
const t = (key) => {
  referencedKeys.add(key);
  return { key, en: get(en, key) ?? null, ar: get(ar, key) ?? null };
};
const STYLE_KEYS = new Set(['className', 'clasname', 'colspan']);
function resolve(v) {
  if (isKey(v)) return t(v);
  if (typeof v === 'string' && v.startsWith('icon:')) return { icon: v.slice(5) };
  if (Array.isArray(v)) return v.map(resolve);
  if (v && typeof v === 'object') {
    const o = {};
    for (const [k, x] of Object.entries(v)) if (!STYLE_KEYS.has(k)) o[k] = resolve(x);
    return o;
  }
  return v;
}
const R = (mod) => resolve({ ...mod });

// ---------- 4. structured entities ----------
const P = C['layout/projects/projects'];
const categoryKey = (c) => `Projects.filters.${c.replace(/\s+/g, '')}`;
const projects = P.PRODUCTS.map((p, i) => ({
  id: p.id,
  position: i + 1,
  category: { value: p.category, label: t(categoryKey(p.category)) },
  name: t(p.name),
  description: t(p.description),
  details: t(p.details),
  cover: p.images[0].src,
  images: p.images.map((im, j) => ({ position: j + 1, src: im.src })),
}));
const categories = P.FILTERS.map((c, i) => ({ value: c, position: i, label: t(categoryKey(c)) }));

// Text used directly by components (not via constants) lives in these namespaces.
const ns = (name) => resolve(Object.fromEntries(Object.keys(get(en, name)).map((k) => [k, nsWalk(`${name}.${k}`)])));
function nsWalk(key) {
  const v = get(en, key);
  if (typeof v === 'string') return key;
  return Object.fromEntries(Object.keys(v).map((k) => [k, nsWalk(`${key}.${k}`)]));
}

const pages = {
  home: {
    hero: R(C['layout/index/hero']),
    services: R(C['layout/index/services']),
    expertise: R(C['layout/index/Expertise']),
    masterpiece: R(C['layout/index/masterpiece']),
    redirect: R(C['layout/index/RedirectComp']),
    homePageStrings: ns('HomePage'),
  },
  about: {
    hero: R(C['layout/aboutus/hero']),
    profile: { ...R(C['layout/aboutus/Profile']), photo: '/myBaba.PNG' },
    philosophy: R(C['layout/aboutus/phy']),
  },
  contact: R(C['layout/contact/card']),
  materialManufacturing: {
    kemalOriginal: R(C['layout/manufacturing/kemaloriginal']),
    capabilities: R(C['layout/manufacturing/capabilities']),
    kemalOriginalImage: 'src/components/layout/manufacturing/kemaloriginal/image.png',
  },
  projects: { gallery: ns('Projects.Gallery'), categories, productDetails: ns('ProductDetails') },
  shared: {
    navigation: ns('Navigation'),
    footer: { ...R(C['ui/footer']), logo: '/logo.webp' },
    common: ns('Common'),
  },
};

// ---------- 5. site settings ----------
const actions = show('src/app/actions.ts').toString();
const site = {
  locales: ['en', 'ar'],
  defaultLocale: 'en',
  brand: 'MAZ',
  logo: '/logo.webp',
  favicon: 'src/app/favicon.ico',
  mapUrl: 'https://maps.app.goo.gl/2uM7ejbC2Vis1xb97',
  contact: {
    email: t('Footer.contact.email'),
    phone: t('Footer.contact.phone'),
    location: t('Footer.contact.location'),
    grid: pages.contact.GRIDCONTENT,
  },
  contactForm: {
    provider: 'resend',
    from: actions.match(/from:\s*"([^"]+)"/)?.[1],
    to: [...actions.matchAll(/to:\s*\[([^\]]*)\]/g)].flatMap((m) => m[1].match(/"([^"]+)"/g).map((s) => s.slice(1, -1))),
    note: 'Recipient as hard-coded in src/app/actions.ts on the published site.',
  },
};

// ---------- 6. every string, flattened, bilingual ----------
const flat = (o, p = '', acc = {}) => {
  for (const [k, v] of Object.entries(o)) {
    const q = p ? `${p}.${k}` : k;
    v && typeof v === 'object' ? flat(v, q, acc) : (acc[q] = v);
  }
  return acc;
};
const fe = flat(en), fa = flat(ar);
const allKeys = [...new Set([...Object.keys(fe), ...Object.keys(fa)])];
const strings = Object.fromEntries(allKeys.map((k) => [k, { en: fe[k] ?? null, ar: fa[k] ?? null }]));

// ---------- 7. media manifest ----------
const imgRe = /["'`](\/[^"'`\s]+\.(?:png|jpe?g|webp|svg|gif|avif|mp4|ico))["'`]/gi;
const refs = {};
for (const f of srcFiles) {
  for (const m of show(f).toString().matchAll(imgRe)) (refs[m[1]] ??= new Set()).add(f);
}
const tree = git('ls-tree', '-r', '-l', ref).toString().trim().split('\n').map((l) => {
  const [meta, p] = l.split('\t');
  return { blob: meta.split(/\s+/)[2], bytes: Number(meta.split(/\s+/)[3]), path: p };
});
const mediaFiles = tree.filter((e) => e.path.startsWith('public/') || /\.(png|jpe?g|webp|ico|svg)$/i.test(e.path));
const media = mediaFiles.map((e) => {
  const buf = show(e.path);
  const url = e.path.startsWith('public/') ? e.path.slice(6) : null;
  return {
    path: e.path,
    url,
    bytes: e.bytes,
    sha256: createHash('sha256').update(buf).digest('hex'),
    gitBlob: e.blob,
    referencedBy: url && refs[url] ? [...refs[url]].sort() : [],
  };
});
const publicUrls = new Set(media.map((m) => m.url).filter(Boolean));
const missing = Object.keys(refs).filter((u) => !publicUrls.has(u)).map((u) => ({ url: u, referencedBy: [...refs[u]] }));

// ---------- 8. integrity checks ----------
const issues = [];
for (const k of referencedKeys) {
  if (get(en, k) == null) issues.push(`missing en: ${k}`);
  if (get(ar, k) == null) issues.push(`missing ar: ${k}`);
}
for (const k of allKeys) {
  if (fe[k] == null) issues.push(`key only in ar: ${k}`);
  if (fa[k] == null) issues.push(`key only in en: ${k}`);
}
for (const m of missing) issues.push(`image referenced but not in public/: ${m.url} (${m.referencedBy.join(', ')})`);

write('projects.json', projects);
write('pages.json', pages);
write('site.json', site);
write('strings.json', strings);
write('media.json', media);
const summary = {
  sourceRef: ref,
  sourceCommit: sha,
  extractedAt: new Date().toISOString(),
  counts: {
    projects: projects.length,
    projectImages: projects.reduce((n, p) => n + p.images.length, 0),
    categories: categories.length,
    strings: allKeys.length,
    mediaFiles: media.length,
    mediaBytes: media.reduce((n, m) => n + m.bytes, 0),
    unreferencedMedia: media.filter((m) => m.url && !m.referencedBy.length).length,
  },
  issues,
};
write('summary.json', summary);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(JSON.stringify(summary, null, 2));
