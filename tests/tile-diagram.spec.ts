import { expect, test } from "@playwright/test";

/**
 * Phase 18 Day 6: the Tile Calculator shows a labeled SVG tile
 * diagram beside its Room dimensions inputs (Owner decision
 * 2026-12-03: labeled diagrams, not photos; second in the rollout
 * after the Paint pilot). The 390 px zero-overflow guard for the
 * Tile page is covered by the existing preservation spec ("no
 * horizontal overflow at mobile width", all 31 calculators).
 */

const LABELS = ["Length", "Width", "Tile length", "Tile width", "Grout joint width"];

test("tile: diagram renders with all five input labels beside the Room dimensions inputs", async ({
  page,
}) => {
  await page.goto("/calculators/tile-calculator/");
  await expect(page.locator("[data-hydrated='true']")).toBeVisible();
  const diagram = page.getByTestId("tile-diagram");
  await expect(diagram).toBeVisible();
  // Accessible name is the short "Tile layout" (see TileDiagram.tsx):
  // a longer aria-label containing input-label words would break
  // getByLabel("Tile length") in other specs (strict-mode violation).
  await expect(diagram).toHaveAttribute("aria-label", "Tile layout");
  const descText = (await diagram.locator("desc").textContent()) ?? "";
  expect(descText).toContain("tiled floor or wall");
  expect(descText).toContain("grout joint");
  // SVG <text> is checked via textContent (locator text engines are HTML-oriented).
  const svgText = await diagram.evaluate((el) => el.textContent ?? "");
  for (const label of LABELS) {
    expect(svgText, `diagram label "${label}" missing`).toContain(label);
  }
  // The old guide-section area diagram must not appear on the page.
  await expect(page.locator("figure", { hasText: "Area = Length × Width" })).toHaveCount(0);
  // Defaults unchanged: 10 × 10 ft, 12 × 12 in tiles, ⅛ in joint,
  // 10% waste, 10 per box → 108 tiles, 11 boxes.
  await expect(page.getByText("108 tiles").first()).toBeVisible();
  await expect(page.getByText("11 boxes").first()).toBeVisible();
});

test("tile: diagram labels do not overlap each other or the caption", async ({ page }) => {
  // Guard against the Day 4 "Floor plaWindows" class of defect: no
  // two label boxes (or the panel caption) may intersect.
  // boundingBox() is in rendered CSS pixels; all boxes scale
  // together, so the no-intersection check is scale-invariant.
  await page.goto("/calculators/tile-calculator/");
  await expect(page.locator("[data-hydrated='true']")).toBeVisible();
  const diagram = page.getByTestId("tile-diagram");
  const boxes: { name: string; x: number; y: number; width: number; height: number }[] = [];
  for (const label of LABELS) {
    const box = await diagram.locator(`[data-diagram-label="${label}"]`).boundingBox();
    expect(box, `label "${label}" has no bounding box`).not.toBeNull();
    if (box) boxes.push({ name: label, ...box });
  }
  const caption = await diagram.locator("text", { hasText: "Floor or wall" }).boundingBox();
  expect(caption, "caption has no bounding box").not.toBeNull();
  if (caption) boxes.push({ name: "Floor or wall", ...caption });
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

test("tile: focusing a Room dimensions field highlights its diagram label", async ({ page }) => {
  await page.goto("/calculators/tile-calculator/");
  await expect(page.locator("[data-hydrated='true']")).toBeVisible();
  await page.locator("#tile-calculator-dimensions-length").focus();
  await expect(page.locator('[data-diagram-label="Length"]')).toHaveAttribute(
    "data-highlighted",
    "true",
  );
  await page.locator("#tile-calculator-dimensions-joint").focus();
  await expect(page.locator('[data-diagram-label="Grout joint width"]')).toHaveAttribute(
    "data-highlighted",
    "true",
  );
  await expect(page.locator('[data-diagram-label="Length"]')).not.toHaveAttribute(
    "data-highlighted",
    "true",
  );
  // A field with no label in the drawing clears the highlight.
  await page.locator("#tile-calculator-dimensions-waste").focus();
  await expect(page.locator('[data-diagram-label="Grout joint width"]')).not.toHaveAttribute(
    "data-highlighted",
    "true",
  );
});

test("tile: diagram hides in Known area mode and returns in Room dimensions mode", async ({
  page,
}) => {
  await page.goto("/calculators/tile-calculator/");
  await expect(page.locator("[data-hydrated='true']")).toBeVisible();
  await expect(page.getByTestId("tile-diagram")).toBeVisible();
  await page.getByRole("button", { name: "Known area" }).click();
  await expect(page.getByTestId("tile-diagram")).toHaveCount(0);
  await page.getByRole("button", { name: "Room dimensions" }).click();
  await expect(page.getByTestId("tile-diagram")).toBeVisible();
});

test("flooring: area diagram still renders (shared guide diagrams untouched)", async ({ page }) => {
  await page.goto("/calculators/flooring-calculator/");
  const figure = page.locator("figure", { hasText: "Area = Length × Width" });
  await expect(figure).toBeVisible();
});
