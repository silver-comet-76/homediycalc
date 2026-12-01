import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

/**
 * My Project JSON backup / restore end-to-end (Phase 17C-A):
 * download a backup, restore it on an empty browser (the
 * cross-origin move, simulated here by clearing storage — the
 * two-origin proof lives in the portability evidence script),
 * summary-before-replace, explicit confirm, cancel and invalid
 * files leaving the saved project untouched.
 */

const BACKUP_NAME = "Kitchen remodel 厨房";
const BACKUP_ITEMS = [
  {
    id: "item-paint-1",
    calculatorSlug: "paint-calculator",
    label: "Paint — Living room walls",
    lines: ["2 gallons of paint", "1 roller cover"],
    quantity: 2,
    costUsd: 48.5,
    room: "Living room",
    savedAt: 1700000000000,
  },
  {
    id: "item-primer-1",
    calculatorSlug: "primer-calculator",
    label: "Primer — Living room walls",
    lines: ["2 gallons of primer"],
    quantity: 1,
    costUsd: 30,
    room: "Living room",
    savedAt: 1700000000001,
  },
];

const BACKUP_JSON = JSON.stringify({ version: 2, name: BACKUP_NAME, items: BACKUP_ITEMS });

async function seedProject(page: import("@playwright/test").Page, json: string) {
  await page.goto("/my-project/");
  await page.evaluate((raw) => {
    localStorage.setItem("homediycalc:project:v1", raw);
  }, json);
  await page.reload();
}

async function storedRaw(page: import("@playwright/test").Page) {
  return page.evaluate(() => localStorage.getItem("homediycalc:project:v1"));
}

async function restoreFile(
  page: import("@playwright/test").Page,
  filename: string,
  content: string | Buffer,
) {
  await page.locator("#project-backup-file").setInputFiles({
    name: filename,
    mimeType: "application/json",
    buffer: typeof content === "string" ? Buffer.from(content, "utf-8") : content,
  });
}

test("backup: download JSON, restore it on an empty browser, data matches", async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  await seedProject(page, BACKUP_JSON);
  await expect(page.getByRole("heading", { name: "My Project", exact: true })).toBeVisible();
  await expect(page.locator("input[aria-label='Item name']").nth(0)).toHaveValue(
    "Paint — Living room walls",
  );
  await expect(page.locator("input[aria-label='Item name']").nth(1)).toHaveValue(
    "Primer — Living room walls",
  );

  // The required guidance sentence is visible on the page.
  await expect(
    page.getByText(
      "Saved project data stays in this browser. Download a backup before changing browsers, devices or website addresses.",
    ),
  ).toBeVisible();

  // Download the backup: predictable safe filename, valid JSON,
  // Unicode preserved, quantities and costs intact.
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download Backup (.json)" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^homediycalc-project-backup-\d{8}-\d{6}\.json$/);
  const downloadPath = await download.path();
  expect(downloadPath).not.toBeNull();
  const downloaded = await readFile(downloadPath as string, "utf-8");
  const parsed = JSON.parse(downloaded) as {
    version: number;
    name: string;
    items: typeof BACKUP_ITEMS;
  };
  expect(parsed.version).toBe(2);
  expect(parsed.name).toBe(BACKUP_NAME);
  expect(parsed.items).toEqual(BACKUP_ITEMS);
  await expect(page.getByText("Backup downloaded (2 items).")).toBeVisible();

  // Simulate the new browser / new origin: storage is empty there.
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByText("Nothing saved yet.")).toBeVisible();
  // Restore is offered on the empty state too.
  await expect(page.getByRole("button", { name: "Restore from Backup (.json)" })).toBeVisible();

  // Restore the downloaded file: a summary appears BEFORE anything
  // is replaced, and nothing is written until confirm is clicked.
  await restoreFile(page, download.suggestedFilename(), downloaded);
  await expect(page.locator("#project-backup-confirm")).toBeVisible();
  await expect(page.getByText(/Backup "Kitchen remodel 厨房" contains 2 items/)).toBeVisible();
  await expect(page.getByText(/Your current project is empty/)).toBeVisible();
  // The saved project is still empty while the summary is showing.
  expect(await storedRaw(page)).toBeNull();

  await page.getByRole("button", { name: "Replace project with backup" }).click();
  await expect(
    page.getByText('Restored 2 items from backup "Kitchen remodel 厨房".'),
  ).toBeVisible();
  await expect(page.locator("input[aria-label='Item name']").nth(0)).toHaveValue(
    "Paint — Living room walls",
  );
  await expect(page.locator("input[aria-label='Item name']").nth(1)).toHaveValue(
    "Primer — Living room walls",
  );
  // Restored data matches the original, byte for byte in storage.
  expect(await storedRaw(page)).toBe(
    JSON.stringify({ version: 2, name: BACKUP_NAME, items: BACKUP_ITEMS }),
  );
  await expect(page.getByText("Estimated total: $127.00")).toBeVisible();

  // CSV export still works after a restore (regression).
  const csvPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download CSV" }).click();
  const csvDownload = await csvPromise;
  expect(csvDownload.suggestedFilename()).toBe("homediycalc-project.csv");
  const csvPath = await csvDownload.path();
  const csv = await readFile(csvPath as string, "utf-8");
  expect(csv).toContain("paint-calculator");
  expect(csv).toContain("primer-calculator");
  expect(csv).toContain("127.00");

  expect(consoleErrors).toEqual([]);
});

test("backup: download of an empty project is valid JSON with zero items", async ({ page }) => {
  await page.goto("/my-project/");
  await expect(page.getByText("Nothing saved yet.")).toBeVisible();

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download Backup (.json)" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^homediycalc-project-backup-\d{8}-\d{6}\.json$/);
  const path = await download.path();
  const parsed = JSON.parse(await readFile(path as string, "utf-8")) as {
    version: number;
    items: unknown[];
  };
  expect(parsed.version).toBe(2);
  expect(parsed.items).toEqual([]);
  await expect(page.getByText("Backup downloaded (0 items — nothing saved yet).")).toBeVisible();
});

test("backup: cancel leaves the saved project unchanged", async ({ page }) => {
  await seedProject(page, BACKUP_JSON);
  const before = await storedRaw(page);
  expect(before).not.toBeNull();

  const other = JSON.stringify({
    version: 2,
    name: "Somebody else's project",
    items: [
      {
        id: "item-other-1",
        calculatorSlug: "tile-calculator",
        label: "Tile — Bathroom floor",
        lines: ["40 sq ft of tile"],
        quantity: 1,
        room: "Bathroom",
        savedAt: 1700000000000,
      },
    ],
  });
  await restoreFile(page, "homediycalc-project-backup-20261130-120000.json", other);
  await expect(page.locator("#project-backup-confirm")).toBeVisible();
  await expect(page.getByText(/Backup "Somebody else's project" contains 1 item/)).toBeVisible();
  await expect(page.getByText(/Replace your current project \(2 items\)/)).toBeVisible();

  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.locator("#project-backup-confirm")).toBeHidden();
  await expect(
    page.getByText("Restore cancelled — your saved project was not changed."),
  ).toBeVisible();
  expect(await storedRaw(page)).toBe(before);
  await expect(page.locator("input[aria-label='Item name']").nth(0)).toHaveValue(
    "Paint — Living room walls",
  );
  await expect(page.locator("input[aria-label='Item name']").nth(1)).toHaveValue(
    "Primer — Living room walls",
  );
});

test("backup: invalid, unsupported, and oversized files leave the saved project unchanged", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  await seedProject(page, BACKUP_JSON);
  const before = await storedRaw(page);

  // Malformed JSON.
  await restoreFile(page, "backup.json", "{not json");
  await expect(page.getByText(/not valid JSON/)).toBeVisible();
  await expect(page.getByText(/Your saved project was not changed/)).toBeVisible();
  await expect(page.locator("#project-backup-confirm")).toBeHidden();
  expect(await storedRaw(page)).toBe(before);

  // Unsupported schema version.
  await restoreFile(
    page,
    "backup.json",
    JSON.stringify({ version: 99, name: "Future", items: [] }),
  );
  await expect(page.getByText(/unsupported version/)).toBeVisible();
  expect(await storedRaw(page)).toBe(before);

  // Wrong structure: a valid JSON file that is not a project backup.
  await restoreFile(page, "backup.json", JSON.stringify({ version: 2, items: "nope" }));
  await expect(page.getByText(/not a HomeDIYCalc project backup/)).toBeVisible();
  expect(await storedRaw(page)).toBe(before);

  // Oversized file (over the 5 MB limit).
  const oversized = Buffer.from(
    JSON.stringify({
      version: 2,
      name: "Big",
      items: [{ ...BACKUP_ITEMS[0], label: "x".repeat(5_100_000) }],
    }),
    "utf-8",
  );
  await restoreFile(page, "backup.json", oversized);
  await expect(page.getByText(/too large/)).toBeVisible();
  expect(await storedRaw(page)).toBe(before);

  // The original project still renders, untouched.
  await expect(page.locator("input[aria-label='Item name']").nth(0)).toHaveValue(
    "Paint — Living room walls",
  );
  await expect(page.locator("input[aria-label='Item name']").nth(1)).toHaveValue(
    "Primer — Living room walls",
  );

  expect(consoleErrors).toEqual([]);
});

test("backup: imported script strings render as inert text, never markup", async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  const hostile = JSON.stringify({
    version: 2,
    name: '<img src=x onerror=alert("pwned")>',
    items: [
      {
        id: "item-hostile-1",
        calculatorSlug: "paint-calculator",
        label: '<script>alert("pwned")</script>',
        lines: ["<b>bold</b>"],
        quantity: 1,
        room: "General",
        savedAt: 1700000000000,
      },
    ],
  });
  await seedProject(page, JSON.stringify({ version: 2, name: "My Project", items: [] }));
  await restoreFile(page, "backup.json", hostile);
  await expect(page.locator("#project-backup-confirm")).toBeVisible();
  await page.getByRole("button", { name: "Replace project with backup" }).click();
  await expect(page.getByText(/Restored 1 item from backup/)).toBeVisible();
  // The label is shown in an input value — the script text, not a
  // script element — and no alert or page error fired.
  await expect(page.locator("input[aria-label='Item name']").nth(0)).toHaveValue(
    '<script>alert("pwned")</script>',
  );
  await expect(page.locator("script", { hasText: "pwned" })).toHaveCount(0);
  expect(consoleErrors).toEqual([]);
});

test("QA-17CA-01: a backup downloaded from a saved project with quantity 10001 restores", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  // The app's own edit path permits these values, so a backup made
  // from them must restore.
  const saved = JSON.stringify({
    version: 2,
    name: "Edited project",
    items: [
      {
        id: "item-paint-1",
        calculatorSlug: "paint-calculator",
        label: "x".repeat(201),
        lines: ["2 gallons of paint"],
        quantity: 10001,
        costUsd: 48.5,
        room: "Living room",
        savedAt: 1700000000000,
      },
    ],
  });
  await seedProject(page, saved);
  await expect(page.locator("input[aria-label='Item name']").nth(0)).toHaveValue("x".repeat(201));

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download Backup (.json)" }).click();
  const download = await downloadPromise;
  const downloadPath = await download.path();
  const downloaded = await readFile(downloadPath as string, "utf-8");

  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByText("Nothing saved yet.")).toBeVisible();

  await restoreFile(page, download.suggestedFilename(), downloaded);
  await expect(page.locator("#project-backup-confirm")).toBeVisible();
  await page.getByRole("button", { name: "Replace project with backup" }).click();
  await expect(page.getByText('Restored 1 item from backup "Edited project".')).toBeVisible();
  expect(await storedRaw(page)).toBe(saved);
  expect(consoleErrors).toEqual([]);
});

test("QA-17CA-03: a slow first file cannot overwrite a newer selection", async ({ page }) => {
  // File A reads slowly; file B reads immediately. If the stale
  // read wins, the wrong project is restored.
  await page.addInitScript(() => {
    const origText = File.prototype.text;
    File.prototype.text = async function (this: File) {
      if (this.name === "slow-a.json") {
        await new Promise((resolve) => window.setTimeout(resolve, 600));
      }
      return origText.call(this);
    };
  });

  await seedProject(page, BACKUP_JSON);
  const before = await storedRaw(page);

  const fileA = JSON.stringify({
    version: 2,
    name: "Project A",
    items: [
      {
        id: "item-a-1",
        calculatorSlug: "tile-calculator",
        label: "Tile — Bathroom floor",
        lines: ["40 sq ft of tile"],
        quantity: 1,
        room: "Bathroom",
        savedAt: 1700000000000,
      },
    ],
  });
  const fileB = JSON.stringify({
    version: 2,
    name: "Project B",
    items: [
      {
        id: "item-b-1",
        calculatorSlug: "gravel-calculator",
        label: "Gravel — Driveway",
        lines: ["3 cubic yards of gravel"],
        quantity: 1,
        room: "Driveway",
        savedAt: 1700000000000,
      },
    ],
  });
  await restoreFile(page, "slow-a.json", fileA);
  await restoreFile(page, "fast-b.json", fileB);
  await expect(page.getByText(/Backup "Project B" contains 1 item/)).toBeVisible();
  // File A's slow read completes in the meantime; the summary must
  // still be B's, and confirming must restore B, not A.
  await page.waitForTimeout(1000);
  await expect(page.getByText(/Backup "Project B" contains 1 item/)).toBeVisible();
  await expect(page.getByText(/Backup "Project A"/)).toHaveCount(0);
  await page.getByRole("button", { name: "Replace project with backup" }).click();
  await expect(page.getByText('Restored 1 item from backup "Project B".')).toBeVisible();
  expect(await storedRaw(page)).not.toBe(before);
  const stored = JSON.parse((await storedRaw(page)) as string) as { name: string };
  expect(stored.name).toBe("Project B");
});

test("QA-17CA-03: cancelling while a file read is pending restores nothing", async ({ page }) => {
  await page.addInitScript(() => {
    const origText = File.prototype.text;
    File.prototype.text = async function (this: File) {
      if (this.name === "slow.json") {
        await new Promise((resolve) => window.setTimeout(resolve, 600));
      }
      return origText.call(this);
    };
  });

  await seedProject(page, BACKUP_JSON);
  const before = await storedRaw(page);

  const fileA = JSON.stringify({
    version: 2,
    name: "Slow project A",
    items: [
      {
        id: "item-slow-a-1",
        calculatorSlug: "tile-calculator",
        label: "Tile — Bathroom floor",
        lines: ["40 sq ft of tile"],
        quantity: 1,
        room: "Bathroom",
        savedAt: 1700000000000,
      },
    ],
  });
  const fileB = JSON.stringify({
    version: 2,
    name: "Fast project B",
    items: [
      {
        id: "item-fast-b-1",
        calculatorSlug: "gravel-calculator",
        label: "Gravel — Driveway",
        lines: ["3 cubic yards of gravel"],
        quantity: 1,
        room: "Driveway",
        savedAt: 1700000000000,
      },
    ],
  });
  // File A's read is slow and still in flight when file B's summary
  // appears. Cancelling B must invalidate A's unfinished read too:
  // when A finally completes, no confirmation may appear.
  await restoreFile(page, "slow.json", fileA);
  await restoreFile(page, "fast.json", fileB);
  await expect(page.getByText(/Backup "Fast project B" contains 1 item/)).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.locator("#project-backup-confirm")).toBeHidden();
  await page.waitForTimeout(1000);
  await expect(page.locator("#project-backup-confirm")).toBeHidden();
  await expect(page.getByText(/Backup "Slow project A"/)).toHaveCount(0);
  expect(await storedRaw(page)).toBe(before);
});

test("QA-17CA-03: a project changed after the summary needs a fresh confirmation", async ({
  page,
}) => {
  await seedProject(page, BACKUP_JSON);
  const before = await storedRaw(page);

  const other = JSON.stringify({
    version: 2,
    name: "Somebody else's project",
    items: [
      {
        id: "item-other-1",
        calculatorSlug: "tile-calculator",
        label: "Tile — Bathroom floor",
        lines: ["40 sq ft of tile"],
        quantity: 1,
        room: "Bathroom",
        savedAt: 1700000000000,
      },
    ],
  });
  await restoreFile(page, "homediycalc-project-backup-20261130-120000.json", other);
  await expect(page.locator("#project-backup-confirm")).toBeVisible();
  await expect(page.getByText(/Replace your current project \(2 items\)/)).toBeVisible();

  // Another tab changes the saved project while the summary is shown.
  const changed = JSON.stringify({
    version: 2,
    name: "Changed meanwhile",
    items: [
      {
        id: "item-c-1",
        calculatorSlug: "paint-calculator",
        label: "Paint — One",
        lines: ["1 gallon"],
        quantity: 1,
        room: "General",
        savedAt: 1700000000000,
      },
      {
        id: "item-c-2",
        calculatorSlug: "paint-calculator",
        label: "Paint — Two",
        lines: ["1 gallon"],
        quantity: 1,
        room: "General",
        savedAt: 1700000000001,
      },
      {
        id: "item-c-3",
        calculatorSlug: "paint-calculator",
        label: "Paint — Three",
        lines: ["1 gallon"],
        quantity: 1,
        room: "General",
        savedAt: 1700000000002,
      },
    ],
  });
  await page.evaluate((raw) => {
    localStorage.setItem("homediycalc:project:v1", raw);
  }, changed);

  // First confirm must NOT restore: the summary is refreshed and a
  // fresh confirmation is required instead.
  await page.getByRole("button", { name: "Replace project with backup" }).click();
  await expect(page.getByText(/changed since this backup was prepared/)).toBeVisible();
  await expect(page.getByText(/Replace your current project \(3 items\)/)).toBeVisible();
  expect(await storedRaw(page)).toBe(changed);
  expect(await storedRaw(page)).not.toBe(before);

  // The refreshed confirmation restores on the second click.
  await page.getByRole("button", { name: "Replace project with backup" }).click();
  await expect(
    page.getByText('Restored 1 item from backup "Somebody else\'s project".'),
  ).toBeVisible();
  expect(await storedRaw(page)).toBe(other);
});

test("QA-17CA-03: a valid file followed by an invalid file leaves no stale confirmation", async ({
  page,
}) => {
  await seedProject(page, BACKUP_JSON);
  const before = await storedRaw(page);

  const other = JSON.stringify({
    version: 2,
    name: "Somebody else's project",
    items: [
      {
        id: "item-other-1",
        calculatorSlug: "tile-calculator",
        label: "Tile — Bathroom floor",
        lines: ["40 sq ft of tile"],
        quantity: 1,
        room: "Bathroom",
        savedAt: 1700000000000,
      },
    ],
  });
  await restoreFile(page, "backup.json", other);
  await expect(page.locator("#project-backup-confirm")).toBeVisible();

  await restoreFile(page, "backup.json", "{not json");
  await expect(page.getByText(/not valid JSON/)).toBeVisible();
  await expect(page.locator("#project-backup-confirm")).toBeHidden();
  expect(await storedRaw(page)).toBe(before);
});

test("QA-17CA-02: blocked browser storage shows an error and downloads no false backup", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("Access denied", "SecurityError");
      },
      configurable: true,
    });
  });
  await page.goto("/my-project/");
  await expect(page.getByRole("heading", { name: "My Project", exact: true })).toBeVisible();
  await expect(page.getByText(/browser storage is unavailable/)).toBeVisible();

  // No download may start: there is no readable project to back up.
  const downloadPromise = page.waitForEvent("download", { timeout: 2000 }).catch(() => null);
  await page.getByRole("button", { name: "Download Backup (.json)" }).click();
  expect(await downloadPromise).toBeNull();
  await expect(page.getByText(/browser storage is unavailable/)).toBeVisible();
  expect(consoleErrors).toEqual([]);
});

test("QA-17CA-03: repeated restore clicks restore only once", async ({ page }) => {
  await seedProject(page, BACKUP_JSON);
  const before = await storedRaw(page);

  const other = JSON.stringify({
    version: 2,
    name: "Somebody else's project",
    items: [
      {
        id: "item-other-1",
        calculatorSlug: "tile-calculator",
        label: "Tile — Bathroom floor",
        lines: ["40 sq ft of tile"],
        quantity: 1,
        room: "Bathroom",
        savedAt: 1700000000000,
      },
    ],
  });
  await restoreFile(page, "backup.json", other);
  await expect(page.locator("#project-backup-confirm")).toBeVisible();

  // Two confirm clicks in the same tick: the second must be a
  // no-op, not a second restore.
  await page.evaluate(() => {
    const button = document.getElementById("project-backup-confirm-btn");
    button?.click();
    button?.click();
  });
  await expect(
    page.getByText('Restored 1 item from backup "Somebody else\'s project".'),
  ).toHaveCount(1);
  expect(await storedRaw(page)).toBe(other);
  expect(await storedRaw(page)).not.toBe(before);
});
