/**
 * Centralized calculator registry — the single source of truth for the 31
 * calculators on HomeDIYCalc.
 *
 * Every calculator is registered exactly once here. Home, All Calculators,
 * category pages, the sitemap, breadcrumbs, and "related calculators" are
 * all generated from this registry. Never hard-code a calculator list in a
 * page. Adding a calculator = registry entry + formula module + tests +
 * React island + Astro page (see AGENTS.md).
 *
 * Priority: P0 ships in Phase 2, P1 in Phase 3, P2 in Phase 4. All 31
 * calculators are shipped; the registry records their live URLs and
 * SEO metadata. The Stair Calculator (P0) shipped in Phase 15; the five
 * landscaping calculators (Sand, Raised Bed Soil, Sod, Lawn Seed, Fence)
 * ship in Phase 17.
 */

export type Priority = "P0" | "P1" | "P2";

export type CategorySlug =
  | "concrete-and-masonry"
  | "painting"
  | "flooring-and-tiles"
  | "landscaping"
  | "measurement"
  | "interior-and-maintenance";

export interface CategoryMeta {
  slug: CategorySlug;
  name: string;
  url: string;
  description: string;
  seoTitle: string;
  seoDescription: string;
}

export interface CalculatorMeta {
  slug: string;
  name: string;
  category: CategorySlug;
  priority: Priority;
  /** Live URL: /calculators/<slug>/ — P0 from Phase 2, P1 from Phase 3, P2 from Phase 4. */
  url: string;
  /** Phase in which this calculator ships. */
  phase: 2 | 3 | 4 | 15 | 17;
  seoTitle: string;
  seoDescription: string;
  /** Slugs of related calculators, used for cross-linking. */
  related: string[];
  /** One-sentence plain-language summary of what the calculator does. */
  summary: string;
}

export const CATEGORIES: CategoryMeta[] = [
  {
    slug: "concrete-and-masonry",
    name: "Concrete and Masonry",
    url: "/categories/concrete-and-masonry/",
    description:
      "Concrete, slabs, bricks, bags, and mortar — work out the volume you need and how many bags or bricks to buy.",
    seoTitle: "Free Concrete and Masonry Calculators | HomeDIYCalc",
    seoDescription:
      "Free concrete, slab, brick, concrete bag, and mortar calculators. Work out volumes and bag counts before you buy.",
  },
  {
    slug: "painting",
    name: "Painting",
    url: "/categories/painting/",
    description:
      "Paint and primer — work out how many gallons you need for walls, ceilings, and rooms, coats included.",
    seoTitle: "Free Painting Calculators | HomeDIYCalc",
    seoDescription:
      "Free paint and primer calculators. Work out how many gallons you need for any room, including coats and waste.",
  },
  {
    slug: "flooring-and-tiles",
    name: "Flooring and Tiles",
    url: "/categories/flooring-and-tiles/",
    description:
      "Tile, flooring, grout, and adhesive — work out coverage, boxes, and bags so you order enough the first time.",
    seoTitle: "Free Flooring and Tile Calculators | HomeDIYCalc",
    seoDescription:
      "Free tile, flooring, grout, and tile adhesive calculators. Work out boxes, coverage, and waste before you order.",
  },
  {
    slug: "landscaping",
    name: "Landscaping",
    url: "/categories/landscaping/",
    description:
      "Gravel, mulch, pavers, topsoil, sand, raised beds, sod, lawn seed, and fences — work out cubic yards, weight, and counts for driveways, beds, lawns, and patios.",
    seoTitle: "Free Landscaping Calculators | HomeDIYCalc",
    seoDescription:
      "Free gravel, mulch, paver, topsoil, sand, sod, lawn seed, and fence calculators. Work out cubic yards, tons, and counts for your yard project.",
  },
  {
    slug: "measurement",
    name: "Measurement",
    url: "/categories/measurement/",
    description:
      "Square footage, cubic yards, cubic feet, and board feet — the basic measurements every other calculator builds on.",
    seoTitle: "Free Measurement Calculators | HomeDIYCalc",
    seoDescription:
      "Free square footage, cubic yard, cubic feet, and board foot calculators. Measure any space or volume accurately.",
  },
  {
    slug: "interior-and-maintenance",
    name: "Interior and Maintenance",
    url: "/categories/interior-and-maintenance/",
    description:
      "Drywall, ceiling tiles, wallpaper, sealant, waterproofing, and baseboards — the finishing and upkeep jobs.",
    seoTitle: "Free Interior and Maintenance Calculators | HomeDIYCalc",
    seoDescription:
      "Free drywall, ceiling tile, wallpaper, sealant, waterproofing, and baseboard calculators for interior projects.",
  },
];

export const CALCULATORS: CalculatorMeta[] = [
  // ---- P0 (Phase 2) ----
  {
    slug: "concrete-calculator",
    name: "Concrete Calculator",
    category: "concrete-and-masonry",
    priority: "P0",
    url: "/calculators/concrete-calculator/",
    phase: 2,
    seoTitle: "Concrete Calculator — Yards, Feet & Bags | HomeDIYCalc",
    seoDescription:
      "Calculate how much concrete you need in cubic yards, cubic feet, and bags. Enter length, width, and depth — get an estimated order amount.",
    related: ["concrete-slab-calculator", "concrete-bags-calculator", "cubic-yard-calculator"],
    summary:
      "Works out concrete volume in cubic yards, cubic feet, and bags from length, width, and depth.",
  },
  {
    slug: "square-footage-calculator",
    name: "Square Footage Calculator",
    category: "measurement",
    priority: "P0",
    url: "/calculators/square-footage-calculator/",
    phase: 2,
    seoTitle: "Square Footage Calculator — Room & Floor Area | HomeDIYCalc",
    seoDescription:
      "Calculate the square footage of any room or area. Rectangle, circle, and triangle shapes, in square feet and square meters.",
    related: ["cubic-feet-calculator", "flooring-calculator", "stair-calculator"],
    summary: "Works out the area of a room or space in square feet and square meters.",
  },
  {
    slug: "paint-calculator",
    name: "Paint Calculator",
    category: "painting",
    priority: "P0",
    url: "/calculators/paint-calculator/",
    phase: 2,
    seoTitle: "Paint Calculator — Gallons for Walls & Rooms | HomeDIYCalc",
    seoDescription:
      "Calculate how much paint you need in gallons. Enter wall area and coats — get gallons, quarts, and a shopping list.",
    related: ["primer-calculator", "square-footage-calculator", "wallpaper-calculator"],
    summary:
      "Works out how many gallons of paint a room needs, based on area, coats, and coverage.",
  },
  {
    slug: "gravel-calculator",
    name: "Gravel Calculator",
    category: "landscaping",
    priority: "P0",
    url: "/calculators/gravel-calculator/",
    phase: 2,
    seoTitle: "Gravel Calculator — Cubic Yards & Tons | HomeDIYCalc",
    seoDescription:
      "Calculate how much gravel you need in cubic yards and tons. Enter area and depth — get an order amount for driveways and paths.",
    related: ["cubic-yard-calculator", "sand-calculator", "paver-calculator"],
    summary: "Works out gravel volume in cubic yards and weight in tons from area and depth.",
  },
  {
    slug: "mulch-calculator",
    name: "Mulch Calculator",
    category: "landscaping",
    priority: "P0",
    url: "/calculators/mulch-calculator/",
    phase: 2,
    seoTitle: "Mulch Calculator — Cubic Yards & Bags | HomeDIYCalc",
    seoDescription:
      "Calculate how much mulch you need in cubic yards and bags. Enter bed area and depth — get an estimated amount for your garden.",
    related: ["gravel-calculator", "topsoil-calculator", "square-footage-calculator"],
    summary: "Works out mulch volume in cubic yards and bags from bed area and depth.",
  },
  {
    slug: "concrete-slab-calculator",
    name: "Concrete Slab Calculator",
    category: "concrete-and-masonry",
    priority: "P0",
    url: "/calculators/concrete-slab-calculator/",
    phase: 2,
    seoTitle: "Concrete Slab Calculator — Pad Volume & Bags | HomeDIYCalc",
    seoDescription:
      "Calculate concrete for a slab, patio, or driveway. Enter dimensions and thickness — get cubic yards and bag counts.",
    related: ["concrete-calculator", "concrete-bags-calculator", "gravel-calculator"],
    summary: "Works out concrete volume and bag counts for slabs, patios, and driveways.",
  },
  {
    slug: "cubic-yard-calculator",
    name: "Cubic Yard Calculator",
    category: "measurement",
    priority: "P0",
    url: "/calculators/cubic-yard-calculator/",
    phase: 2,
    seoTitle: "Cubic Yard Calculator — Feet to Yards | HomeDIYCalc",
    seoDescription:
      "Convert cubic feet to cubic yards and back, or calculate volume from dimensions. Free and instant.",
    related: ["cubic-feet-calculator", "concrete-calculator", "gravel-calculator"],
    summary:
      "Converts between cubic feet, cubic yards, and cubic meters, or calculates volume from dimensions.",
  },
  {
    slug: "cubic-feet-calculator",
    name: "Cubic Feet Calculator",
    category: "measurement",
    priority: "P0",
    url: "/calculators/cubic-feet-calculator/",
    phase: 2,
    seoTitle: "Cubic Feet Calculator — Volume from Dimensions | HomeDIYCalc",
    seoDescription:
      "Calculate volume in cubic feet from length, width, and height. Convert to cubic yards and cubic meters too.",
    related: ["cubic-yard-calculator", "square-footage-calculator", "board-foot-calculator"],
    summary:
      "Works out volume in cubic feet from dimensions, with conversion to cubic yards and cubic meters.",
  },
  {
    slug: "tile-calculator",
    name: "Tile Calculator",
    category: "flooring-and-tiles",
    priority: "P0",
    url: "/calculators/tile-calculator/",
    phase: 2,
    seoTitle: "Tile Calculator — Floor & Wall Tiles, Boxes | HomeDIYCalc",
    seoDescription:
      "Calculate how many tiles and boxes you need for a floor or wall. Enter area and tile size — get counts with waste included.",
    related: ["flooring-calculator", "grout-calculator", "tile-adhesive-calculator"],
    summary:
      "Works out tile and box counts from area and tile size, with waste allowance included.",
  },
  {
    slug: "brick-calculator",
    name: "Brick Calculator",
    category: "concrete-and-masonry",
    priority: "P0",
    url: "/calculators/brick-calculator/",
    phase: 2,
    seoTitle: "Brick Calculator — Wall Bricks & Mortar | HomeDIYCalc",
    seoDescription:
      "Calculate how many bricks you need for a wall. Enter wall area and brick size — get a count with mortar joints included.",
    related: ["mortar-calculator", "concrete-calculator", "square-footage-calculator"],
    summary:
      "Works out brick counts for a wall from wall area, brick size, and mortar joint width.",
  },
  // ---- P1 (Phase 3) ----
  {
    slug: "drywall-calculator",
    name: "Drywall Calculator",
    category: "interior-and-maintenance",
    priority: "P1",
    url: "/calculators/drywall-calculator/",
    phase: 3,
    seoTitle: "Drywall Calculator — Sheets, Screws & Mud | HomeDIYCalc",
    seoDescription:
      "Calculate how many drywall (sheetrock / plasterboard) sheets you need for walls and ceilings. Enter area — get sheet counts and joint compound estimates.",
    related: ["primer-calculator", "ceiling-tile-calculator", "paint-calculator"],
    summary:
      "Works out drywall sheet counts for walls and ceilings, plus joint compound and tape estimates.",
  },
  {
    slug: "concrete-bags-calculator",
    name: "Concrete Bags Calculator",
    category: "concrete-and-masonry",
    priority: "P1",
    url: "/calculators/concrete-bags-calculator/",
    phase: 3,
    seoTitle: "Concrete Bags Calculator — 40, 60 & 80 lb Bags | HomeDIYCalc",
    seoDescription:
      "Calculate how many bags of concrete you need. Enter volume — get bag counts for 40, 60, and 80 lb bags.",
    related: ["concrete-calculator", "concrete-slab-calculator", "fence-calculator"],
    summary: "Works out bag counts for 40, 60, and 80 lb concrete bags from a target volume.",
  },
  {
    slug: "flooring-calculator",
    name: "Flooring Calculator",
    category: "flooring-and-tiles",
    priority: "P1",
    url: "/calculators/flooring-calculator/",
    phase: 3,
    seoTitle: "Flooring Calculator — Square Feet, Boxes & Waste | HomeDIYCalc",
    seoDescription:
      "Calculate how many boxes of flooring you need. Enter room area and box coverage — get boxes and planks with waste included.",
    related: ["tile-calculator", "square-footage-calculator", "baseboard-calculator"],
    summary: "Works out flooring box and plank counts from room area and box coverage.",
  },
  {
    slug: "paver-calculator",
    name: "Paver Calculator",
    category: "landscaping",
    priority: "P1",
    url: "/calculators/paver-calculator/",
    phase: 3,
    seoTitle: "Paver Calculator — Patio & Driveway Pavers | HomeDIYCalc",
    seoDescription:
      "Calculate how many pavers you need for a patio or walkway. Enter area and paver size — get counts with waste included.",
    related: ["sand-calculator", "gravel-calculator", "fence-calculator"],
    summary: "Works out paver counts for patios and walkways from area and paver size.",
  },
  {
    slug: "topsoil-calculator",
    name: "Topsoil Calculator",
    category: "landscaping",
    priority: "P1",
    url: "/calculators/topsoil-calculator/",
    phase: 3,
    seoTitle: "Topsoil Calculator — Cubic Yards & Tons | HomeDIYCalc",
    seoDescription:
      "Calculate how much topsoil you need in cubic yards and tons. Enter area and depth — get an order amount for lawns and beds.",
    related: ["raised-bed-soil-calculator", "sod-calculator", "cubic-yard-calculator"],
    summary: "Works out topsoil volume in cubic yards and weight in tons from area and depth.",
  },
  {
    slug: "grout-calculator",
    name: "Grout Calculator",
    category: "flooring-and-tiles",
    priority: "P1",
    url: "/calculators/grout-calculator/",
    phase: 3,
    seoTitle: "Grout Calculator — Tile Grout Coverage | HomeDIYCalc",
    seoDescription:
      "Calculate how much grout you need. Enter tile area, tile size, and joint width — get grout weight and bag counts.",
    related: ["tile-calculator", "tile-adhesive-calculator", "flooring-calculator"],
    summary: "Works out grout weight and bag counts from tile area, tile size, and joint width.",
  },
  {
    slug: "board-foot-calculator",
    name: "Board Foot Calculator",
    category: "measurement",
    priority: "P1",
    url: "/calculators/board-foot-calculator/",
    phase: 3,
    seoTitle: "Board Foot Calculator — Lumber Volume | HomeDIYCalc",
    seoDescription:
      "Calculate board feet for lumber. Enter thickness, width, and length — get board feet and an optional cost estimate.",
    related: ["cubic-feet-calculator", "square-footage-calculator", "stair-calculator"],
    summary: "Works out board feet for lumber from thickness, width, and length.",
  },
  {
    slug: "mortar-calculator",
    name: "Mortar Calculator",
    category: "concrete-and-masonry",
    priority: "P1",
    url: "/calculators/mortar-calculator/",
    phase: 3,
    seoTitle: "Mortar Calculator — Brick & Block Mortar | HomeDIYCalc",
    seoDescription:
      "Calculate how much mortar you need for brick or block walls. Enter wall area — get mortar volume and bag counts.",
    related: ["brick-calculator", "concrete-bags-calculator", "concrete-calculator"],
    summary: "Works out mortar volume and bag counts for brick and block walls.",
  },
  // ---- P2 (Phase 3) ----
  {
    slug: "ceiling-tile-calculator",
    name: "Ceiling Tile Calculator",
    category: "interior-and-maintenance",
    priority: "P2",
    url: "/calculators/ceiling-tile-calculator/",
    phase: 4,
    seoTitle: "Ceiling Tile Calculator — Grid & Tiles | HomeDIYCalc",
    seoDescription:
      "Calculate how many ceiling tiles you need. Enter ceiling area and tile size — get tile and grid counts with waste included.",
    related: ["drywall-calculator", "tile-calculator", "square-footage-calculator"],
    summary: "Works out ceiling tile counts from ceiling area and tile size.",
  },
  {
    slug: "tile-adhesive-calculator",
    name: "Tile Adhesive Calculator",
    category: "flooring-and-tiles",
    priority: "P2",
    url: "/calculators/tile-adhesive-calculator/",
    phase: 4,
    seoTitle: "Tile Adhesive Calculator — Thinset Coverage | HomeDIYCalc",
    seoDescription:
      "Calculate how many bags of tile adhesive (thinset) you need. Enter area and coverage per bag — get bag counts.",
    related: ["tile-calculator", "grout-calculator", "flooring-calculator"],
    summary: "Works out tile adhesive bag counts from area and coverage per bag.",
  },
  {
    slug: "primer-calculator",
    name: "Primer Calculator",
    category: "painting",
    priority: "P2",
    url: "/calculators/primer-calculator/",
    phase: 4,
    seoTitle: "Primer Calculator — Gallons for Drywall & Repaints | HomeDIYCalc",
    seoDescription:
      "Calculate how much primer you need in gallons. Enter area and coats — get gallons with coverage you can adjust.",
    related: ["paint-calculator", "square-footage-calculator", "drywall-calculator"],
    summary: "Works out primer gallons from area, coats, and coverage.",
  },
  {
    slug: "wallpaper-calculator",
    name: "Wallpaper Calculator",
    category: "interior-and-maintenance",
    priority: "P2",
    url: "/calculators/wallpaper-calculator/",
    phase: 4,
    seoTitle: "Wallpaper Calculator — Rolls for Any Room | HomeDIYCalc",
    seoDescription:
      "Calculate how many rolls of wallpaper you need. Enter wall area and roll coverage — get roll counts with pattern repeat.",
    related: ["paint-calculator", "drywall-calculator", "primer-calculator"],
    summary: "Works out wallpaper roll counts from wall area, roll coverage, and pattern repeat.",
  },
  {
    slug: "sealant-calculator",
    name: "Sealant Calculator",
    category: "interior-and-maintenance",
    priority: "P2",
    url: "/calculators/sealant-calculator/",
    phase: 4,
    seoTitle: "Sealant Calculator — Caulk Tubes & Coverage | HomeDIYCalc",
    seoDescription:
      "Calculate how many tubes of sealant you need. Enter joint length and bead size — get tube counts for caulk and sealant.",
    related: ["waterproofing-calculator", "tile-calculator", "baseboard-calculator"],
    summary: "Works out sealant tube counts from joint length and bead size.",
  },
  {
    slug: "waterproofing-calculator",
    name: "Waterproofing Calculator",
    category: "interior-and-maintenance",
    priority: "P2",
    url: "/calculators/waterproofing-calculator/",
    phase: 4,
    seoTitle: "Waterproofing Calculator — Membrane & Coating | HomeDIYCalc",
    seoDescription:
      "Calculate how much waterproofing membrane you need for a shower or bathroom. Enter area and coats — get gallons or liters with coverage you can adjust.",
    related: ["sealant-calculator", "paint-calculator", "tile-calculator"],
    summary: "Works out waterproofing gallons or liters from area, coats, and coverage.",
  },
  {
    slug: "baseboard-calculator",
    name: "Baseboard Calculator",
    category: "interior-and-maintenance",
    priority: "P2",
    url: "/calculators/baseboard-calculator/",
    phase: 4,
    seoTitle: "Baseboard Calculator — Skirting Board Length | HomeDIYCalc",
    seoDescription:
      "Calculate how much baseboard (skirting board) you need. Enter wall length minus openings — get linear feet and piece counts with waste.",
    related: ["flooring-calculator", "drywall-calculator", "sealant-calculator"],
    summary: "Works out baseboard linear feet and piece counts from wall length and openings.",
  },
  // ---- P0 (Phase 15) ----
  {
    slug: "stair-calculator",
    name: "Stair Calculator",
    category: "measurement",
    priority: "P0",
    url: "/calculators/stair-calculator/",
    phase: 15,
    seoTitle: "Stair Calculator — Rise, Run & Stringer Length | HomeDIYCalc",
    seoDescription:
      "Calculate riser height, tread count, total run, and stringer length for a straight staircase — a preliminary planning estimate under 2021 IRC limits.",
    related: ["square-footage-calculator", "board-foot-calculator", "concrete-calculator"],
    summary:
      "Work out riser height, tread count, total run, and stringer length for a straight staircase.",
  },
  // ---- P1 (Phase 17) ----
  {
    slug: "sand-calculator",
    name: "Sand Calculator",
    category: "landscaping",
    priority: "P1",
    url: "/calculators/sand-calculator/",
    phase: 17,
    seoTitle: "Sand Calculator — Cubic Yards, Tons & Bags | HomeDIYCalc",
    seoDescription:
      "Calculate how much sand you need in cubic yards and tons. Enter area and depth — get an order amount for sandboxes, pool bases, and fill.",
    related: ["gravel-calculator", "paver-calculator", "cubic-yard-calculator"],
    summary:
      "Works out sand volume in cubic yards and weight in tons from area and depth, with bag counts.",
  },
  {
    slug: "raised-bed-soil-calculator",
    name: "Raised Garden Bed Soil Calculator",
    category: "landscaping",
    priority: "P1",
    url: "/calculators/raised-bed-soil-calculator/",
    phase: 17,
    seoTitle: "Raised Garden Bed Soil Calculator | HomeDIYCalc",
    seoDescription:
      "Calculate how much soil you need to fill a raised garden bed. Enter inside dimensions and fill depth — get cubic feet, yards, mix parts, and bags.",
    related: ["topsoil-calculator", "mulch-calculator", "sod-calculator"],
    summary:
      "Works out soil volume for raised beds from inside dimensions and fill depth, with mix proportions, settling, and bag counts.",
  },
  {
    slug: "sod-calculator",
    name: "Sod / Turf Calculator",
    category: "landscaping",
    priority: "P1",
    url: "/calculators/sod-calculator/",
    phase: 17,
    seoTitle: "Sod / Turf Calculator — Rolls, Pallets & Area | HomeDIYCalc",
    seoDescription:
      "Calculate how much sod (turf) you need in rolls and pallets. Enter lawn area and roll size — get pieces, pallets, and a partial-pallet flag.",
    related: ["topsoil-calculator", "lawn-seed-calculator", "square-footage-calculator"],
    summary:
      "Works out sod (turf) rolls and pallets from lawn area, with exclusions and a partial-pallet flag.",
  },
  {
    slug: "lawn-seed-calculator",
    name: "Lawn Seed Calculator",
    category: "landscaping",
    priority: "P1",
    url: "/calculators/lawn-seed-calculator/",
    phase: 17,
    seoTitle: "Lawn Seed Calculator — Pounds, Coverage & Bags | HomeDIYCalc",
    seoDescription:
      "Calculate how much grass seed you need. Enter lawn area and your seeding rate — get seed weight and bag counts for new lawns and overseeding.",
    related: ["sod-calculator", "topsoil-calculator", "square-footage-calculator"],
    summary:
      "Works out grass seed weight and bag counts from lawn area and seeding rate, for new lawns and overseeding.",
  },
  {
    slug: "fence-calculator",
    name: "Fence Calculator",
    category: "landscaping",
    priority: "P1",
    url: "/calculators/fence-calculator/",
    phase: 17,
    seoTitle: "Fence Calculator — Posts, Rails, Pickets & Panels | HomeDIYCalc",
    seoDescription:
      "Calculate fence materials — posts, rails, pickets, or panels. Enter run length and spacing — get counts with gates and waste included.",
    related: ["concrete-bags-calculator", "concrete-calculator", "gravel-calculator"],
    summary:
      "Works out fence posts, rails, pickets, or panels from run length and spacing, with gate deductions.",
  },
];

/** Look up a calculator by slug. Returns undefined for unknown slugs. */
export function getCalculator(slug: string): CalculatorMeta | undefined {
  return CALCULATORS.find((calc) => calc.slug === slug);
}

/** Look up a category by slug. Returns undefined for unknown slugs. */
export function getCategory(slug: string): CategoryMeta | undefined {
  return CATEGORIES.find((cat) => cat.slug === slug);
}

/** All calculators in one category, in registry order. */
export function getCalculatorsByCategory(category: CategorySlug): CalculatorMeta[] {
  return CALCULATORS.filter((calc) => calc.category === category);
}

/** All calculators at one priority level. */
export function getCalculatorsByPriority(priority: Priority): CalculatorMeta[] {
  return CALCULATORS.filter((calc) => calc.priority === priority);
}

/** Related calculators for a registry entry, resolved to full entries. */
export function getRelatedCalculators(calc: CalculatorMeta): CalculatorMeta[] {
  return calc.related
    .map((slug) => getCalculator(slug))
    .filter((entry): entry is CalculatorMeta => entry !== undefined);
}
