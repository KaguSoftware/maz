# MAZ: design system and build spec (v2)

Single source of truth for the from-scratch rebuild. Read `PRODUCT.md` first: it holds the core idea, the five trades with their colours, and the hard text budgets.

The approved visual reference is a working prototype of the home page (HTML + vanilla Three.js). Read the file; its CSS and script are the reference for look, layout, colour behaviour and choreography. It is the floor, not the ceiling:
`/private/tmp/claude-501/-Users-majedahdab-Developer-repos-maz/6ec1818c-d393-4143-9f3d-49d2a44882f2/scratchpad/proposal/maz-redesign-proposal.html`
(photos it uses are in the `img/` folder beside it; in the real site use the originals in `/public` through `src/content`).

An earlier direction (limestone block, beige palette, chalk lines, long text) was REJECTED by the client. If you find leftovers of it anywhere (sand colours, `t-lintel`, `ChalkLine`, "block" scene, measure/draw/cut/build), delete them.

## 0. CLIENT DECISION (overrides anything below that contradicts it)

The client reviewed the prototype's three looks and chose: **"Night" is the site's dark mode and "Daylight" is its light mode.** The full-screen "Colour" flood hero is NOT being built. So:

- The site has two themes, switched by `data-theme="light" | "dark"` on `<html>`: default follows `prefers-color-scheme`, a toggle in the nav overrides and persists (localStorage), with an inline no-flash script.
- **Light (Daylight):** page surface `paper #F5F3EE`, hero surface `#E9E6DF`, text `ink`. **Dark (Night):** page surface `#0E0E11`, text `paper`. Use the prototype with the Look switch on "Daylight" / "Night" as the reference for each.
- **Home hero in both themes:** the background stays the theme surface (no flood). The white clay model sits on it; the active trade's part of the model takes the **trade colour** (not ink). In dark mode the trade name is set in the trade colour. In light mode the trade name is ink (trade colours fail contrast as text on light) and gets a thick trade-colour highlighter bar behind its lower third that wipes in from the inline-start. Nav is simply on-surface in the hero; no tone switching is needed.
- Trade colours still appear boldly everywhere else in both themes: chip dots, work tile bars, the active model part, the **closing band** (a `trade-stone` yellow flood with ink text in both themes), the **next-project band** on project pages (flood in that project's trade colour), and hover/active states. Project page headers sit on the theme surface (no flood) with the trade shown by a trade chip and the bar on the cover photo.
- Every component must look right in both themes; check both before finishing.

## 1. Concept: one engineer, every trade

The home page opens on a white architectural model of a villa plot. Scrolling walks through his five trades. For each trade, the matching part of the model comes alive (paving, stone wall, facade panels, raised floors, then the whole house) and takes that trade's colour, the trade's name appears huge, and three real project photos slide in. Then a wall of work, a short "who", and one big call to action.

Visual-first. Photos, colour and the model do the talking. Words are scarce (see the budgets in PRODUCT.md).

## 2. Colour

Hex values (shared by CSS and Three.js). Tailwind v4 `@theme` token names in brackets.

| Token | Hex | Role |
|---|---|---|
| `ink` | `#131316` | Text, dark surfaces, the active model part on a colour flood |
| `paper` | `#F5F3EE` | Light surface, text on ink |
| `soft` | `#5B5B63` on paper, `#A3A3AC` on ink | Secondary text |
| `rule` | ink at 14% (paper at 16% on ink) | Hairlines |
| `trade-hardscape` | `#2BD576` | Hardscape |
| `trade-stone` | `#FFC61A` | Stone & decor. Also the brand "signal" colour (closing band, primary highlights) |
| `trade-facades` | `#4C8DFF` | Facades |
| `trade-floors` | `#FF62A6` | Raised floors |
| `trade-reno` | `#FF5A1F` | Renovation |
| `clay` | `#F1EFEA` | The 3D model's material |

Rules:
- **Full, loud palette, used in big flat fields.** A trade colour floods a whole section or a whole page header. No gradients, no glows, no glass, no tints of the colours.
- Text on a trade colour is always `ink` (all five pass AA with ink; paper text on them fails). Never use a trade colour as text on paper; on paper they appear as fills, bars, dots and backgrounds. On ink surfaces trade colours may be used for big display text.
- Every project inherits its trade's colour everywhere: tile bar, tag dot, project page header, hover states, the closing band on that project's page.
- The look is called **Colour**. Keep surface decisions behind tokens/CSS variables so alternate looks (an all-dark "Night" or all-light "Daylight" hero, both shown in the prototype) could be switched on later by changing variables, but build and polish only Colour.

## 3. Type

Latin: **Archivo** (variable: `wdth` 62 to 125, `wght` 400 to 900) via `next/font/google` with `axes: ['wdth']`.

- **Display** (`t-display`): `font-stretch: 125%`, weight 800, tracking -0.025em, line-height 0.92, `text-wrap: balance`. Hero/trade words `clamp(2.7rem, 7.4vw, 6.8rem)`; section titles `clamp(2.2rem, 6vw, 5rem)`; closing band `clamp(2.8rem, 10vw, 9rem)`. Sentence case.
- **Body** (`t-body`): width 100, weight 400 to 500, 1rem to 1.3rem, line-height 1.5. Emphasis weight 700.
- **Tag** (`t-tag`): `font-stretch: 75%`, weight 600, uppercase, tracking 0.1em, 0.78rem. Sparse: counters ("01 / 05"), tiny labels.

Arabic: **Alexandria** (variable 300 to 900 if available, else to 700) for everything. Mandatory Arabic rules: never apply `letter-spacing`, `text-transform` or `font-stretch` to Arabic (tracking breaks joins); display line-height 1.25, body 1.8; display weight 800; keep Western digits; wrap phone numbers and emails in `dir="ltr"`. The type utilities must neutralise Latin-only properties under `[dir=rtl]`.

No monospace. No serif.

## 4. Shape and components

- Photos: radius 14 to 18px, never darkened by overlays, always large. Hover: slow scale to 1.05 inside the clipped frame (1.1s, ease-out-expo).
- Buttons and chips: full pills, 1.5px border, min height 48px (chips 44px), weight 700. Solid variant inverts the surface (text colour = surface colour). Hover lifts 2px; active presses 1px.
- **Trade chip**: pill with a colour dot (the trade colour, ringed in the text colour), the name and a small count. Used as filter and as the hero's progress nav.
- **Work tile**: photo, an 8px bar in the trade colour along the bottom edge that grows to 22px on hover, name + small trade/place label underneath.
- **Big fact row**: display-size words with a small label at the end of the row and a hairline under it ("35 years / on site").
- **Colour flood**: a section whose background is one trade colour with ink text.
- Cards, shadows, icons: avoid. Icons only when needed (`lucide-react`, strokeWidth 1.75). No emoji.

## 5. Layout

- Max width 1440px, gutter `clamp(16px, 4vw, 56px)`. 12-column grid. Asymmetric splits (7/5, 5/7, 4/7), start-aligned text, big photos. No centred hero text. No three-equal-cards row with icon + title + text.
- Section rhythm `padding-block: clamp(48px, 7vw, 104px)`.
- Below 860px: single column, 16px gutters, tap targets ≥ 44px, no horizontal page scroll. Use `min-h-[100dvh]`, never `h-screen`.
- RTL: logical properties everywhere; compositions mirror in Arabic (model on the inline-end side, photos flow from inline-end).

## 6. Motion

- **Motion** (`motion/react`) for DOM, **React Three Fiber** for the canvas, **Lenis** for smooth scroll. Scroll-linked values come from Motion `useScroll`/`useTransform` and are read in R3F `useFrame` via `.get()`. Never React state per frame. No GSAP.
- Easing `cubic-bezier(0.16, 1, 0.3, 1)`; springs (`stiffness 100, damping 20`) for follow/hover. Animate only `transform`, `opacity`, `clip-path`, and background-colour for floods.
- Signature moves: (1) the colour flood, the background interpolating between trade colours as you scroll; (2) the model part "wave", elements hopping in sequence and taking the colour; (3) photos sliding up in a short stagger; (4) big words swapping with a rise. Optional flourish for route changes into a project: a full-screen wipe in that project's trade colour.
- `prefers-reduced-motion`: no pinning or parallax, no auto motion, content fully visible, canvas renders one still frame.
- No custom cursor. Nothing autoplays with sound.

## 7. Stack and conventions

- Next.js 16 App Router (`src/app/[locale]/...`), React 19, TypeScript strict, Tailwind v4 (tokens in `src/app/globals.css` via `@theme`), next-intl (locales `en`, `ar`; `src/proxy.ts` is the Next 16 middleware file), Motion, three + @react-three/fiber + @react-three/drei, Lenis, react-hook-form + zod + Resend. All installed. Versions may be newer than you remember: check types/docs in `node_modules` rather than guessing.
- Import alias: `@/src/...`.
- Server Components by default; small `'use client'` leaves for interaction. Canvas via `next/dynamic` with `ssr: false`, mounted after first paint, rendering only while in view, DPR capped at 2 (1.5 on coarse pointers). No external runtime fetches.
- Images: `next/image` with dimensions from `image()` in `src/content/images.ts`; meaningful `alt`; correct `sizes`. Do not move or rename files in `/public`.
- All user-facing strings in `messages/{en,ar}/<namespace>.json`. No em dashes.
- Accessibility: AA contrast, visible focus (2px outline in the current text colour, offset 3px), landmarks, one `h1` per page, keyboard-operable menu and lightbox with focus trap and Escape, skip link, labels above inputs and errors below.
- Do not commit, push, or change git config. One shared dev server runs on port 3000: do not run `next build` or start another server. Verify with `npx tsc --noEmit` and `npx eslint <your files>`.

## 8. File ownership

```
src/app/globals.css, src/app/[locale]/layout.tsx, not-found, styleguide     shell
src/components/shell/**   (Nav, MobileMenu, LocaleSwitch, ClosingBand, Footer, SmoothScroll)   shell
src/components/ui/**      (Container, Button, TradeChip, WorkTile, Photo, FactRow, Reveal, RevealText, Flood)   shell
src/i18n/**, src/proxy.ts, src/lib/**                                       shell
src/content/**  (site.ts, images.ts, projects.ts, trades.ts), messages/**   content
src/app/lab/**, src/components/three/**, src/components/home/hero/**        model
src/app/[locale]/page.tsx, src/components/home/{work,who}/**                work
src/app/[locale]/projects/**, src/components/projects/**                    work
src/app/[locale]/material-manufacturing/**, src/components/factory/**       practice
src/app/[locale]/aboutme/**, src/components/about/**                        practice
src/app/[locale]/contact/**, src/components/contact/**, src/app/actions.ts  practice
```
Stay inside your area. If something you need from another area is missing, make a minimal local version in your own area and say so in your report.

## 9. Pages

### Home `/`
1. **Trade story** (model): pinned scroll sequence. Step 0 intro: kicker (name, title), h1 "One engineer. Every trade.", one short line ("Riyadh. 35 years. 14 projects."), two buttons (See the work → `/projects`; WhatsApp → wa.me link). Steps 1 to 5: one trade each, in the PRODUCT.md order: counter "01 / 05", the trade name at display size, one short line, three project photos (two if the trade has fewer) that link to those projects, and the chips row acting as progress nav (clicking a chip scrolls to that step). Background floods with the trade colour; the model part animates and turns ink. The h1 is server-rendered text and is the LCP.
2. **Work**: title "Work", link "All 14 projects", then 7 to 8 tiles in an asymmetric grid (see prototype), each a `WorkTile` in its trade colour linking to the project.
3. **Who**: portrait (`/BabaImgHero.jpeg`) + three big fact rows (35 years / on site; Licensed PE / civil engineer; One person / survey, drawings, stone, site) + button to the CV.
4. **Closing band** (shell, from the layout): flood in `trade-stone` yellow, "Let's build." at huge size, WhatsApp number and email as big selectable text with real links, one button to `/contact`.

### Projects `/projects`
A photo wall of all 14: varied tile sizes, each tile coloured by trade. Trade chips filter the wall (also via `?trade=` so the home page can deep-link); Motion `layout` animates the reflow. Text is just names and small labels.

### Project `/projects/[id]`
Ids unchanged (`KFU`, `TTP`, ...). Header is a flood in the project's trade colour: sheet number, name at display size, three fact chips (trade, place if known, scope in ≤ 4 words). Then the cover photo big, one short paragraph (≤ 50 words), a gallery that dominates the page (mixed sizes from real aspect ratios), a keyboard/swipe lightbox, a WhatsApp/contact button ("Ask about this project"), and a next-project band flooded in the next project's trade colour. `generateStaticParams` + `generateMetadata`.

### Factory `/material-manufacturing`
Short and visual: a `trade-stone` flood header ("My own stone factory" idea in ≤ 4 words), 3 to 4 big stone photos, the specs as big fact rows (±1 mm, 2 to 10 cm, 2 to 4 weeks, honed / polished / bush-hammered), the five stones as large words, two buttons (Request a quote, Book a visit → `/contact`). No long capability lists.

### About `/aboutme`
The CV. Portrait, name at display size, title + licence, a bio of ≤ 60 words, the big fact rows, the five trades as coloured chips with counts linking to the filtered projects, three principles as a title + one short line each, contact details. `@media print`: one clean A4 page, black on white, no nav/canvas/band. A "Print CV" button (`window.print()`). No skill bars, no "Expert" labels, no invented timeline.

### Contact `/contact`
The closing band as a full page (so the layout's band is suppressed here): "Let's build.", WhatsApp first, email, office + map link, and a short form (name, email, message) with react-hook-form + zod and the existing server action `sendContactEmail` (recipient unchanged; create the Resend client lazily so a missing API key returns an error instead of crashing). All states: idle, inline errors, sending, sent, failed.

## 10. Quality bar

This is a showpiece. Before finishing: check both locales, 375 / 768 / 1440 widths, keyboard, reduced motion; count the words on each screen and cut. Read `/Users/majedahdab/.claude/skills/impeccable/SKILL.md`, `/Users/majedahdab/.claude/skills/impeccable/reference/brand.md` and `/Users/majedahdab/.claude/skills/taste-skill/SKILL.md` for craft rules and bans; where they conflict with this file (multi-colour palette, pills, lucide), this file wins because the client asked for a bold, colourful look.

## 11. Shell API

Everything below is built and verified in both themes. Live reference: `/en/styleguide` and `/ar/styleguide` (every token, type role and primitive on the theme surface, on always-light paper, on always-dark ink and on the five floods; the toggle switches the theme). Build pages only from this.

### Page contract

- The layout (`src/app/[locale]/layout.tsx`) renders the no-flash theme script, the skip link, `<Nav>`, `<main id="content">`, the `ClosingBand` (inside main, after the page) and `<Footer>`. **A page returns sections, never `<main>`, nav, footer or its own closing band.**
- Every page: `const { locale } = await params; setRequestLocale(locale);` (static rendering). Metadata: export a short `title` ("Work"); the layout template renders "Work | MAZ". Description falls back to `common.meta.description`.
- The nav is `position: fixed` and transparent at the top. The first block of a page must clear it: add `under-nav` (padding-top = nav height + a fluid gap) to the first container, or `pt-[var(--nav-h)]` for a full-bleed scene.
- Unknown URLs under a locale render `[locale]/not-found.tsx` (catch-all in `[...rest]`). In a page, call `notFound()`.
- Messages: `messages/{locale}/{namespace}.json`, merged so the file name is the top-level key: `getTranslations('common')`, `t('home.intro.title')` with `getTranslations()`. A missing file loads as `{}`. Pass numbers that must not be locale-formatted as strings (`{ year: String(year) }`).

### Themes

`<html data-theme="light | dark">` is always set before first paint by an inline script: the stored choice (`localStorage['maz-theme']`), else `prefers-color-scheme`, followed live until the visitor chooses. `color-scheme` follows it.

| | Light ("Daylight") | Dark ("Night") |
|---|---|---|
| Page surface / text | `paper #F5F3EE` / `ink` | `night #0E0E11` / `paper` |
| Soft text / hairline | `#5B5B63` / ink 14% | `#A3A3AC` / paper 16% |
| Hero surface `bg-stage` | `daylight #E9E6DF` | `night #0E0E11` |
| Always-dark bands (`data-surface="ink"`) | `ink #131316` | `#1B1B20`, lifted so footer and menu separate from the page |

- **Write theme-aware by default:** `bg-surface`, `text-on-surface`, `text-soft`, `border-rule` with no `data-surface` follow the theme. Never hard-code `bg-paper` / `text-ink` for page content.
- `dark:` utilities follow `data-theme` (not the OS): `dark:hidden`, `dark:opacity-80`.
- In client code: `useTheme()` from `shell/theme` returns `'light' | 'dark'` live (`useSyncExternalStore` on the attribute; `'light'` on the server and during hydration, so do not branch first-paint markup on it). Also `getTheme()` and `setTheme('light' | 'dark' | 'system')`. For Three.js read the hexes above from `useTheme()`.
- `ThemeToggle` from `shell/ThemeToggle`: `{ labels: { toLight, toDark }, className? }` with `common.theme.toLight` / `common.theme.toDark`. Already in the nav bar (all widths), the mobile menu and the footer; pages do not need one.

### Tokens (Tailwind v4, `src/app/globals.css`)

| Kind | Names |
|---|---|
| Fixed colours | `ink` `paper` `night` `daylight` `clay` `trade-hardscape` `trade-stone` `trade-facades` `trade-floors` `trade-reno` (`bg-*`, `text-*`, `border-*`). Same in both themes |
| Surface colours | `surface` `on-surface` `soft` `rule` `trade` `stage`: `bg-surface` `text-on-surface` `text-soft` `border-rule` `bg-trade` `bg-stage`. They resolve against the nearest surface and the theme, see below |
| Display sizes | `text-display` (default of `t-display`) `text-title` `text-mega` `text-fact` `text-num` `text-lead` |
| Type roles | `t-display` `t-body` `t-tag` `t-wordmark` `t-num` |
| Layout | `wrap` (1440px + gutter + safe areas) `section-y` (section rhythm) `under-nav` |
| Radius | `rounded-photo` (16px) `rounded-photo-sm` (14) `rounded-photo-lg` (18) |
| Easing | `ease-out-expo`, CSS `var(--ease-out-expo)`; in Motion `[0.16, 1, 0.3, 1]` |
| Variants | `wide:` = 860px (below it: one column, menu instead of nav links). `dark:` = dark theme |
| CSS variables | `--gutter` `--section-y` `--nav-h` (64px, 76px from 860px) `--font-archivo` `--font-alexandria` `--stage` |

Type: `t-display` carries weight 800, width 125, tracking, line-height and `text-wrap: balance`; combine with a size (`t-display text-title`). Latin-only properties are variables that reset under `[dir="rtl"]` (no tracking, no uppercase, no stretch, line-height 1.25 / 1.8), so the same classes are correct in Arabic. A nested `dir="ltr"` switches back to Archivo and the Latin values: **wrap phone numbers, emails, ids and the wordmark in `dir="ltr"`**.

### Surfaces

Components never use a fixed colour: they read `--surface`, `--on-surface`, `--soft`, `--rule`. Any element with `data-surface` sets them for its subtree and paints itself (background + text colour):

| `data-surface` | Meaning | Light theme | Dark theme |
|---|---|---|---|
| none, or `"page"` | The theme surface. `"page"` resets to it inside another surface | paper / ink | night / paper |
| `"paper"` | Always light | paper / ink | paper / ink |
| `"ink"` | Always dark (footer, menu, 404) | ink / paper | lifted ink / paper |
| `"trade"` | Flat trade colour, ink text. Colour from `data-trade="<Discipline>"` or `--trade`; yellow without one | same | same |

`data-trade="<Discipline>"` (or `style="--trade: #FF5A1F"`) alone sets the trade colour for a subtree without painting; `bg-trade` uses it. For a scene with its own animated colours, set `--surface` / `--on-surface` (and `--soft`, `--rule`) on a wrapper: every primitive inside follows.

Where floods still belong (section 0): the closing band, the next-project band, the factory header if wanted, small fills, bars, dots. **Page and project headers and the home hero sit on the theme surface.**

### Shell (`@/src/components/shell/*`)

| Import | Use |
|---|---|
| `PageClosing` from `shell/PageClosing` | `<PageClosing trade="Renovation" />` floods the layout's ClosingBand in that trade colour (project pages). `<PageClosing hide />` removes the band (contact page). Render it anywhere in the page; it draws nothing and needs no JS. Default band: `trade-stone` yellow with ink text, in both themes |
| `useTheme` `getTheme` `setTheme` from `shell/theme`; `ThemeToggle` from `shell/ThemeToggle` | See Themes |
| `data-nav-start="ink"` / `"paper"` | Attribute, no import. The transparent top-of-page nav uses the theme text colour. If the first block of a page has a fixed colour, declare the text colour the nav needs over it: `"ink"` over a trade flood or an always-light block (contact page), `"paper"` over an always-dark block or a dark photo. Server-rendered, no flash, only affects the top state |
| `setNavTone(tone)` from `shell/navTone` | Optional now (the hero no longer floods). `'ink' \| 'paper' \| null`: while set, the nav stays visible, transparent, full height, in that colour. Call `setNavTone(null)` on unmount |
| `lockScroll()` `unlockScroll()` `scrollTo(target, { offset, immediate, duration })` from `shell/scroll` | Client only. Lock for lightboxes (nests, pair the calls). `scrollTo` takes px, a selector or an element and works with or without Lenis (hero chips) |
| `LocaleSwitch` from `shell/LocaleSwitch` | `{ label, ariaLabel, className? }`, already in nav, menu and footer |
| `NAV_LINKS`, `isActive` from `shell/links` | Route list and active test, if a page needs them |

Nav behaviour: transparent at the top in the theme text colour, hides on scroll down, returns on scroll up as a 60px bar on the theme surface. `Nav`, `NavBar`, `MobileMenu`, `ClosingBand`, `Footer`, `SmoothScroll`, `MotionProvider` are mounted by the layout only. Lenis runs in native-scroll mode (sticky and Motion `useScroll` work untouched) and is off under reduced motion. `MotionProvider` sets `reducedMotion="user"` for all Motion components. Add `data-lenis-prevent` to any inner scroller. Layers: nav `z-50`, menu `z-[60]`, use `z-[70]` for a lightbox. Elements marked `data-shell` are hidden in print.

### UI primitives (`@/src/components/ui/*`, named exports)

Colour props shared by `Flood`, `TradeChip`, `WorkTile`, `Highlight`: `trade?: Discipline` (preferred) or `color?: string` (any CSS colour, wins).

| Component | Props |
|---|---|
| `Container` | `as?` (default `div`), `section?` (adds `section-y`), `className?`, plus the element's own props. Renders `wrap` |
| `Flood` | `tone?: 'trade' \| 'ink' \| 'paper' \| 'page'` (default `trade`), `trade?`, `color?`, `as?` (default `section`), `className?`, element props. Sets `data-surface` and `--trade`. Put a `Container` inside |
| `Highlight` | `children` (the trade word; a string is treated word by word so it can wrap), `trade?` / `color?`, `active?` (default true), `className?`. On a light surface: text keeps its colour, a thick trade-colour bar sits behind its lower third and wipes in from the inline start when `active` turns true (`scaleX`, origin flips in RTL, 70ms stagger per word). On a dark surface: no bar, the word takes the trade colour (plain text colour while `active` is false). On a flood the bar is paper. Chosen by the surface in CSS, no JS; works in server components. Put it inside the heading: `<h2 className="t-display"><Highlight trade="Facades">{name}</Highlight></h2>` |
| `Button` | `variant?: 'solid' \| 'outline'` (default `solid`), `arrow?`, `className?`, `children`. Link: `href` (path starting with `/` gets the locale; anything else is a plain `<a>`, http(s) opens a new tab unless `newTab={false}`), `onClick?`. Button: `type?`, `disabled?`, `onClick?`, `aria-busy?`. 50px pill; hover lifts 2px, active presses 1px; arrow flips in RTL |
| `TradeChip` | `label`, `trade?` / `color?` (no colour: no dot), `count?`, `pressed?`, `href?` (link, `aria-current`) or `onClick?` (button, `aria-pressed`), `scroll?` (link only), `className?`. 44px pill |
| `WorkTile` | `href`, `image: { src, width, height, alt }`, `name`, `label?`, `trade?` / `color?`, `sizes`, `priority?`, `ratio?` (default `"4/3"`, `"auto"` to size by class), `className?` (tile: grid span), `frameClassName?` (photo frame: height with `ratio="auto"`). The whole tile is the link; 8px bar grows to 22px on hover and focus |
| `Photo` | `image`, `sizes`, `ratio?` (default: the photo's own ratio; `"4/5"`; `"auto"`), `radius?: 'sm' \| 'md' \| 'lg'`, `zoom?` (hover scale, default true), `reveal?` (clip wipe in view), `priority?`, `className?` (frame). Renders a `span`: wrap it in a link or figure yourself |
| `FactList` / `FactRow` | `FactList`: `children`, `className?` (a `ul`). `FactRow`: `value` (big words), `label?` (small end label), `className?` |
| `SectionTitle` | `title`, `as?: 'h1' \| 'h2' \| 'h3'` (default `h2`), `link?: { href, label }`, `id?`, `className?` |
| `Reveal` (client) | `variant?: 'rise' \| 'clip' \| 'fade'` (default `rise`), `delay?` (seconds; stagger with `i * 0.07`), `as?: 'div' \| 'span' \| 'li' \| 'section' \| 'figure'`, `className?`, `style?`, `children`. Plays once in view |
| `RevealText` (client) | `text` (`"\n"` = new line), `as?: 'h1' \| 'h2' \| 'h3' \| 'p' \| 'span' \| 'div'`, `by?: 'word' \| 'line'`, `delay?`, `stagger?`, `trigger?: 'view' \| 'mount'`, `id?`, `className?` (put the type classes here). Screen readers get the plain string |
| `cn(...)` from `@/src/lib/cn` | Joins class names. It does not merge: see gotchas |

`image` is `{ ...image(src), alt }` with `image()` from `src/content/images`. `priority` maps to Next 16's `preload` + `loading="eager"` + `fetchPriority="high"` (the `priority` prop of `next/image` itself is deprecated).

A project header on the theme surface, and the two floods that remain on that page:

```tsx
<Container as="header" className="under-nav section-y">
  <p className="t-tag text-soft" dir="ltr">{project.sheet}</p>
  <h1 className="t-display">{name}</h1>
  <TradeChip trade={project.discipline} label={tradeName} href={`/projects?trade=${project.discipline}`} />
</Container>
...
<Flood trade={next.discipline}>            {/* next-project band */}
  <Container section>
    <h2 className="t-display text-title">{nextName}</h2>
  </Container>
</Flood>
<PageClosing trade={project.discipline} /> {/* recolours the layout's closing band */}
```

### Gotchas

- `className` is appended, not merged. Use it for layout (grid span, margin, width). Change look through props (`ratio`, `variant`, `tone`), not by fighting a default class.
- Check both themes. Anything that assumes a light page (`bg-paper`, `text-ink`, `border-ink/10`, a dark logo) breaks in the dark theme: use the surface tokens.
- Trade colours as text (`text-trade-*`, `text-trade`) pass contrast only on dark surfaces. For a trade word that must work in both themes use `Highlight`. Text on a flood is ink; `text-soft` on a flood is a slightly lifted ink (AA on all five).
- `Reveal` and `RevealText` server-render their hidden state. Never wrap the LCP element (the home `h1`, a hero photo) or anything that must be visible without JS. Under reduced motion they appear without movement.
- Do not put your own `clip-path` on an element you observe with `whileInView` / IntersectionObserver: a fully clipped box never counts as in view. Observe a wrapper (this is what `Reveal variant="clip"` does).
- Focus rings use the current text colour. On a control whose text colour equals the surface behind it (solid fills), add `focus-visible:outline-on-surface` (Button and TradeChip already do).
- Use logical classes (`ms-*`, `pe-*`, `start-*`, `text-start`) and `rtl:` only for things that cannot be logical (`rtl:-scale-x-100` on arrows, `origin-left rtl:origin-right`).
- Animate `transform`, `opacity`, `clip-path` (and background-colour for floods). Scroll-linked values never go through React state.
- Counters like "01 / 05" read right to left in Arabic on purpose; do not force `dir="ltr"` on them. Do force it on phone numbers, emails, sheet numbers and ids.
