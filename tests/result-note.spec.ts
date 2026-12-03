import { expect, test } from "@playwright/test";

/**
 * Result-note honesty (Phase 18, Day 3 audit H2).
 *
 * The default "Package quantities are always rounded up" note must NOT
 * render on pure-measurement pages (Square Footage, Cubic Yard), which have
 * no package quantities. Paint keeps its own primer note (and no default
 * text); Concrete, which rounds ready-mix up to the next quarter cubic
 * yard, keeps the default note.
 */

const DEFAULT_NOTE =
  "Package quantities are always rounded up — you are never told to buy less than you need.";

for (const slug of ["square-footage-calculator", "cubic-yard-calculator"]) {
  test(`${slug}: shows no package-quantities note`, async ({ page }) => {
    await page.goto(`/calculators/${slug}/`);
    await expect(page.locator("[data-hydrated='true']")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Results" })).toBeVisible();
    await expect(page.locator("body")).not.toContainText(DEFAULT_NOTE);
  });
}

test("paint-calculator: keeps its primer note and shows no default note", async ({ page }) => {
  await page.goto("/calculators/paint-calculator/");
  await expect(page.locator("[data-hydrated='true']")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Results" })).toBeVisible();
  await expect(page.locator("body")).toContainText("Primer is not included.");
  await expect(page.locator("body")).not.toContainText(DEFAULT_NOTE);
});

test("concrete-calculator: keeps the default package-quantities note", async ({ page }) => {
  await page.goto("/calculators/concrete-calculator/");
  await expect(page.locator("[data-hydrated='true']")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Results" })).toBeVisible();
  await expect(page.locator("body")).toContainText(DEFAULT_NOTE);
});
