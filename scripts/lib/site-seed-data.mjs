// Builds the initial content of the new design's site_* tables, with no network access.
//   structure (projects, trades, photos, settings) ← the redesign, frozen in content-snapshot/redesign
//   text                                          ← the published site wherever a published string has the same job,
//                                                    the redesign's text everywhere else (flagged source = 'redesign')
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../..');
const readJson = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));

/** New-design key → published key. Same job, same place in the site. */
export const PUBLISHED_TEXT_MAP = {
  'common.nav.projects': 'Navigation.projects',
  'common.nav.factory': 'Navigation.material',
  'common.nav.about': 'Navigation.about',
  'common.nav.contact': 'Navigation.contact',
  'common.trades.Hardscape.name': 'Projects.filters.Hardscape',
  'common.trades.FinishingDecor.name': 'Projects.filters.FinishingDecor',
  'common.trades.Facades.name': 'Projects.filters.Facades',
  'common.trades.RaisedFloor.name': 'Projects.filters.RaisedFloor',
  'common.trades.Renovation.name': 'Projects.filters.Renovation',
  'common.trades.all': 'Projects.filters.All',
  'common.actions.backToProjects': 'Common.backToProducts',
  'common.actions.requestQuote': 'Capabilities.cta.primaryBtn',
  'common.actions.bookVisit': 'Capabilities.cta.secondaryBtn',
  'common.contact.officeValue': 'Contact.Grid.Location.desc',
  'home.intro.title': 'Hero.title',
  'about.name': 'AboutUs.Profile.name',
  'about.title': 'AboutUs.Profile.title',
  'about.bio': 'AboutUs.Profile.bio',
  'about.principlesTitle': 'AboutUs.Philosophy.header',
  'about.principles.involvement.title': 'AboutUs.Philosophy.items.involvement.header',
  'about.principles.involvement.line': 'AboutUs.Philosophy.items.involvement.description',
  'about.principles.accuracy.title': 'AboutUs.Philosophy.items.accuracy.header',
  'about.principles.accuracy.line': 'AboutUs.Philosophy.items.accuracy.description',
  'about.principles.sustainability.title': 'AboutUs.Philosophy.items.sustainability.header',
  'about.principles.sustainability.line': 'AboutUs.Philosophy.items.sustainability.description',
  'contact.headline': 'Contact.Header.title',
  'contact.form.title': 'Contact.Form.title',
  'contact.form.submit': 'Contact.Form.buttonText',
  'contact.form.fields.fullName.label': 'Contact.Form.fields.fullName.label',
  'contact.form.fields.fullName.placeholder': 'Contact.Form.fields.fullName.placeholder',
  'contact.form.fields.email.label': 'Contact.Form.fields.email.label',
  'contact.form.fields.email.placeholder': 'Contact.Form.fields.email.placeholder',
  'contact.form.fields.message.label': 'Contact.Form.fields.message.label',
  'contact.form.fields.message.placeholder': 'Contact.Form.fields.message.placeholder',
  'contact.form.sending': 'Contact.Form.status.sending',
  'contact.form.sent.title': 'Contact.Form.status.successTitle',
  'contact.form.sent.line': 'Contact.Form.status.successDesc',
  'factory.title': 'KemalOriginal.TextPart.header',
  'factory.specsTitle': 'Capabilities.specs.title',
  'factory.specs.tolerance.big': 'Capabilities.specs.values.tolerance',
  'factory.specs.thickness.big': 'Capabilities.specs.values.thickness',
  'factory.specs.leadTime.big': 'Capabilities.specs.values.leadTime',
  'factory.specs.finishes.big': 'Capabilities.specs.values.finish',
  'factory.delivery': 'Capabilities.specs.values.delivery',
  'projects.title': 'Projects.Gallery.title',
  'projects.places.riyadh': 'MasterPiece.locations.riyadh',
  'projects.places.hofuf': 'MasterPiece.locations.hufuf',
};

/** Project fields → published product fields. */
export const PUBLISHED_PROJECT_MAP = { name: 'name', scope: 'description', details: 'details' };

/** Removes editor artefacts (U+FFFC object replacement) and stray outer whitespace. The legacy tables keep the original. */
export const clean = (s) => (typeof s === 'string' ? s.replace(/￼/g, '').trim() : s);

/** Nested messages → flat dotted keys. Array items become numeric segments. */
export function flatten(obj, prefix = '', out = {}) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v !== null && typeof v === 'object') flatten(v, key, out);
    else out[key] = v;
  }
  return out;
}

const NAMESPACES = ['common', 'home', 'projects', 'factory', 'about', 'contact', 'legal'];

export function buildSiteSeed() {
  const structure = readJson('content-snapshot/redesign/structure.json');
  const liveStrings = readJson('content-snapshot/live/strings.json');
  const liveMedia = readJson('content-snapshot/live/media.json');
  const messages = {};
  for (const l of ['en', 'ar']) {
    messages[l] = {};
    for (const ns of NAMESPACES) {
      messages[l][ns] = readJson(`content-snapshot/redesign/messages/${l}/${ns}.json`);
    }
  }
  const flat = { en: flatten(messages.en), ar: flatten(messages.ar) };
  const strip = (src) => src.replace(/^\//, '');

  // ---- media ----
  const storagePath = (m) =>
    m.url ? m.url.slice(1)
    : m.path === 'src/app/favicon.ico' ? 'favicon.ico'
    : m.path === 'src/components/layout/manufacturing/kemaloriginal/image.png' ? 'kemaloriginal/image.png'
    : null;
  const EXTRA_SIZES = { 'kemaloriginal/image.png': { width: 1600, height: 1018 } }; // measured with sips; not in the redesign manifest
  const media = liveMedia.map((m) => {
    const p = storagePath(m);
    const size = (m.url && structure.images[m.url]) || EXTRA_SIZES[p] || null;
    return { path: p, bytes: m.bytes, sha256: m.sha256, width: size?.width ?? null, height: size?.height ?? null, source: m.path };
  });

  // ---- trades ----
  const trades = structure.trades.map((t, i) => ({
    key: t.key,
    position: i + 1,
    color: t.color.toUpperCase(),
    hero_project_ids: t.hero,
    hero_images: t.heroImages ? t.heroImages.map(strip) : null,
  }));

  // ---- projects ----
  const pub = (key, l) => clean(liveStrings[key]?.[l]);
  const projects = structure.projects.map((p, i) => {
    const row = {
      id: p.id,
      position: i + 1,
      trade: p.discipline,
      place: p.place ?? null,
      published: true,
      featured_position: structure.featured.includes(p.id) ? structure.featured.indexOf(p.id) + 1 : null,
      wall_position: structure.workWall.includes(p.id) ? structure.workWall.indexOf(p.id) + 1 : null,
      grid_position: structure.projectsWall.findIndex((w) => w.id === p.id) + 1 || null,
      tile_size: structure.projectsWall.find((w) => w.id === p.id)?.size ?? 'small',
    };
    for (const l of ['en', 'ar']) {
      for (const [field, liveField] of Object.entries(PUBLISHED_PROJECT_MAP)) {
        row[`${field}_${l}`] = pub(`Projects.products.${p.id}.${liveField}`, l) ?? flat[l][`projects.items.${p.id}.${field}`];
      }
      row[`cover_alt_${l}`] = flat[l][`projects.items.${p.id}.coverAlt`];
    }
    return row;
  });
  const projectImages = structure.projects.flatMap((p) =>
    p.images.map((src, i) => ({ project_id: p.id, position: i + 1, path: strip(src) })));

  // ---- factory photos ----
  const factoryPhotos = structure.factoryPhotos.map((f, i) => ({
    position: i + 1,
    path: strip(f.src),
    alt_en: flat.en[`factory.photos.${f.alt}`],
    alt_ar: flat.ar[`factory.photos.${f.alt}`],
  }));

  // ---- text ----
  // Project text and factory photo alt text live in their own tables.
  const own = (k) => k.startsWith('projects.items.') || k.startsWith('factory.photos.');
  const keys = [...new Set([...Object.keys(flat.en), ...Object.keys(flat.ar)])].filter((k) => !own(k));
  const text = keys.map((key) => {
    const liveKey = PUBLISHED_TEXT_MAP[key];
    if (liveKey) return { key, en: clean(liveStrings[liveKey].en), ar: clean(liveStrings[liveKey].ar), source: 'published' };
    return { key, en: String(flat.en[key] ?? ''), ar: String(flat.ar[key] ?? ''), source: 'redesign' };
  });

  // ---- settings ----
  const site = structure.site;
  const config = [
    {
      key: 'site',
      is_public: true,
      value: {
        name: site.name,
        brand: site.brand,
        phoneDisplay: site.phoneDisplay,
        phone: site.phoneHref.replace(/^tel:\+?/, ''),
        email: site.email,
        mapUrl: site.mapUrl,
        social: site.social,
        licence: site.licence,
      },
    },
    { key: 'portrait', is_public: true, value: strip(structure.media.portrait) },
    {
      key: 'contactForm',
      is_public: false,
      // As hard-coded on the published site (src/app/actions.ts).
      value: { to: ['parsamanes@yahoo.com'], from: 'Contact Form <onboarding@resend.dev>' },
    },
  ];

  return { media, trades, projects, projectImages, factoryPhotos, text, config };
}
