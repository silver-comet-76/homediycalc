---
name: HomeDIYCalc
description: "Free DIY calculators — Calculate Materials. Estimate Costs. Build Your Shopping List."
colors:
  worksite-orange: "#c2410c"
  accent-orange: "#ea580c"
  link-orange: "#9a3412"
  warm-paper: "#fff7ed"
  warm-cream: "#ffedd5"
  ink: "#0f172a"
  body-ink: "#1e293b"
  label-ink: "#334155"
  muted-ink: "#475569"
  caption-ink: "#64748b"
  input-border: "#cbd5e1"
  hairline: "#e2e8f0"
  soft-grey: "#f1f5f9"
  page-grey: "#f8fafc"
  tile-concrete: "#e7e5e4"
  tile-flooring: "#fef3c7"
  tile-landscaping: "#dcfce7"
  tile-measurement: "#e0f2fe"
  tile-interior: "#ccfbf1"
typography:
  display:
    fontFamily: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.25
  title:
    fontFamily: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: "1rem"
    fontWeight: 700
    lineHeight: 1.4
  body:
    fontFamily: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.25
rounded:
  lg: "8px"
  xl: "12px"
  2xl: "16px"
  3xl: "24px"
  full: "9999px"
spacing:
  container-gutter: "16px"
  card-padding: "20px"
  section-gap: "40px"
  hero-padding: "32px"
components:
  button-primary:
    backgroundColor: "{colors.worksite-orange}"
    textColor: "#ffffff"
    typography: "{typography.label}"
    rounded: "{rounded.lg}"
    padding: "10px 20px"
  button-primary-hover:
    backgroundColor: "{colors.link-orange}"
  button-secondary:
    backgroundColor: "#ffffff"
    textColor: "{colors.body-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.lg}"
    padding: "10px 20px"
  input-field:
    backgroundColor: "#ffffff"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "8px 12px"
  card:
    backgroundColor: "#ffffff"
    rounded: "{rounded.xl}"
    padding: "20px"
  result-panel:
    backgroundColor: "{colors.warm-paper}"
    rounded: "{rounded.xl}"
    padding: "20px"
  faq-item:
    backgroundColor: "#ffffff"
    rounded: "{rounded.xl}"
    padding: "12px 16px"
  toggle-pressed:
    backgroundColor: "{colors.worksite-orange}"
    textColor: "#ffffff"
    typography: "{typography.label}"
    rounded: "{rounded.lg}"
    padding: "6px 12px"
  step-number:
    backgroundColor: "{colors.worksite-orange}"
    textColor: "#ffffff"
    rounded: "{rounded.full}"
    size: "40px"
    height: "40px"
    width: "40px"
---

# Design System: HomeDIYCalc

> Merged 2026-12-03 (Phase 18, Day 1) from the Day 1 design record and the
> shipped codebase (`src/styles/global.css`, `src/components/Layout.astro`,
> `src/pages/index.astro`, `src/pages/calculators/[slug].astro`,
> `src/components/CalculatorShell.astro`,
> `src/components/react/CalculatorInputs.tsx`, `AGENTS.md`) via the
> Impeccable `document` pass in merge mode. Direction C+ is the
> Owner-approved visual direction (Phase 17B1-UI). Later work must follow
> these decisions; changing them needs an ADR in `docs/DECISIONS.md`.
>
> Owner-confirmed in the merge rounds: Creative North Star **"The
> Workbench"** (chosen as the most human-centered — the site is for people
> to use); elevation **flat by default** (shadows only on hover or focus).
> Two wordings are Muse's defaults from the shipped implementation, open to
> Owner revision: the color names "Tape-Measure Orange" and "Warm Paper",
> and the component feel "tactile and confident".
>
> Correction found by the merge scan: the Day 1 record said the calculator's
> headline result is orange and extrabold. It is not — the calculator's
> headline is dark slate, bold, in a warm-tinted panel. The orange extrabold
> number lives only on the homepage Paint demo strip. See Typography and
> Colors.

## Overview

**Creative North Star: "The Workbench"**

HomeDIYCalc is a workbench, not a showroom. A person arrives with
measurements in hand and a project half-planned, and the site hands them the
next thing they need: how much material, what it costs, what goes on the
shopping list. Everything is in its place, nothing is there to impress. The
design is practical, warm, and workmanlike — the orange of a tape measure
and a worksite, slate neutrals on white, type you can read at arm's length
while holding a pencil.

The site is built for humans using it, not for looking at it. Screens
answer "what do I buy, how much, what does it cost" without ceremony, and
every control says what it does before you touch it. There is no marketing
gloss: no excessive gradients, no decorative cards, no unnecessary
animation, no oversized display text.

**Key Characteristics:**
- Practical before pretty — the tool is the page, the content supports it.
- Warm, not loud — one orange accent, used sparingly, on white and slate.
- Honest numbers — results are prominent, prices are never invented, quantities always round up.
- Built to be used with hands busy — large targets, visible focus, clear states.

## Colors

One accent, warm paper, and slate neutrals on white. Orange marks the
action, the answer on the homepage demo, or the way back — never the
calculator's own headline.

### Primary
- **Tape-Measure Orange** (#c2410c): Primary buttons, pressed toggles, step numbers, active nav state, focus rings, and the homepage demo headline number. The one accent; its rarity is the point.
- **Bright Accent Orange** (#ea580c): Icons, check marks, and small accents only.
- **Deep Link Orange** (#9a3412): Links and secondary accents; the primary button's hover state.

### Warm
- **Warm Paper** (#fff7ed): Hero and warm section backgrounds; the result panel's background.
- **Warm Cream** (#ffedd5): Warm section borders.

### Neutral
- **Ink** (#0f172a): Headings and primary text — including the calculator's headline result number.
- **Body Ink** (#1e293b): Body text.
- **Label Ink** (#334155): Labels and result-row labels.
- **Muted Ink** (#475569): Secondary text and result detail lines.
- **Caption Ink** (#64748b): Captions and helper text.
- **Input Border** (#cbd5e1): Input and secondary-button borders.
- **Hairline** (#e2e8f0): Card borders and row dividers.
- **Soft Grey** (#f1f5f9): Category navigation background.
- **Page Grey** (#f8fafc): Footer, category nav, and benefit strip backgrounds.

### Category tints
Homepage category tiles are tinted so each category is recognizable by
color **and** icon, never color alone: Concrete and Masonry stone
(#e7e5e4), Painting warm cream (#ffedd5 — the same token as the warm
section border), Flooring and Tiles amber (#fef3c7), Landscaping green
(#dcfce7), Measurement sky (#e0f2fe), Interior and Maintenance teal
(#ccfbf1). Icons are inline SVG line icons (stroke 1.8), `aria-hidden`.

### Named Rules
**The One Accent Rule.** Burnt orange is the only accent. Everything else is slate on white. Orange marks the action, the answer, or the way back — nowhere else.
**Orange Marks the Action, Not the Answer.** The calculator's headline result is Ink (#0f172a), bold — never orange. The orange extrabold number appears only on the homepage Paint demo strip.

## Typography

**Display Font:** System stack (ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif) — no webfont downloads.
**Body Font:** System stack (same).
**Label/Mono Font:** System stack (same).

**Character:** Plain, sturdy, and fast. The system stack is the typeface; speed is part of the look. Headings are extrabold and tight; body text is regular and roomy; labels are small and semibold so a form reads at a glance.

### Hierarchy
- **Display** (800, 2.25rem, line-height 1.1, tracking -0.025em): Homepage hero H1; 3rem at 640px and up. Calculator pages use 1.875rem, 2.25rem at 640px and up.
- **Headline** (700, 1.5rem, line-height 1.25): H2 section headings; 1.875rem at 640px and up.
- **Title** (700, 1rem, line-height 1.4): H3 headings; 1.125rem at 640px and up. The result panel's title is 1.25rem, bold.
- **Body** (400, 1rem, line-height 1.5): Body copy, 0.875rem–1.125rem in practice; secondary text in Muted Ink; captions 0.75rem in Caption Ink.
- **Label** (600, 0.875rem, line-height 1.25): Form labels, block, above the input. Result-row labels are 1rem, regular, in Label Ink; result values are bold Ink, right-aligned; the hero result row is 1.5rem, bold.

### Named Rules
**The System Stack Rule.** No webfont downloads, ever. The system stack is the typeface; loading speed is part of the design.

## Layout

The container is `max-w-6xl` (72rem) with 16px side gutters, used by header, main, and footer. Page sections sit 40px apart (48px at 640px and up); main content has 32px vertical padding. The header is static (not sticky), white with a bottom border: brand wordmark left (`text-xl font-extrabold tracking-tight`), main nav, then a search form (`ml-auto`, full width on mobile), then a category nav row on Page Grey. Below 640px the main and category navs stay on one horizontally scrollable row instead of wrapping tall. The footer is Page Grey with three columns (brand/tagline, categories, site pages) and a small centered copyright line: "All calculations are estimates — always confirm quantities with your supplier." The skip link ("Skip to main content") is first in the tab order. Calculator pages carry a compact "On this page" strip, internally scrollable, whose labels are the section headings.

## Elevation & Depth

Flat by default. Surfaces sit flat at rest on white; depth comes from tonal layering (Warm Paper panels, Page Grey strips) and hairline borders, not shadows. Cards carry the lightest shadow (`shadow-sm`); featured cards lift to `shadow-md` only on hover. Keyboard focus is a 2px outline, never a shadow. There is no other shadow in the system.

### Shadow Vocabulary
- **Resting card** (`box-shadow: 0 1px 2px 0 rgb(0 0 0 / 0.05)`): All cards, including the result panel.
- **Hovered feature** (`box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)`): Featured calculator cards and category tiles, on hover only.

### Named Rules
**The Flat-By-Default Rule.** Surfaces are flat at rest. Shadows appear only as a response to state (hover, focus) — never as decoration.

## Shapes

Corners are soft and consistent, never sharp, never round for its own sake: controls use 8px radius (buttons, inputs, toggles), cards and FAQ rows 12px, featured cards 16px, hero panels 24px. Step numbers are full circles (9999px). Borders are hairlines in Hairline (#e2e8f0); there is no clipping and no recurring silhouette beyond the rounded rectangle. The form language is rectangular with soft corners throughout.

## Components

Component feel: tactile and confident (Muse's default from the shipped implementation, open to Owner revision) — solid, obvious, made to be pressed.

### Buttons
- **Shape:** 8px radius, semibold 0.875rem text, 10px vertical / 20px horizontal padding.
- **Primary:** Tape-Measure Orange background, white text. The one primary action per view.
- **Hover / Focus:** Deep Link Orange on hover; 2px Tape-Measure Orange outline, 2px offset, on focus-visible.
- **Secondary:** White background, Input Border stroke, Body Ink text; hover deepens the border and warms the background to Page Grey.

### Inputs / Fields
- **Style:** Full width, 8px radius, Input Border stroke, 8px vertical / 12px horizontal padding, Ink text.
- **Focus:** Border turns Tape-Measure Orange with a 2px brand outline.
- **Error / Disabled:** Inline validation errors appear as text with an icon — color is never the only signal.

### Cards / Containers
- **Corner Style:** 12px radius; featured cards 16px.
- **Background:** White; the result panel uses Warm Paper.
- **Shadow Strategy:** Resting `shadow-sm`; featured cards lift to `shadow-md` on hover (see Elevation).
- **Border:** Hairline (#e2e8f0).
- **Internal Padding:** 20px.

### Result Panel
- **Style:** A card on Warm Paper, titled 1.25rem bold Ink.
- **Rows:** Definition-list rows — label left (Label Ink), value right (bold Ink); the hero row is 1.5rem bold Ink; dividers are hairlines. A detail line under a value is 0.875rem regular Muted Ink.
- **Note:** 0.875rem Muted Ink below the rows; a "Copy shopping list" secondary button follows when applicable.

### FAQ Accordions
- **Style:** Compact bordered rows (12px radius, Hairline border, 12px vertical / 16px horizontal padding), not full cards.
- **Behavior:** The question is an `<h3>` inside `<summary>`, inline next to the disclosure marker.

### Depth Details
- **Style:** The takeaway stays visible; the full chapter text is one click away, the `<summary>` in Deep Link Orange, semibold, 0.875rem.

### Guide Chapters
- **Style:** Numbered chapters — the number is a CSS counter on the `<h2>` ("1. ", "2. " … in Tape-Measure Orange); the heading text itself is unchanged so anchors and text content are unaffected.

### Toggle (Imperial / Metric)
- **Style:** 8px radius, 6px vertical / 12px horizontal padding, semibold 0.875rem text.
- **Pressed state:** Tape-Measure Orange background, white text, with a visible non-color marker (`✓` via `::before`) plus `aria-pressed` — never color alone.

### Breadcrumbs
- **Style:** Visible trail Home › Category › Calculator on calculator and category pages, with `BreadcrumbList` JSON-LD.

### Navigation
- **Style:** Main nav links in Body Ink; the active state is Tape-Measure Orange. Category nav sits on a Page Grey row.
- **Mobile treatment:** Below 640px both nav rows scroll horizontally on one line instead of wrapping tall.

## Do's and Don'ts

### Do:
- **Do** keep the calculator first — the tool is the page's main above-fold content and must not wait for visibility.
- **Do** keep the 2px Tape-Measure Orange focus outline with 2px offset on every link, button, and input.
- **Do** use orange only for the action, the answer on the homepage demo, or the way back.
- **Do** pair every color signal with a non-color one (toggle check mark, error text plus icon).
- **Do** keep result numbers prominent and honest — quantities always round up, prices are never invented.
- **Do** keep the system stack and zero external loads; diagrams stay inline SVG.

### Don't:
- **Don't** color the calculator's headline result orange — it is Ink, bold.
- **Don't** add gradients, decorative cards, unnecessary animation, or oversized display text.
- **Don't** lift cards at rest — shadows appear only on hover or focus.
- **Don't** hard-code calculator lists — pages, nav, sitemap, and related calculators are generated from the registry.
- **Don't** claim a calculator is "most popular" without usage data, and don't guarantee quantities.
- **Don't** ship a page whose stylesheet didn't load — the styles test is the guard.

## Calculator Page Pattern (Direction C+)

1. **Calculator first.** The `GenericCalculator` island (`client:load`, `data-hydrated="true"` after hydration) is the first content in `CalculatorShell`; the island is the page's main above-fold content, so it must not wait for visibility. Results update live as inputs change; empty input = no result, not zero.
2. **Form:** Imperial + metric toggle; waste allowance input (per-calculator default, user-editable); coverage / density / yield fields editable with a cited reference value shown next to them; optional price inputs → cost estimate (no price entered = no cost shown, never invent a price); inline validation errors; Reset button; "Add to Project" + copyable shopping-list output.
3. **Content below the tool, server-rendered, in order:** Common sizes (lookup table, directly below the results when present) → How this is calculated (formula with numbers substituted) → How to measure (chapter 1) → Worked example (chapter 2) → numbered depth chapters (from 3) → Limitations → FAQ → Related calculators.
4. **Safety:** warnings are `<p role="alert">` above Results where the calculator has a guardrail (e.g. Stair). Warnings are preserved in My Project items.

## Homepage Pattern (Direction A V2 hero + C+ elsewhere)

- Hero: warm `orange-50` panel, two columns on desktop — copy left (badge "Free DIY calculators", H1, subhead, two CTAs, trust points), custom inline SVG DIY scene right (`HeroIllustration`, decorative, `aria-hidden`) with a compact Paint example result strip below it (381 ft² / 2.18 gal / 3 gal — the one verified example, labelled illustrative; the same numbers reappear once in the demo section).
- "What Are You Working On?": six color-coded category tiles, large icon + name + count, no description paragraph.
- "Your Next Project Starts Here": four featured calculators (Paint, Concrete, Tile, Gravel — resolved by slug from the registry, no popularity claim), each with a one-line purpose and "You get:" line.
- My Project promo panel (warm), "From Measurements to Materials in 3 Easy Steps" (numbered, no card chrome), benefits strip (four items, no card chrome), Paint demo (inputs/result columns, warm panel), FAQ, closing CTA (solid brand-600 panel, white text).
- **Known gap (Day 1 baseline):** the five landscaping calculators (Sand, Raised Garden Bed Soil, Sod / Turf, Lawn Seed, Fence) have no homepage link; the "New:" line mentions only the Stair Calculator.

## My Project Pattern

- H1 + intro; saved items as editable rows (item name is an editable input, quantity, room, optional cost); Shopping List view; CSV export button (`#project-csv`) with `#project-downloaded` status text.
- **Back up your project** (`<h2>`): "Download Backup (.json)" and "Restore from Backup (.json)" buttons; restore shows an import summary and requires explicit confirmation; Cancel leaves data unchanged; invalid files are rejected with the data untouched. Exact sentence on the page: "Saved project data stays in this browser. Download a backup before changing browsers, devices or website addresses."
- **Where your data lives** (`<h2>`): explains browser-local storage.
- Empty state: "Nothing saved yet." with guidance to add from a calculator.
- "Clear project" uses a native `confirm()` dialog and clears only on accept.

## Accessibility (non-negotiable)

- Visible keyboard focus everywhere: 2 px `brand-600` outline, 2 px offset (`:focus-visible`) on links, buttons, and inputs — not the 1 px browser-default outline.
- Skip link, semantic headings (one H1 per page, logical H2/H3), `aria-label` on icon-only controls, `role="alert"` for safety warnings and errors.
- `prefers-reduced-motion: reduce` disables smooth scrolling.
- Color is never the only signal (toggle check mark, error text + icon).
- 390 px horizontal overflow = 0 (guarded by tests); mobile nav scrolls horizontally rather than wrapping.
- Lighthouse targets: performance / accessibility / best practices ≥ 90, SEO ≥ 80 (measured 2026-12-02: Home mobile 99/100/100/100, Paint 100s).

## Technical Rules That Shape the Design

- **Styles must actually load.** `src/styles/global.css` is imported once in `Layout.astro`; `tests/styles.spec.ts` asserts a stylesheet loads and computed styles apply (a page can pass every functional test while shipping unstyled — this is the guard).
- **Never hard-code calculator lists.** Pages, nav, sitemap, category listings, and related calculators are generated from `src/lib/registry.ts`.
- **All conversion through `src/lib/units.ts`.** Canonical units ft / ft² / ft³ / US gal (Stair: inches). No inline conversion in a component.
- **Island props are JSON only** (functions are dropped by Astro serialization); resolve function-carrying config client-side from an imported module.
- **US English only** in the shipped site; no placeholder copy.
- **No external loads.** Zero external requests in the production artifact; diagrams are inline SVG; the only font is the system stack.
- **Fail-closed noindex (ADR-15/17).** Only an explicit production build (validated origin + production branch) is indexable; local and preview builds carry `noindex, nofollow` on every page.
- **Build modes:** `PUBLIC_BUILD_MODE` is exactly `production` / `preview` / `local`; conflicts fail the build instead of picking a winner.

## What Good Looks Like (for future Impeccable passes)

- Stronger visual hierarchy on the homepage; clearer value proposition; better calculator discovery (especially the five landscaping calculators); improved mobile navigation; featured/high-value calculators visible.
- Calculator-first layout kept; results visually prominent; form controls and labels clearer; consistent spacing/typography; mobile usability; clear unit selection; accessible error/warning states; simpler flows; better worked-example presentation; more useful contextual internal links.
- My Project: clearer backup/restore controls, helpful empty states, better shopping-list presentation, clear feedback/confirmation messages, improved mobile experience.
- Never at the cost of the Accessibility or Technical Rules sections above, calculator accuracy, safety warnings, SEO content, speed, URL structure, or project data integrity. No whole-site redesign for novelty; practical, measurable improvements only.
