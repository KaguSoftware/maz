# MAZ: product context

register: brand

## What this is

MAZ is the personal site and CV of **Mohammed Azzam Ahdab**, a civil engineer in Riyadh with 35+ years on site.

**The core idea: he is one engineer who does many different kinds of work.** He renovates whole villas, builds grounds and plazas (hardscape), does stone and rock work and decor, clads facades, and installs raised floors. The site must make that range obvious within seconds, mostly through pictures. He is NOT primarily a stone supplier; the stone factory is one supporting fact, not the headline.

The site is a CV in website form and a showpiece: the developer intends to show it off.

## The five trades (fixed taxonomy, fixed colours)

| Key (in code) | Display name (EN) | Arabic | Colour | Projects |
|---|---|---|---|---|
| `Hardscape` | Hardscape | الهاردسكيب | `#2BD576` green | 4 |
| `FinishingDecor` | Stone & decor | الحجر والديكور | `#FFC61A` yellow | 4 |
| `Facades` | Facades | الواجهات | `#4C8DFF` blue | 2 |
| `RaisedFloor` | Raised floors | الأرضيات المرتفعة | `#FF62A6` pink | 1 |
| `Renovation` | Renovation | التجديد | `#FF5A1F` orange | 3 |

This order is the story order on the home page. Renovation is last because it is "the whole villa": everything at once.

## Users

- Villa owners and private clients in Riyadh deciding whether to trust one engineer with a renovation, a courtyard, a facade. Often on a phone, arriving from WhatsApp or a referral.
- Developers and contractors looking for a hardscape / stone / facade specialist with public-realm experience (King Faisal University, TV Tower Plaza, Riyadh bus stations).
- Arabic readers first, English readers second. Both languages are first-class.

## What a visitor should leave with

1. He does all of it: renovation, hardscape, stone, facades, floors.
2. The work is real and large. They saw the photos.
3. Contacting him is one tap: WhatsApp.

## Voice and text budget

**Show, don't write.** The client rejected the first design for having too much text. Hard budgets:

- Home page: no text block longer than about 12 words. Headlines are 1 to 4 words.
- A trade is one or two words plus one short line ("Plazas, courtyards, paths.").
- Project pages: name, three short facts, one paragraph of at most 50 words. Photos carry the rest.
- About/CV: a bio of at most 60 words; everything else is facts and short labels.
- No explanatory intros, no marketing sentences, no "we". First person where a sentence is needed. No em dashes.

Voice words: **direct, bold, hands-on.**

## Anti-references

- Beige / sand / cream palettes and anything "quiet luxury". The client called the first palette boring.
- Text-heavy editorial layouts: long ledes, spec tables as the main content, lists of paragraphs.
- A hero that shows anything other than what he does (a lone stone block read as "stone supplier").
- Black-and-gold luxury real estate templates. Blueprint-grid engineering clichés.
- Generic SaaS landing patterns: icon grids, three equal feature cards, gradient text, glass panels, purple gradients.
- Shop language (the old site called projects "products" and had "Add to Quote").

## Facts (do not invent beyond these)

- Name: Mohammed Azzam Ahdab (Arabic: محمد عزّام أحدب). Brand: MAZ.
- Title: Civil Engineer. Certified Professional Engineer (PE), Lic. #4492011.
- Base: Al Nafl, Riyadh. Map: https://maps.app.goo.gl/2uM7ejbC2Vis1xb97
- Phone / WhatsApp: +966 504 413 053. Email: mohazzama@gmail.com. Social: @azzamahdab.
- 14 projects in `src/content/projects.ts`. Known places: King Faisal University is in Al-Hofuf; TV Tower Plaza, Riyadh bus stations, the villa renovations and the limestone hardscape are in Riyadh. Do not assign places to other projects.
- He works alone end to end: surveys the site, draws the CAD, sources stone, manages the build.
- Stone factory (supporting fact): limestone, granite, basalt, marble, natural rock; thickness 2 cm to 10 cm+; tolerance ±1 mm; finishes honed / polished / bush-hammered; lead time 2 to 4 weeks; ex-works or delivered.
- No career timeline, employer list, client list, awards or testimonials exist. Do not fabricate any.
