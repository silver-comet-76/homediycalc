# PRODUCT.md — HomeDIYCalc

> Recorded 2026-12-03 (Phase 18, Day 1) from the existing codebase,
> `docs/` (PRD, architecture, decisions, SEO strategy), `AGENTS.md`, and the
> Owner-approved Direction C+ UI. This is the project-context file Impeccable
> `init` saves; the Impeccable `document` pass itself is pending the skill
> installation decision (see `~/workspace/phase18/day1-record.md`).

## What HomeDIYCalc is

Free online home-improvement / DIY / construction material calculators.
Position: **"Calculate Materials. Estimate Costs. Build Your Shopping List."**

- **31 calculators** in **6 categories**, all free, no signup, no account,
  no payment, no backend, no database, no paid API, no paid dependency.
- Every calculation runs entirely in the visitor's browser (Astro static
  site + React islands + pure TypeScript formulas). Nothing a visitor enters
  is sent to a server, because there is no server.
- **My Project** is the shopping-list planner: save results from any
  calculator, combine them into one list, edit quantities and prices,
  organise items by room, export CSV, and back up / restore the whole
  project as a local JSON file. Saved data lives only in the visitor's own
  browser (LocalStorage key `homediycalc:project:v1`); it is never uploaded.
- Production: https://homediycalc.pages.dev/ (Cloudflare Pages, Free,
  Direct Upload). Repository: silver-comet-76/homediycalc (public).
  Contact: homediycalc@gmail.com.

## Who it serves

- **Primary:** US homeowners and DIYers planning a project (paint a room,
  pour concrete, lay tile, build a fence, lay sod, estimate gravel/sand).
- **Secondary:** UK, Canada, Australia, New Zealand.
- **Language:** US English throughout the site. Metric units are a feature
  of the tool (toggle on every calculator), not a separate set of pages.
- **Devices:** mobile-first; most visitors arrive on a phone, often standing
  in a store aisle or a half-measured room.

## What visitors need to do

1. Find the right calculator for the job, fast (homepage, categories,
   All Calculators, header search).
2. Enter measurements in imperial or metric, with a waste allowance.
3. See a practical material estimate immediately — results update live as
   inputs change, package quantities always round **up** (never recommend
   buying less than needed).
4. Understand the math ("How this is calculated"), the worked example, and
   the limitations before trusting the number.
5. Save the result to My Project and take one combined shopping list to
   the store.

## The six categories (from `src/lib/registry.ts`)

| Category | Calculators |
|---|---|
| Concrete and Masonry | Concrete, Concrete Slab, Concrete Bags, Brick, Mortar |
| Painting | Paint, Primer |
| Flooring and Tiles | Tile, Flooring, Grout, Ceiling Tile, Tile Adhesive |
| Landscaping | Gravel, Mulch, Paver, Topsoil, Sand, Raised Garden Bed Soil, Sod / Turf, Lawn Seed, Fence |
| Measurement | Square Footage, Cubic Yard, Cubic Feet, Board Foot, Stair |
| Interior and Maintenance | Drywall, Wallpaper, Sealant, Waterproofing, Baseboard |

Featured on the homepage (no popularity ranking — there is no usage data):
Paint, Concrete, Tile, Gravel. Newest: Stair Calculator.

## What must be preserved

- **Calculator accuracy and safety.** Formulas are pure functions with
  unit tests covering the worked examples in `docs/FORMULAS.md`, boundary
  cases, and round-up behaviour. Safety warnings (e.g. Stair) and
  limitations stay visible. Never invent prices, coverage rates, product
  names, test results, traffic numbers, or testimonials; a reference or
  typical value is labelled as such with its source.
- **No accounts, no tracking beyond what the privacy policy discloses.**
  AdSense is disabled; do not enable ad or analytics scripts without an
  Owner decision recorded in `docs/DECISIONS.md`.
- **Server-rendered SEO content.** Headings, how-to text, FAQs, formulas,
  and structured data are rendered at build time so search engines can read
  them without JavaScript. One page, one intent; no doorway pages, no
  near-duplicate keyword-variant pages, no thin tool-only pages.
- **Existing URL structure.** `/calculators/<slug>/`, `/categories/<slug>/`,
  `/my-project/`, legal pages. Every shipped page appears in the sitemap
  (46 URLs). Canonicals are absolute with exactly the approved production
  origin in a production build.
- **Project data integrity.** My Project schema versions 1–2, LocalStorage
  key unchanged, JSON backup/restore stays browser-local, and a backup the
  app generates must always restore.
- **Fast loading.** Static files on Cloudflare Pages, minimal JavaScript
  (islands only). Lighthouse performance target ≥ 90 on calculator pages.

## What we will not do

- No backend, database, login, or registration.
- No placeholder pages or "Coming soon" copy on shipped pages.
- No paid dependencies or paid APIs.
- No claims without evidence ("tested", "verified", "accurate to X%")
  unless the test or measurement actually ran and is recorded.
- No new calculator solely to increase the number of indexed pages.
- No redesign of the whole site for visual novelty; practical, measurable
  improvements within the existing Direction C+ system.

## Business objectives (standing programme, 2026-12-03)

1. More useful calculators and content.
2. Better user experience.
3. Higher organic search visibility.
4. Sustainable traffic growth.
5. Eventual monetization (AdSense only once the final domain is ready and
   policy compliance is verified).
6. Minimal operating cost.
7. Minimal Owner intervention.
