import { expect, test } from "@playwright/test";

/**
 * Phase 18 Day 8: the Concrete Slab Calculator shows a labeled SVG
 * slab diagram beside its Slab inputs (Owner decision 2026-12-03:
 * labeled diagrams, not photos; third in the rollout after the
 * Paint pilot and the Tile diagram). The 390 px zero-overflow guard
 * for the slab page is covered by the existing preservation spec
 * ("no horizontal overflow at mobile width", all 31 calculators).
 */

const LABELS = ["Length", "Width", "Thickness", "Thickened edge depth", "Thickened edge width"];

test("slab: diagram renders with all five input labels beside the Slab inputs", async ({
  page,
}) => {
  await page.goto("/calculators/concrete-slab-calculator/");
  await expect(page.locator("[data-hydrated='true']")).toBeVisible();
  const diagram = page.getByTestId("slab-diagram");
  await expect(diagram).toBeVisible();
  // Accessible name is the short "Slab section" (see SlabDiagram.tsx):
  // a longer aria-label containing input-label words would break
  // getByLabel("Thickness") in other specs (strict-mode violation).
  await expect(diagram).toHaveAttribute("aria-label", "Slab section");
  const descText = (await diagram.locator("desc").textContent()) ?? "";
  expect(descText).toContain("cross-section");
  expect(descText).toContain("thickened edge");
  // SVG <text> is checked via textContent (locator text engines are HTML-oriented).
  const svgText = await diagram.evaluate((el) => el.textContent ?? "");
  for (const label of LABELS) {
    expect(svgText, `diagram label "${label}" missing`).toContain(label);
  }
  // The old guide-section volume diagram must not appear on the page.
  await expect(page.locator("figure", { hasText: "Volume = L × W × Depth" })).toHaveCount(0);
  // Defaults unchanged: 20 × 12 ft, 4 in thick, 10% waste →
  // 2.96 yd³, order 3.5 yd³.
  await expect(page.getByText("2.96 yd³").first()).toBeVisible();
  await expect(page.getByText("3.5 yd³").first()).toBeVisible();
});

test("slab: diagram labels do not overlap each other or the captions", async ({ page }) => {
  // Guard against the Day 4 "Floor plaWindows" class of defect: no
  // two label boxes (or panel captions) may intersect.
  // boundingBox() is in rendered CSS pixels; all boxes scale
  // together, so the no-intersection check is scale-invariant.
  await page.goto("/calculators/concrete-slab-calculator/");
  await expect(page.locator("[data-hydrated='true']")).toBeVisible();
  const diagram = page.getByTestId("slab-diagram");
  const boxes: { name: string; x: number; y: number; width: number; height: number }[] = [];
  for (const label of LABELS) {
    const box = await diagram.locator(`[data-diagram-label="${label}"]`).boundingBox();
    expect(box, `label "${label}" has no bounding box`).not.toBeNull();
    if (box) boxes.push({ name: label, ...box });
  }
  for (const caption of ["Slab from above", "Cross-section"]) {
    const box = await diagram.locator("text", { hasText: caption }).boundingBox();
    expect(box, `caption "${caption}" has no bounding box`).not.toBeNull();
    if (box) boxes.push({ name: caption, ...box });
  }
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i]!;
      const b = boxes[j]!;
      const overlapX = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x));
      const overlapY = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
      expect(overlapX * overlapY, `"${a.name}" overlaps "${b.name}"`).toBe(0);
    }
  }
});

test("slab: focusing a Slab field highlights its diagram label", async ({ page }) => {
  await page.goto("/calculators/concrete-slab-calculator/");
  await expect(page.locator("[data-hydrated='true']")).toBeVisible();
  await page.locator("#concrete-slab-calculator-slab-length").focus();
  await expect(page.locator('[data-diagram-label="Length"]')).toHaveAttribute(
    "data-highlighted",
    "true",
  );
  await page.locator("#concrete-slab-calculator-slab-thickness").focus();
  await expect(page.locator('[data-diagram-label="Thickness"]')).toHaveAttribute(
    "data-highlighted",
    "true",
  );
  await expect(page.locator('[data-diagram-label="Length"]')).not.toHaveAttribute(
    "data-highlighted",
    "true",
  );
  await page.locator("#concrete-slab-calculator-slab-edgeDepth").focus();
  await expect(page.locator('[data-diagram-label="Thickened edge depth"]')).toHaveAttribute(
    "data-highlighted",
    "true",
  );
  // A field with no label in the drawing clears the highlight.
  await page.locator("#concrete-slab-calculator-slab-waste").focus();
  await expect(page.locator('[data-diagram-label="Thickened edge depth"]')).not.toHaveAttribute(
    "data-highlighted",
    "true",
  );
});

test("concrete: volume diagram still renders (shared guide diagrams untouched)", async ({
  page,
}) => {
  await page.goto("/calculators/concrete-calculator/");
  const figure = page.locator("figure", { hasText: "Volume = L × W × Depth" });
  await expect(figure).toBeVisible();
});
