import { expect, test } from "@playwright/test";

/**
 * Phase 18 Day 4 pilot: the Paint Calculator shows a labeled SVG room
 * diagram beside its Room dimensions inputs (Owner decision 2026-12-03:
 * labeled diagrams, not photos). The 390 px zero-overflow guard for the
 * Paint page is covered by the existing preservation spec ("no
 * horizontal overflow at mobile width", all 31 calculators).
 */

const LABELS = ["Room length", "Room width", "Wall height", "Doors", "Windows"];

test("paint: room diagram renders with all five input labels beside the Room dimensions inputs", async ({
  page,
}) => {
  await page.goto("/calculators/paint-calculator/");
  await expect(page.locator("[data-hydrated='true']")).toBeVisible();
  const diagram = page.getByTestId("room-diagram");
  await expect(diagram).toBeVisible();
  // Accessible name is the short "Room diagram" (see RoomDiagram.tsx):
  // a longer aria-label containing input-label words broke
  // getByLabel("Room length") in other specs (strict-mode violation).
  await expect(diagram).toHaveAttribute("aria-label", "Room diagram");
  const descText = (await diagram.locator("desc").textContent()) ?? "";
  expect(descText).toContain("Floor plan");
  expect(descText).toContain("wall height");
  // SVG <text> is checked via textContent (locator text engines are HTML-oriented).
  const svgText = await diagram.evaluate((el) => el.textContent ?? "");
  for (const label of LABELS) {
    expect(svgText, `diagram label "${label}" missing`).toContain(label);
  }
  // The old wall diagram must not appear on the page.
  await expect(
    page.locator("figure", { hasText: "Measure each wall's width and height" }),
  ).toHaveCount(0);
  // Defaults unchanged.
  await expect(page.getByText("381 ft²").first()).toBeVisible();
  await expect(page.getByText("2.18 gal").first()).toBeVisible();
  await expect(page.getByText("3 gal").first()).toBeVisible();
});

test("paint: Windows label does not overlap the Floor plan caption", async ({ page }) => {
  // Regression test for the live "Floor plaWindows" overlap (2026-12-04):
  // the Windows label's box used to intersect the caption's box by ~6 px.
  // boundingBox() is in rendered CSS pixels; both boxes scale together,
  // so the no-intersection check is scale-invariant.
  await page.goto("/calculators/paint-calculator/");
  await expect(page.locator("[data-hydrated='true']")).toBeVisible();
  const diagram = page.getByTestId("room-diagram");
  const windows = diagram.locator('[data-diagram-label="Windows"]');
  const caption = diagram.locator("text", { hasText: "Floor plan" });
  await expect(windows).toBeVisible();
  await expect(caption).toBeVisible();
  const wBox = await windows.boundingBox();
  const cBox = await caption.boundingBox();
  expect(wBox, "Windows label has no bounding box").not.toBeNull();
  expect(cBox, "Floor plan caption has no bounding box").not.toBeNull();
  if (wBox && cBox) {
    const overlapX = Math.max(
      0,
      Math.min(cBox.x + cBox.width, wBox.x + wBox.width) - Math.max(cBox.x, wBox.x),
    );
    const overlapY = Math.max(
      0,
      Math.min(cBox.y + cBox.height, wBox.y + wBox.height) - Math.max(cBox.y, wBox.y),
    );
    expect(overlapX * overlapY, "Windows label overlaps the Floor plan caption").toBe(0);
    // The label sits below the caption: at least 1 rendered px of gap.
    expect(wBox.y, "Windows label is not below the Floor plan caption").toBeGreaterThan(
      cBox.y + cBox.height + 1,
    );
  }
});

test("paint: focusing a Room dimensions field highlights its diagram label", async ({ page }) => {
  await page.goto("/calculators/paint-calculator/");
  await expect(page.locator("[data-hydrated='true']")).toBeVisible();
  await page.locator("#paint-calculator-room-length").focus();
  await expect(page.locator('[data-diagram-label="Room length"]')).toHaveAttribute(
    "data-highlighted",
    "true",
  );
  await page.locator("#paint-calculator-room-width").focus();
  await expect(page.locator('[data-diagram-label="Room width"]')).toHaveAttribute(
    "data-highlighted",
    "true",
  );
  await expect(page.locator('[data-diagram-label="Room length"]')).not.toHaveAttribute(
    "data-highlighted",
    "true",
  );
  // A field with no label in the drawing clears the highlight.
  await page.locator("#paint-calculator-room-coats").focus();
  await expect(page.locator('[data-diagram-label="Room length"]')).not.toHaveAttribute(
    "data-highlighted",
    "true",
  );
  await expect(page.locator('[data-diagram-label="Room width"]')).not.toHaveAttribute(
    "data-highlighted",
    "true",
  );
});

test("paint: room diagram hides in Known wall area mode and returns in Room dimensions mode", async ({
  page,
}) => {
  await page.goto("/calculators/paint-calculator/");
  await expect(page.locator("[data-hydrated='true']")).toBeVisible();
  await expect(page.getByTestId("room-diagram")).toBeVisible();
  await page.getByRole("button", { name: "Known wall area" }).click();
  await expect(page.getByTestId("room-diagram")).toHaveCount(0);
  await page.getByRole("button", { name: "Room dimensions" }).click();
  await expect(page.getByTestId("room-diagram")).toBeVisible();
});

test("brick: wall diagram still renders (shared guide diagrams untouched)", async ({ page }) => {
  await page.goto("/calculators/brick-calculator/");
  const figure = page.locator("figure", { hasText: "Measure each wall's width and height" });
  await expect(figure).toBeVisible();
  const figureText = await figure.evaluate((el) => el.textContent ?? "");
  for (const label of ["Width", "Height", "Door", "Wall area"]) {
    expect(figureText, `wall diagram label "${label}" missing`).toContain(label);
  }
});
