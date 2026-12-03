# DESIGN.md — HomeDIYCalc Design System (Direction C+)

> Recorded 2026-12-03 (Phase 18, Day 1) by reading the shipped codebase:
> `src/styles/global.css`, `src/components/Layout.astro`,
> `src/pages/index.astro`, `src/pages/calculators/[slug].astro`,
> `src/components/CalculatorShell.astro`, and `AGENTS.md`. This is the
> equivalent of the Impeccable `document` pass; the Impeccable skill itself
> is not yet installed (see `~/workspace/phase18/day1-record.md`). Direction
> C+ is the Owner-approved visual direction (Phase 17B1-UI). Later work must
> follow these decisions; changing them needs an ADR in `docs/DECISIONS.md`.

## 1. Visual identity

- **Character:** practical, warm, workmanlike. A tool for people planning a
  real project, not a marketing site. No generic AI-generated look: no
  excessive gradients, no decorative cards, no unnecessary animation, no
  oversized display text.
- **Brand color:** burnt orange — the color of a tape measure and a
  worksite. Primary actions, key numbers, and the active nav state are
  orange; everything else is slate neutrals on white.
- **Hero voice:** "Less Guesswork. Better DIY Projects." with the trust
  points *100% Free · No Signup · 31 Calculators*.

## 2. Color

Defined in `src/styles/global.css` (`@theme`, Tailwind v4):

| Token | Value | Use |
|---|---|---|
| `--color-brand-50` | `#fff7ed` | Hero / warm section background |
| `--color-brand-100` | `#ffedd5` | Warm section border (`border-orange-100`) |
| `--color-brand-500` | `#ea580c` | Icons, check marks, small accents |
| `--color-brand-600` | `#c2410c` | Primary buttons, key result numbers, focus rings, active nav |
| `--color-brand-700` | `#9a3412` | Links, secondary accents |
| `slate-900` | `#0f172a` | Headings, primary text |
| `slate-800` | `#1e293b` | Body text |
| `slate-700` / `slate-600` | — | Secondary text, labels |
| `slate-500` | — | Captions, helper text |
| `slate-200` | — | Borders |
| `slate-100` / `slate-50` | — | Category nav, footer, benefit strip |

Category tile tints (homepage, `index.astro`): Concrete and Masonry
`stone-200`, Painting `orange-100`, Flooring and Tiles `amber-100`,
Landscaping `green-100`, Measurement `sky-100`, Interior and Maintenance
`teal-100`. Each category is recognizable by color **and** icon, not color
alone. Icons are inline SVG line icons (stroke 1.8), `aria-hidden`.

## 3. Typography

- **Font:** system stack only — `ui-sans-serif, system-ui, -apple-system,
  "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`. No webfont
  downloads (fast loading).
- **H1:** `text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900`
  (homepage hero; calculator pages `text-3xl sm:text-4xl`).
- **H2:** `text-2xl sm:text-3xl font-bold text-slate-900`.
- **H3:** `text-base sm:text-lg font-bold text-slate-900`.
- **Body:** `text-slate-800`, `text-sm`–`text-lg`; secondary text
  `text-slate-600`; captions `text-xs text-slate-500`.
- **Result numbers:** `text-lg font-bold text-slate-900`; the single
  headline number (e.g. "Gallons to buy") is `text-xl sm:text-2xl
  font-extrabold text-brand-600`.
- **Labels:** `.label` — `text-sm font-semibold text-slate-700`, block,
  above the input.

## 4. Layout and spacing

- **Container:** `mx-auto max-w-6xl px-4` for header, main, footer.
- **Page sections:** `mt-10 sm:mt-12` between sections; homepage hero and
  warm panels are `rounded-3xl border border-orange-100 bg-orange-50
  px-6 py-8 sm:px-10`.
- **Cards:** `.card` — `rounded-xl border border-slate-200 bg-white p-5
  shadow-sm`; featured cards `rounded-2xl` with `hover:shadow-md`.
- **Header:** sticky? No — static header, white, bottom border; brand wordmark
  left (`text-xl font-extrabold tracking-tight`), main nav, then a search
  form (`ml-auto`, full width on mobile), then a category nav row on
  `bg-slate-50`. **Direction C+ compact mobile nav:** below 640 px the main
  and category navs stay on one horizontally scrollable row
  (`flex-wrap: nowrap; overflow-x: auto`) instead of wrapping tall.
- **Footer:** `bg-slate-50`, three columns (brand/tagline, categories, site
  pages), small centered copyright line: "All calculations are estimates —
  always confirm quantities with your supplier."
- **Main content:** `py-8`; skip link "Skip to main content" is first in
  the tab order.

## 5. Components

| Component | Rules |
|---|---|
| `.btn-primary` | Orange `bg-brand-600`, white text, `rounded-lg px-5 py-2.5 font-semibold`, hover `bg-brand-700`. The one primary action per view. |
| `.btn-secondary` | White, `border-slate-300`, slate text; hover `bg-slate-50`. |
| `.input-field` | Full width, `rounded-lg border-slate-300 px-3 py-2`, focus `border-brand-600` + 2 px brand outline. |
| `.label` | As §3. Every input has a visible label. |
| `.card` | As §4. |
| `.faq-item` | **Direction C+:** compact bordered rows (`rounded-xl border px-4 py-3`), not full cards. Question is an `<h3>` inside `<summary>`, inline next to the disclosure marker. |
| `.depth-details` | **Direction C+:** takeaway stays visible; full chapter text one click away (`<summary>` in brand-700). |
| `.guide` / `.guide-chapter` | **Direction C+:** numbered guide chapters — the number is a CSS counter on the `<h2>` (`"1. "`, `"2. "` … in brand-600); heading text itself is unchanged so anchors and text content are unaffected. |
| Toggle (Imperial/Metric) | Pressed state has a visible non-color marker (`✓` via `::before`) plus `aria-pressed`; never color alone. |
| Result rows | Definition-list rows, label left (`text-sm text-slate-600`), value right (bold); dividers `border-b` between rows. |
| Breadcrumbs | Visible trail Home › Category › Calculator on calculator/category pages, with `BreadcrumbList` JSON-LD. |
| TOC (C+ pages) | Compact "On this page" strip, internally scrollable; labels are the section headings; anchors stable (`#how-to-measure`, `#worked-example`, `#limitations`, …). |

## 6. Calculator page pattern (Direction C+)

1. **Calculator first.** The `GenericCalculator` island (`client:load`,
   `data-hydrated="true"` after hydration) is the first content in
   `CalculatorShell`; the island is the page's main above-fold content, so
   it must not wait for visibility. Results update live as inputs change;
   empty input = no result, not zero.
2. **Form:** Imperial + metric toggle; waste allowance input (per-calculator
   default, user-editable); coverage / density / yield fields editable with
   a cited reference value shown next to them; optional price inputs → cost
   estimate (no price entered = no cost shown, never invent a price);
   inline validation errors; Reset button; "Add to Project" + copyable
   shopping-list output.
3. **Content below the tool, server-rendered, in order:** Common sizes
   (lookup table, directly below the results when present) → How this is
   calculated (formula with numbers substituted) → How to measure (chapter 1)
   → Worked example (chapter 2) → numbered depth chapters (from 3) →
   Limitations → FAQ → Related calculators.
4. **Safety:** warnings are `<p role="alert">` above Results where the
   calculator has a guardrail (e.g. Stair). Warnings are preserved in My
   Project items.

## 7. Homepage pattern (Direction A V2 hero + C+ elsewhere)

- Hero: warm `orange-50` panel, two columns on desktop — copy left
  (badge "Free DIY calculators", H1, subhead, two CTAs, trust points),
  custom inline SVG DIY scene right (`HeroIllustration`, decorative,
  `aria-hidden`) with a compact Paint example result strip below it
  (381 ft² / 2.18 gal / 3 gal — the one verified example, labelled
  illustrative; the same numbers reappear once in the demo section).
- "What Are You Working On?": six color-coded category tiles, large icon +
  name + count, no description paragraph.
- "Your Next Project Starts Here": four featured calculators (Paint,
  Concrete, Tile, Gravel — resolved by slug from the registry, no
  popularity claim), each with a one-line purpose and "You get:" line.
- My Project promo panel (warm), "From Measurements to Materials in 3 Easy
  Steps" (numbered, no card chrome), benefits strip (four items, no card
  chrome), Paint demo (inputs/result columns, warm panel), FAQ, closing CTA
  (solid brand-600 panel, white text).
- **Known gap (Day 1 baseline):** the five landscaping calculators (Sand,
  Raised Garden Bed Soil, Sod / Turf, Lawn Seed, Fence) have no homepage
  link; the "New:" line mentions only the Stair Calculator.

## 8. My Project pattern

- H1 + intro; saved items as editable rows (item name is an editable input,
  quantity, room, optional cost); Shopping List view; CSV export button
  (`#project-csv`) with `#project-downloaded` status text.
- **Back up your project** (`<h2>`): "Download Backup (.json)" and
  "Restore from Backup (.json)" buttons; restore shows an import summary
  and requires explicit confirmation; Cancel leaves data unchanged; invalid
  files are rejected with the data untouched. Exact sentence on the page:
  "Saved project data stays in this browser. Download a backup before
  changing browsers, devices or website addresses."
- **Where your data lives** (`<h2>`): explains browser-local storage.
- Empty state: "Nothing saved yet." with guidance to add from a calculator.
- "Clear project" uses a native `confirm()` dialog and clears only on accept.

## 9. Accessibility (non-negotiable)

- Visible keyboard focus everywhere: 2 px `brand-600` outline, 2 px offset
  (`:focus-visible`) on links, buttons, and inputs — not the 1 px
  browser-default outline.
- Skip link, semantic headings (one H1 per page, logical H2/H3), `aria-label`
  on icon-only controls, `role="alert"` for safety warnings and errors.
- `prefers-reduced-motion: reduce` disables smooth scrolling.
- Color is never the only signal (toggle check mark, error text + icon).
- 390 px horizontal overflow = 0 (guarded by tests); mobile nav scrolls
  horizontally rather than wrapping.
- Lighthouse targets: performance / accessibility / best practices ≥ 90,
  SEO ≥ 80 (measured 2026-12-02: Home mobile 99/100/100/100, Paint 100s).

## 10. Technical rules that shape the design

- **Styles must actually load.** `src/styles/global.css` is imported once in
  `Layout.astro`; `tests/styles.spec.ts` asserts a stylesheet loads and
  computed styles apply (a page can pass every functional test while
  shipping unstyled — this is the guard).
- **Never hard-code calculator lists.** Pages, nav, sitemap, category
  listings, and related calculators are generated from
  `src/lib/registry.ts`.
- **All conversion through `src/lib/units.ts`.** Canonical units ft / ft² /
  ft³ / US gal (Stair: inches). No inline conversion in a component.
- **Island props are JSON only** (functions are dropped by Astro
  serialization); resolve function-carrying config client-side from an
  imported module.
- **US English only** in the shipped site; no placeholder copy.
- **No external loads.** Zero external requests in the production artifact;
  diagrams are inline SVG; the only font is the system stack.
- **Fail-closed noindex (ADR-15/17).** Only an explicit production build
  (validated origin + production branch) is indexable; local and preview
  builds carry `noindex, nofollow` on every page.
- **Build modes:** `PUBLIC_BUILD_MODE` is exactly `production` / `preview` /
  `local`; conflicts fail the build instead of picking a winner.

## 11. What good looks like (for future Impeccable passes)

- Stronger visual hierarchy on the homepage; clearer value proposition;
  better calculator discovery (especially the five landscaping calculators);
  improved mobile navigation; featured/high-value calculators visible.
- Calculator-first layout kept; results visually prominent; form controls
  and labels clearer; consistent spacing/typography; mobile usability;
  clear unit selection; accessible error/warning states; simpler flows;
  better worked-example presentation; more useful contextual internal links.
- My Project: clearer backup/restore controls, helpful empty states, better
  shopping-list presentation, clear feedback/confirmation messages,
  improved mobile experience.
- Never at the cost of §9–§10, calculator accuracy, safety warnings, SEO
  content, speed, URL structure, or project data integrity. No whole-site
  redesign for novelty; practical, measurable improvements only.
