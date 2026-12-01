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

test("QA-17CA-R2-01: a read that fails after the availability probe must not produce a false empty backup", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  await seedProject(page, BACKUP_JSON);
  const before = await storedRaw(page);

  // The first getItem call succeeds (the old probe), every later
  // one throws. The old code probed, then read again and got an
  // empty project — and downloaded a "successful" zero-item backup
  // for a project that still had 2 items. The fix reads once.
  await page.evaluate(() => {
    const real = window.localStorage;
    let calls = 0;
    const stub = {
      getItem: (key: string) => {
        calls += 1;
        if (calls > 1) throw new DOMException("Access denied", "SecurityError");
        return real.getItem(key);
      },
      setItem: (key: string, value: string) => real.setItem(key, value),
      removeItem: (key: string) => real.removeItem(key),
      clear: () => real.clear(),
      key: (index: number) => real.key(index),
      get length() {
        return real.length;
      },
    };
    Object.defineProperty(window, "localStorage", { value: stub, configurable: true });
  });

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download Backup (.json)" }).click();
  const download = await downloadPromise;
  const downloadPath = await download.path();
  const downloaded = JSON.parse(await readFile(downloadPath as string, "utf-8")) as {
    items: unknown[];
  };
  // The backup must contain the real project, not an empty one.
  expect(downloaded.items).toHaveLength(2);
  await expect(page.getByText("Backup downloaded (2 items).")).toBeVisible();

  // The stored project is untouched (the fault does not survive a
  // reload, so the stored value can be read back plainly).
  await page.reload();
  expect(await storedRaw(page)).toBe(before);
  expect(consoleErrors).toEqual([]);
});

test("QA-17CA-R2-01: corrupt or unsupported stored data must not produce a false empty backup", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  // Corrupt stored JSON: the old code probed fine, loaded an empty
  // project, and downloaded it as a success.
  await seedProject(page, "{not json");
  await expect(page.getByText("Nothing saved yet.")).toBeVisible();
  const noDownload = page.waitForEvent("download", { timeout: 2000 }).catch(() => null);
  await page.getByRole("button", { name: "Download Backup (.json)" }).click();
  expect(await noDownload).toBeNull();
  await expect(page.getByText(/could not be read/)).toBeVisible();

  // Unsupported stored schema version: same refusal, same reason.
  await seedProject(page, JSON.stringify({ version: 99, name: "Future", items: [] }));
  const noDownload2 = page.waitForEvent("download", { timeout: 2000 }).catch(() => null);
  await page.getByRole("button", { name: "Download Backup (.json)" }).click();
  expect(await noDownload2).toBeNull();
  await expect(page.getByText(/could not be read/)).toBeVisible();
  expect(consoleErrors).toEqual([]);
});

test("QA-17CA-R2-02: a restore whose verification and rollback both fail must not claim the previous project was kept", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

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

  // Storage becomes inaccessible right after the restore write:
  // the write itself succeeds, but every later read and write
  // throws. The old code reported "Your previous project was kept"
  // while the stored data was actually the new project.
  await page.evaluate(() => {
    const real = window.localStorage;
    const KEY = "homediycalc:project:v1";
    let broken = false;
    const fail = () => {
      throw new DOMException("Access denied", "SecurityError");
    };
    const stub = {
      getItem: (key: string) => {
        if (broken) fail();
        return real.getItem(key);
      },
      setItem: (key: string, value: string) => {
        if (broken) fail();
        real.setItem(key, value);
        if (key === KEY) broken = true;
      },
      removeItem: (key: string) => {
        if (broken) fail();
        real.removeItem(key);
      },
      clear: () => real.clear(),
      key: (index: number) => real.key(index),
      get length() {
        return real.length;
      },
    };
    Object.defineProperty(window, "localStorage", { value: stub, configurable: true });
  });

  await page.getByRole("button", { name: "Replace project with backup" }).click();
  await expect(page.getByText(/could not be verified/)).toBeVisible();
  await expect(page.getByText(/previous project was kept/)).toHaveCount(0);
  await expect(page.getByText(/previous project was verified/)).toHaveCount(0);

  // The fault does not survive a reload: the stored data is the
  // NEW project (the write succeeded, the rollback failed) — the
  // message above is truthful about that uncertainty.
  await page.reload();
  expect(await storedRaw(page)).toBe(other);
  expect(await storedRaw(page)).not.toBe(before);
  expect(consoleErrors).toEqual([]);
});

test("QA-17CA-R2-02: a quota failure on the restore write reports the previous project as verified preserved", async ({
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

  await page.evaluate(() => {
    const real = window.localStorage;
    const stub = {
      getItem: (key: string) => real.getItem(key),
      setItem: (_key: string, _value: string) => {
        const error = new Error("Quota exceeded");
        error.name = "QuotaExceededError";
        throw error;
      },
      removeItem: (key: string) => real.removeItem(key),
      clear: () => real.clear(),
      key: (index: number) => real.key(index),
      get length() {
        return real.length;
      },
    };
    Object.defineProperty(window, "localStorage", { value: stub, configurable: true });
  });

  await page.getByRole("button", { name: "Replace project with backup" }).click();
  await expect(page.getByText(/previous project was verified still saved/)).toBeVisible();

  await page.reload();
  expect(await storedRaw(page)).toBe(before);
});

test("QA-17CA-R2-02: storage blocked before confirmation reports that the restore did not happen", async ({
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

  await page.evaluate(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("Access denied", "SecurityError");
      },
      configurable: true,
    });
  });

  await page.getByRole("button", { name: "Replace project with backup" }).click();
  await expect(page.getByText(/Restore did not happen/)).toBeVisible();
  await expect(page.getByText(/nothing was written/)).toBeVisible();
  await expect(page.getByText(/previous project was kept/)).toHaveCount(0);

  await page.reload();
  expect(await storedRaw(page)).toBe(before);
});

test("QA-17CA-R2-03: quantity 1,000,001 and a 10,001-character label export and restore", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  // The finding's exact repro: the app's own edit path permits
  // these values, so a backup made from them must restore.
  const saved = JSON.stringify({
    version: 2,
    name: "Edited project",
    items: [
      {
        id: "item-paint-1",
        calculatorSlug: "paint-calculator",
        label: "x".repeat(10_001),
        lines: ["2 gallons of paint"],
        quantity: 1_000_001,
        costUsd: 48.5,
        room: "Living room",
        savedAt: 1700000000000,
      },
    ],
  });
  await seedProject(page, saved);
  await expect(page.locator("input[aria-label='Item name']").nth(0)).toHaveValue(
    "x".repeat(10_001),
  );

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

test("QA-17CA-R2-03: an oversized project downloads a recovery copy instead of a false failure", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  // Just over the 5 MB restore limit, but inside the browser's
  // ~5.24 MB LocalStorage quota, so the project really is stored.
  const big = JSON.stringify({
    version: 2,
    name: "Big",
    items: [{ ...BACKUP_ITEMS[0], label: "x".repeat(5_050_000) }],
  });
  expect(new TextEncoder().encode(big).length).toBeGreaterThan(5_000_000);
  await seedProject(page, big);
  const before = await storedRaw(page);
  expect(before).toBe(big);

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download Backup (.json)" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^homediycalc-project-recovery-\d{8}-\d{6}\.json$/);
  const downloadPath = await download.path();
  const recovered = await readFile(downloadPath as string, "utf-8");
  // The recovery copy is the complete stored project, byte for byte.
  expect(recovered).toBe(big);
  await expect(page.getByText(/recovery copy/)).toBeVisible();
  await expect(page.getByText(/cannot be restored directly/)).toBeVisible();

  // The guidance never suggests deleting the only copy.
  await expect(page.getByText(/remove some items|split it into smaller projects/)).toHaveCount(0);

  // The saved project is untouched.
  expect(await storedRaw(page)).toBe(before);
  expect(consoleErrors).toEqual([]);
});

test("backup: a version 1 backup restores with migrated defaults", async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  await seedProject(page, JSON.stringify({ version: 2, name: "My Project", items: [] }));
  const v1 = JSON.stringify({
    version: 1,
    items: [
      {
        calculatorSlug: "paint-calculator",
        label: "Paint — Living room walls",
        lines: ["2 gallons of paint"],
        costUsd: 48.5,
        savedAt: 1700000000000,
      },
    ],
  });
  await restoreFile(page, "backup.json", v1);
  await expect(page.locator("#project-backup-confirm")).toBeVisible();
  await expect(page.getByText(/contains 1 item/)).toBeVisible();
  await page.getByRole("button", { name: "Replace project with backup" }).click();
  await expect(page.getByText(/Restored 1 item from backup/)).toBeVisible();
  await expect(page.locator("input[aria-label='Item name']").nth(0)).toHaveValue(
    "Paint — Living room walls",
  );
  // Migrated defaults: quantity 1, room "General", a generated id.
  const stored = JSON.parse((await storedRaw(page)) as string) as {
    items: { quantity: number; room: string; id: string }[];
  };
  expect(stored.items[0]?.quantity).toBe(1);
  expect(stored.items[0]?.room).toBe("General");
  expect(typeof stored.items[0]?.id).toBe("string");
  expect(stored.items[0]?.id.length).toBeGreaterThan(0);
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
