/**
 * Calculator configuration types — the data that drives the shared
 * `GenericCalculator` island.
 *
 * Each P0 calculator is one config object: one or more input modes (e.g.
 * rectangle vs. L-shape), a pure `compute` function per mode that receives
 * canonical values (feet / square feet / cubic feet / US gallons /
 * square feet per gallon) and
 * returns display rows plus a shopping list, and the static page content
 * (how to measure, worked example, limitations, FAQ). The island owns all
 * UI behavior — unit toggle, validation, reset, copy, Add to Project —
 * so the ten calculators behave identically and no calculator re-implements
 * conversion or validation.
 */

import type { ResultRow, UnitSystem } from "./CalculatorInputs";
import type { LinkedText } from "../../lib/linked-text";

/** One block inside a depth section: a paragraph or a table. */
export type DepthBlock =
  { type: "paragraph"; text: LinkedText } | { type: "table"; headers: string[]; rows: string[][] };

/**
 * One "go deeper" section below the calculator on a calculator page
 * (Phase 17B-1 content depth). Headings render as H2s in the order given;
 * paragraphs may carry inline links (LinkedText segments) and bold
 * lead-ins; tables are plain data, no links inside cells.
 */
export interface DepthSection {
  /** Stable anchor id (no spaces). */
  id: string;
  heading: string;
  blocks: DepthBlock[];
  /**
   * Concise verified summary of the chapter (Direction C+, Stage 1).
   * Shown with the heading when the chapter is collapsed; the full
   * blocks stay in the accordion below it. Must condense the chapter's
   * own text — no new claims, and every number in it must also appear
   * in the chapter (enforced by src/calculators/ui-stage1.test.ts).
   * A chapter without a takeaway stays fully expanded.
   */
  takeaway?: string;
}

export type FieldKind =
  "length" | "area" | "volume" | "number" | "count" | "percent" | "price" | "select";

/** Kinds of SVG measurement diagram the shared component can draw. */
export type DiagramKind =
  "area" | "volume" | "wall" | "ceiling" | "joint" | "linear" | "board" | "stair" | "fence";

export type UnitKind = "length" | "area" | "volume" | "coverage";

export interface FieldSpec {
  id: string;
  label: string;
  kind: FieldKind;
  /** Which unit family the field converts in (length/area/volume/coverage). */
  unitKind?: UnitKind;
  /**
   * Canonical unit the formula expects, when it is not the family
   * default (feet / square feet / cubic feet / square feet per gallon).
   * E.g. tile and brick dimensions are entered in inches and the
   * formulas take inches, so those fields set canonicalUnit "in".
   */
  canonicalUnit?: string;
  /** Unit used in the imperial system, e.g. "ft", "in", "ft2", "yd3", "ft2/gal". */
  impUnit?: string;
  /** Unit used in the metric system, e.g. "m", "cm", "m2", "m3", "m2/L". */
  metUnit?: string;
  /** Default value shown in the imperial system. */
  defaultImp: string;
  /** Default value shown in the metric system. */
  defaultMet: string;
  min?: number;
  max?: number;
  /** Hint shown under the field, e.g. a cited reference value. */
  hint?: string;
  /** True when the field may be left empty (optional price / density). */
  optional?: boolean;
  /** True when the user may pick the unit per field (e.g. mixed dimensions). */
  allowUnitSelect?: boolean;
  /** Units offered in the per-field unit picker. */
  unitOptions?: string[];
  /** Options for a "select" field (value is stored as a number). */
  options?: { value: string; label: string }[];
}

/** What a mode's compute function returns for display. */
export interface CalcOutput {
  rows: ResultRow[];
  /** Plain-text shopping list lines (without the header). */
  lines: string[];
  /** Total estimated cost in USD, only when prices were entered. */
  costUsd?: number;
  /**
   * True when costUsd covers only part of the job — e.g. the Brick
   * Calculator's bricks-only figure when the mortar bag count is
   * unknown (ADR-13). A partial cost must never be presented as a
   * total: the UI labels it with costLabel/costDetail, and My Project
   * preserves the flag through save/reload and exports (ADR-16).
   */
  costPartial?: boolean;
  /**
   * Label for the cost row and shopping-list cost line when costUsd
   * covers only part of the job — e.g. "Partial cost (bricks only)".
   * When absent, the cost is shown as the estimated total.
   */
  costLabel?: string;
  /**
   * Detail shown with a partial cost — what it excludes and why,
   * e.g. "Excludes mortar — no bag count for this brick size or joint".
   */
  costDetail?: string;
  /** One-line substitution showing the actual numbers, e.g. "10 × 10 × 0.33 ft = 33.33 ft³". */
  workedLine?: string;
  /** Extra note shown under the results. May carry inline links (LinkedText). */
  note?: string | LinkedText;
  /**
   * Prominent noncompliance warnings shown above the results, e.g. the
   * Stair Calculator's 151 in single-flight limit (2021 IRC R311.7.3).
   * The results still render below the warning: the numbers are a
   * planning estimate, and the warning makes clear they are not a
   * compliant design.
   */
  warnings?: string[];
}

/**
 * Default note shown under the results. It is only true for calculators
 * whose results include package quantities rounded up to whole
 * purchasable units (bags, gallons, sheets, …). Pure-measurement
 * calculators (Square Footage, Cubic Yard, Cubic Feet, Board Foot, Stair)
 * set `hasPackageQuantities: false` on their config, so this note is
 * suppressed for them instead of stating something false (Day 3 audit H2).
 */
export const DEFAULT_RESULT_NOTE =
  "Package quantities are always rounded up — you are never told to buy less than you need.";

/**
 * Resolve the note shown under a calculator's results. A note the
 * calculator's own compute returned (e.g. Paint's primer pointer) always
 * wins; otherwise the default note shows only when the calculator has
 * package quantities, and nothing shows on pure-measurement pages.
 */
export function resolveResultNote(
  config: CalculatorConfig,
  result: CalcOutput,
): string | LinkedText | undefined {
  if (result.note !== undefined) return result.note;
  if (config.hasPackageQuantities === false) return undefined;
  return DEFAULT_RESULT_NOTE;
}

/**
 * The shopping-list cost line for a compute result, or undefined when
 * no cost is shown. A partial cost keeps its own label and says what
 * it excludes, so a copied list never presents a bricks-only figure
 * as a total.
 */
export function costShoppingListLine(output: CalcOutput): string | undefined {
  if (output.costUsd === undefined) return undefined;
  if (output.costLabel !== undefined) {
    const detail = output.costDetail !== undefined ? ` (${output.costDetail})` : "";
    return `${output.costLabel}: $${output.costUsd.toFixed(2)}${detail}`;
  }
  return `Estimated total: $${output.costUsd.toFixed(2)} (only if the prices you entered hold)`;
}

export interface ModeSpec {
  id: string;
  label: string;
  fields: FieldSpec[];
  /**
   * Labeled SVG diagram shown with this mode's inputs, inside the
   * island (Phase 18 Day 4 pilot: the Paint room mode). Unlike
   * `diagram` (rendered once in the "How to measure" guide), an input
   * diagram sits next to the fields, so it follows the active mode
   * and can highlight the field being edited. "room" is the Paint
   * pilot (Day 4), "tile" the Tile rollout (Day 6), "slab" the
   * Concrete Slab rollout (Day 8); each kind gets
   * its own React diagram component — the guide-section diagrams in
   * MeasurementDiagram.astro are a separate system and are not
   * reused here.
   */
  inputDiagram?: "room" | "tile" | "slab";
  /**
   * Pure calculation for this mode. `values` holds canonical numbers
   * (feet / square feet / cubic feet / US gallons / square feet per
   * gallon, or raw numbers for number/count/percent/price fields);
   * `present` lists the field ids the user actually filled in, so
   * optional fields can be told apart from fields left empty.
   * `system` is the active unit system (Phase 16A): a mode that
   * formats lengths in its results (e.g. the Stair Calculator) uses
   * it to present results in the selected system, converting once
   * from canonical values. Modes that ignore it keep their existing
   * output; the argument is optional so existing compute functions
   * (and their tests) keep working unchanged.
   */
  compute: (
    values: Record<string, number>,
    present: Set<string>,
    system?: UnitSystem,
  ) => CalcOutput;
}

export interface FaqItem {
  question: string;
  /** Answer text; may carry inline links (LinkedText). */
  answer: string | LinkedText;
  /**
   * Open this FAQ by default in the compact (C+) accordion layout
   * (QA-17B1-UI-01). Safety-critical answers must be default-visible
   * and must not rely on the user opening an accordion. The first FAQ
   * is always open by default; this flag opens additional ones.
   * Only the Stair nosing FAQ sets it (Stage 1).
   */
  openByDefault?: boolean;
}

/**
 * Read a required canonical value. The island only calls `compute` when
 * every required field validated, so a missing value here is a bug, not
 * user input — throw rather than silently computing with zero.
 */
export function req(values: Record<string, number>, id: string): number {
  const value = values[id];
  if (value === undefined) {
    throw new Error(`Missing required calculator value: ${id}`);
  }
  return value;
}

/** Read an optional canonical value, defaulting to 0 when absent. */
export function opt(values: Record<string, number>, id: string): number {
  return values[id] ?? 0;
}

export interface CalculatorConfig {
  slug: string;
  modes: ModeSpec[];
  defaultMode: string;
  /** SVG measurement diagram kind, rendered by the shared component. */
  diagram?: DiagramKind;
  /**
   * "Common sizes" lookup table, rendered on the calculator page from
   * the calculator's own formula outputs (Phase 14). Rows are display
   * strings generated by running the formula — never hand-calculated.
   * The first column of each row names the standard input; the rest
   * are the computed outputs for that input.
   */
  lookupTable?: {
    headers: string[];
    rows: string[][];
    /** One-sentence note stating the assumptions the table used. May carry inline links. */
    note?: string | LinkedText;
  };
  /** Plain-language formula, shown under "How this is calculated". */
  formula: string;
  /** How-to-measure steps, shown on the page. Steps may carry inline links (LinkedText). */
  howTo: (string | LinkedText)[];
  /** Worked example text, shown on the page. */
  workedExample: string;
  /** Limitations, shown on the page. */
  limitations: (string | LinkedText)[];
  faqs: FaqItem[];
  /**
   * Optional "go deeper" sections (Phase 17B-1), rendered below the
   * worked example and lookup table, in the order given. The interactive
   * calculator stays above the fold; these sections must not push it down.
   */
  depthSections?: DepthSection[];
  /**
   * Direction C+ layout (Phase 17B1-UI). When true, the page renders
   * the compact calculator-first layout: compact TOC row, quick
   * reference under the results, numbered guide chapters, long-chapter
   * accordions, FAQ accordions, compact related list, compact mobile
   * nav. Stage 2 (full rollout) sets it on all 31 calculators; the
   * flag and the original-layout branch are retained so the rollout
   * stays reversible, and removing them is a separate owner decision.
   */
  designCplus?: boolean;
  /**
   * Label of the result row to emphasize (hero-sized) in the C+ layout
   * (QA-17B1-UI corrective round, Result Hero refinement). The emphasis
   * is presentation-only and independent of row order — the first row
   * is not always the most important result. When unset, the first row
   * is emphasized. Must match a row label the calculator actually
   * returns (enforced by src/calculators/ui-stage1.test.ts). Stage 2
   * sets it on all 31 calculators.
   */
  heroResultLabel?: string;
  /**
   * True when this calculator's results include package quantities
   * rounded up to whole purchasable units (bags, gallons, sheets, …).
   * Defaults to true. Pure-measurement calculators (Square Footage,
   * Cubic Yard, Cubic Feet, Board Foot, Stair) set this to false so
   * the default "Package quantities are always rounded up" note is
   * suppressed on their pages, where it would be false (Day 3 audit H2).
   * A calculator's own `result.note` still shows regardless of this flag.
   */
  hasPackageQuantities?: boolean;
}
