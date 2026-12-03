import { describe, expect, it } from "vitest";
import { CALCULATOR_CONFIGS } from "../../calculators/index";
import {
  DEFAULT_RESULT_NOTE,
  resolveResultNote,
  type CalcOutput,
  type CalculatorConfig,
} from "./CalculatorConfig";

/**
 * Result-note honesty (Phase 18, Day 3 audit H2).
 *
 * The default "Package quantities are always rounded up" note is only true
 * for calculators whose results include package quantities rounded up to
 * whole purchasable units. Pure-measurement calculators set
 * `hasPackageQuantities: false` and must show no note at all; a calculator's
 * own `result.note` (Paint, Primer, Sand, Raised Bed Soil, Sod) always wins.
 */

const PLAIN_RESULT: CalcOutput = { rows: [], lines: [] };

function mustConfig(slug: string): CalculatorConfig {
  const config = CALCULATOR_CONFIGS[slug];
  if (config === undefined) throw new Error(`Missing calculator config: ${slug}`);
  return config;
}

const SUPPRESSED = [
  "square-footage-calculator",
  "cubic-yard-calculator",
  "cubic-feet-calculator",
  "board-foot-calculator",
  "stair-calculator",
];

describe("resolveResultNote (Day 3 audit H2)", () => {
  it("suppresses the note on exactly the five pure-measurement calculators", () => {
    const suppressed = Object.entries(CALCULATOR_CONFIGS)
      .filter(([, config]) => config.hasPackageQuantities === false)
      .map(([slug]) => slug)
      .sort();
    expect(suppressed).toEqual([...SUPPRESSED].sort());
  });

  it("returns undefined for each suppressed calculator with no custom note", () => {
    for (const slug of SUPPRESSED) {
      const config = mustConfig(slug);
      expect(resolveResultNote(config, PLAIN_RESULT)).toBeUndefined();
    }
  });

  it("returns the default note for every other calculator with no custom note", () => {
    for (const [slug, config] of Object.entries(CALCULATOR_CONFIGS)) {
      if (SUPPRESSED.includes(slug)) continue;
      expect(resolveResultNote(config, PLAIN_RESULT)).toBe(DEFAULT_RESULT_NOTE);
    }
  });

  it("keeps a calculator's own note, even on a suppressed calculator", () => {
    const config = mustConfig("square-footage-calculator");
    const custom: CalcOutput = { ...PLAIN_RESULT, note: "Custom note." };
    expect(resolveResultNote(config, custom)).toBe("Custom note.");
    const paint = mustConfig("paint-calculator");
    expect(resolveResultNote(paint, custom)).toBe("Custom note.");
  });

  it("uses the exact default wording", () => {
    expect(DEFAULT_RESULT_NOTE).toBe(
      "Package quantities are always rounded up — you are never told to buy less than you need.",
    );
  });
});
