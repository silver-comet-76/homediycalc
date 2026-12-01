// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  PROJECT_BACKUP_MAX_FILE_BYTES,
  PROJECT_SCHEMA_VERSION,
  PROJECT_STORAGE_KEY,
  RestoreSession,
  STAIR_SAFETY_VERSION,
  emptyProject,
  exportProjectBackup,
  loadProject,
  parseProject,
  projectBackupFilename,
  replaceProjectFromBackup,
  saveProject,
  serializeProject,
  trySaveProject,
  updateProjectItem,
  validateProjectBackup,
} from "./project";
import type { ProjectData } from "./project";

/**
 * My Project JSON backup / restore (Phase 17C-A): strict validation of
 * an imported backup file, lossless round-trips, and safe failure
 * modes (invalid files and quota failures never erase the saved
 * project). The page-level flow (summary before replace, explicit
 * confirm, cancel leaves data unchanged) is covered by
 * tests/project-backup.spec.ts.
 */

const PAINT_ITEM = {
  id: "item-paint-1",
  calculatorSlug: "paint-calculator",
  label: "Paint — Living room walls",
  lines: ["2 gallons of paint", "1 roller cover"],
  quantity: 1,
  costUsd: 48.5,
  room: "Living room",
  savedAt: 1_700_000_000_000,
};

const PRIMER_ITEM = {
  id: "item-primer-1",
  calculatorSlug: "primer-calculator",
  label: "Primer — Living room walls",
  lines: ["2 gallons of primer"],
  quantity: 2,
  costUsd: 30,
  room: "Living room",
  savedAt: 1_700_000_000_001,
};

const STAIR_WARNING_TEXT =
  "This rise exceeds the 2021 IRC single-flight limit of 12 ft 7 in (151 in) — a landing is required between floors (R311.7.3).";

function validBackup(project: ProjectData): string {
  return exportProjectBackup(project);
}

describe("backup export", () => {
  it("exports valid JSON with the schema version and the project name", () => {
    const project = emptyProject();
    project.name = "Kitchen remodel";
    project.items.push({ ...PAINT_ITEM });
    const parsed = JSON.parse(exportProjectBackup(project)) as ProjectData;
    expect(parsed.version).toBe(PROJECT_SCHEMA_VERSION);
    expect(parsed.name).toBe("Kitchen remodel");
    expect(parsed.items).toHaveLength(1);
  });

  it("exports an empty project as valid JSON with zero items", () => {
    const parsed = JSON.parse(exportProjectBackup(emptyProject())) as ProjectData;
    expect(parsed.version).toBe(PROJECT_SCHEMA_VERSION);
    expect(parsed.items).toEqual([]);
  });

  it("preserves Unicode project names and labels byte-for-byte", () => {
    const project = emptyProject();
    project.name = "厨房改造 🛠️ — ünïcode";
    project.items.push({
      ...PAINT_ITEM,
      label: "油漆 — 客厅墙面 🎨",
      lines: ["2 加仑油漆", "émoji — ünïcode"],
      room: "客厅",
    });
    const roundTripped = validateProjectBackup(validBackup(project));
    expect(roundTripped.ok).toBe(true);
    if (!roundTripped.ok) return;
    expect(roundTripped.project.name).toBe("厨房改造 🛠️ — ünïcode");
    expect(roundTripped.project.items[0]?.label).toBe("油漆 — 客厅墙面 🎨");
    expect(roundTripped.project.items[0]?.lines).toEqual(["2 加仑油漆", "émoji — ünïcode"]);
    expect(roundTripped.project.items[0]?.room).toBe("客厅");
  });

  it("produces a predictable, safe filename stamped in UTC", () => {
    const name = projectBackupFilename(new Date("2026-11-30T12:34:56Z"));
    expect(name).toBe("homediycalc-project-backup-20261130-123456.json");
    expect(name).toMatch(/^[a-z0-9.-]+\.json$/);
  });
});

describe("backup round-trip preservation", () => {
  it("round-trips multiple calculator entries with quantities and optional costs", () => {
    const project = emptyProject();
    project.name = "Whole house";
    project.items.push(
      { ...PAINT_ITEM },
      { ...PRIMER_ITEM },
      {
        id: "item-gravel-1",
        calculatorSlug: "gravel-calculator",
        label: "Gravel — Driveway",
        lines: ["3 cubic yards of gravel"],
        quantity: 3,
        room: "Driveway",
        savedAt: 1_700_000_000_002,
      },
    );
    const validated = validateProjectBackup(validBackup(project));
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;
    expect(validated.project).toEqual({
      version: PROJECT_SCHEMA_VERSION,
      name: "Whole house",
      items: [PAINT_ITEM, PRIMER_ITEM, project.items[2]],
    });
  });

  it("round-trips partial-cost fields, warnings, and the Stair safety marker", () => {
    const project = emptyProject();
    project.items.push(
      {
        id: "item-brick-1",
        calculatorSlug: "brick-calculator",
        label: "Brick Calculator — Wall",
        lines: ["Bricks: 482"],
        quantity: 1,
        costUsd: 241,
        costPartial: true,
        costLabel: "Partial cost (bricks only)",
        costDetail: "Excludes mortar — no bag count for this brick size or joint",
        room: "General",
        savedAt: 1_700_000_000_002,
      },
      {
        id: "item-stair-1",
        calculatorSlug: "stair-calculator",
        label: "Stair Calculator — Straight staircase",
        lines: ["Risers: 21 at 7.62 in each"],
        quantity: 1,
        warnings: [STAIR_WARNING_TEXT],
        stairSafetyVersion: STAIR_SAFETY_VERSION,
        room: "General",
        savedAt: 1_700_000_000_003,
      },
    );
    const validated = validateProjectBackup(validBackup(project));
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;
    expect(validated.project.items[0]).toEqual(project.items[0]);
    expect(validated.project.items[1]).toEqual(project.items[1]);
  });

  it("restores an empty project (zero items, name kept)", () => {
    const project = emptyProject();
    project.name = "Empty but named";
    const validated = validateProjectBackup(validBackup(project));
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;
    expect(validated.project.items).toEqual([]);
    expect(validated.project.name).toBe("Empty but named");
  });

  it("migrates a version 1 backup instead of dropping it", () => {
    const raw = JSON.stringify({
      version: 1,
      items: [
        {
          calculatorSlug: "paint-calculator",
          label: "Paint — Living room walls",
          lines: ["2 gallons of paint"],
          costUsd: 48.5,
          savedAt: 1_700_000_000_000,
        },
      ],
    });
    const validated = validateProjectBackup(raw);
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;
    expect(validated.project.version).toBe(PROJECT_SCHEMA_VERSION);
    expect(validated.project.items).toHaveLength(1);
    const item = validated.project.items[0]!;
    expect(item.quantity).toBe(1);
    expect(item.room).toBe("General");
    expect(typeof item.id).toBe("string");
    expect(item.costUsd).toBe(48.5);
  });

  it("keeps imported HTML and script strings as inert text, never code", () => {
    const project = emptyProject();
    project.items.push({
      ...PAINT_ITEM,
      label: '<script>alert("xss")</script>',
      lines: ["<img src=x onerror=alert(1)>", "<b>bold</b>"],
    });
    const validated = validateProjectBackup(validBackup(project));
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;
    expect(validated.project.items[0]?.label).toBe('<script>alert("xss")</script>');
    expect(validated.project.items[0]?.lines).toEqual([
      "<img src=x onerror=alert(1)>",
      "<b>bold</b>",
    ]);
  });
});

describe("backup validation rejects bad files", () => {
  it("rejects malformed JSON", () => {
    for (const bad of ["{not json", "", "42", '"just a string"', "null"]) {
      const result = validateProjectBackup(bad);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.length).toBeGreaterThan(0);
    }
  });

  it("rejects unsupported schema versions", () => {
    for (const version of [0, 3, 99, "2", null]) {
      const result = validateProjectBackup(
        JSON.stringify({ version, name: "My Project", items: [] }),
      );
      expect(result.ok).toBe(false);
    }
    // A missing version is unsupported too — never silently empty.
    const missing = validateProjectBackup(JSON.stringify({ name: "My Project", items: [] }));
    expect(missing.ok).toBe(false);
  });

  it("rejects unexpected structures", () => {
    const bad = [
      JSON.stringify([]),
      JSON.stringify({ version: 2, name: "My Project" }),
      JSON.stringify({ version: 2, name: "My Project", items: "not an array" }),
      JSON.stringify({ version: 2, name: "My Project", items: [42] }),
      JSON.stringify({ version: 2, name: "My Project", items: ["not an object"] }),
      JSON.stringify({ version: 2, name: "My Project", items: [null] }),
      JSON.stringify({ version: 2, name: 42, items: [] }),
      JSON.stringify({
        version: 2,
        name: "My Project",
        items: [{ ...PAINT_ITEM, lines: "not an array" }],
      }),
      JSON.stringify({
        version: 2,
        name: "My Project",
        items: [{ ...PAINT_ITEM, calculatorSlug: "" }],
      }),
      JSON.stringify({
        version: 2,
        name: "My Project",
        items: [{ ...PAINT_ITEM, label: "" }],
      }),
    ];
    for (const text of bad) {
      expect(validateProjectBackup(text).ok).toBe(false);
    }
  });

  it("rejects invalid numeric data, including values that parse to Infinity", () => {
    const badItems = [
      { ...PAINT_ITEM, quantity: 0 },
      { ...PAINT_ITEM, quantity: 1.5 },
      { ...PAINT_ITEM, quantity: -2 },
      { ...PAINT_ITEM, quantity: "2" },
      { ...PAINT_ITEM, costUsd: -5 },
      { ...PAINT_ITEM, costUsd: "48.50" },
      { ...PAINT_ITEM, savedAt: "yesterday" },
      { ...PAINT_ITEM, savedAt: -1 },
      { ...PAINT_ITEM, room: 42 },
      { ...PAINT_ITEM, warnings: "not an array" },
      { ...PAINT_ITEM, warnings: [42] },
    ];
    for (const item of badItems) {
      expect(
        validateProjectBackup(JSON.stringify({ version: 2, name: "My Project", items: [item] })).ok,
      ).toBe(false);
    }
    // 1e999 is valid JSON syntax but parses to Infinity in JS.
    const huge = `{"version":2,"name":"My Project","items":[{"id":"x","calculatorSlug":"paint-calculator","label":"Paint","lines":["1 gallon"],"quantity":1,"costUsd":1e999,"room":"General","savedAt":1700000000000}]}`;
    expect(validateProjectBackup(huge).ok).toBe(false);
    const hugeSavedAt = `{"version":2,"name":"My Project","items":[{"id":"x","calculatorSlug":"paint-calculator","label":"Paint","lines":["1 gallon"],"quantity":1,"room":"General","savedAt":1e999}]}`;
    expect(validateProjectBackup(hugeSavedAt).ok).toBe(false);
  });

  it("rejects an oversized file, by measured size and by declared size", () => {
    const big = `{"version":2,"name":"${"x".repeat(40)}","items":[]}`;
    expect(validateProjectBackup(big, PROJECT_BACKUP_MAX_FILE_BYTES + 1).ok).toBe(false);
    const oversized = JSON.stringify({
      version: 2,
      name: "My Project",
      items: [{ ...PAINT_ITEM, label: "x".repeat(PROJECT_BACKUP_MAX_FILE_BYTES) }],
    });
    expect(validateProjectBackup(oversized).ok).toBe(false);
  });

  it("accepts more than 10,000 items when the file is within the size limit (QA-17CA-R2-03)", () => {
    // Item count is bounded by the file size, not by an arbitrary
    // per-count cap: the application can save as many items as fit
    // in browser storage, so the validator must accept them.
    const items = Array.from({ length: 10_001 }, (_, i) => ({
      ...PAINT_ITEM,
      id: `item-${i}`,
    }));
    const text = JSON.stringify({ version: 2, name: "My Project", items });
    expect(new TextEncoder().encode(text).length).toBeLessThan(PROJECT_BACKUP_MAX_FILE_BYTES);
    const result = validateProjectBackup(text);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.project.items).toHaveLength(10_001);
  });

  it("accepts very long fields when the file is within the size limit (QA-17CA-R2-03)", () => {
    // Field lengths are bounded by the file size, not by per-field
    // caps: the edit paths place no upper bound on labels, rooms,
    // names, lines, warnings, or cost notes, so the validator must
    // not reject values the application itself can save.
    const cases = [
      { version: 2, name: "x".repeat(10_001), items: [] },
      {
        version: 2,
        name: "My Project",
        items: [{ ...PAINT_ITEM, label: "x".repeat(10_001) }],
      },
      {
        version: 2,
        name: "My Project",
        items: [{ ...PAINT_ITEM, room: "x".repeat(10_001) }],
      },
      {
        version: 2,
        name: "My Project",
        items: [{ ...PAINT_ITEM, lines: ["x".repeat(10_001)] }],
      },
      {
        version: 2,
        name: "My Project",
        items: [{ ...PAINT_ITEM, warnings: ["x".repeat(10_001)] }],
      },
      {
        version: 2,
        name: "My Project",
        items: [
          {
            ...PAINT_ITEM,
            costPartial: true,
            costLabel: "x".repeat(10_001),
          },
        ],
      },
    ];
    for (const doc of cases) {
      const result = validateProjectBackup(JSON.stringify(doc));
      expect(result.ok).toBe(true);
    }
  });

  it("rejects a file whose item list is fine except for one malformed item", () => {
    const result = validateProjectBackup(
      JSON.stringify({
        version: 2,
        name: "My Project",
        items: [{ ...PAINT_ITEM }, { calculatorSlug: "broken" }],
      }),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("Item 2");
  });
});

describe("backup validation handles malicious keys safely", () => {
  it("drops __proto__, constructor, and prototype keys without polluting Object.prototype", () => {
    const raw = JSON.stringify({
      version: 2,
      name: "My Project",
      items: [
        {
          ...PAINT_ITEM,
          __proto__: { polluted: true },
          constructor: { polluted: true },
        },
      ],
      __proto__: { polluted: true },
    });
    const validated = validateProjectBackup(raw);
    expect(validated.ok).toBe(true);
    expect((Object.prototype as unknown as { polluted?: unknown }).polluted).toBeUndefined();
    expect(({} as unknown as { polluted?: unknown }).polluted).toBeUndefined();
    if (!validated.ok) return;
    expect(Object.keys(validated.project.items[0]!)).not.toContain("__proto__");
    expect(Object.keys(validated.project)).not.toContain("__proto__");
    // The item itself is intact.
    expect(validated.project.items[0]?.label).toBe(PAINT_ITEM.label);
  });

  it("drops unknown fields instead of copying them onto the restored project", () => {
    const validated = validateProjectBackup(
      JSON.stringify({
        version: 2,
        name: "My Project",
        items: [{ ...PAINT_ITEM, evil: "payload", onclick: "alert(1)" }],
        admin: true,
        redirect: "https://example.com",
      }),
    );
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;
    expect(validated.project).not.toHaveProperty("admin");
    expect(validated.project).not.toHaveProperty("redirect");
    expect(validated.project.items[0]).not.toHaveProperty("evil");
    expect(validated.project.items[0]).not.toHaveProperty("onclick");
  });

  it("drops an unknown Stair safety marker instead of trusting it", () => {
    const validated = validateProjectBackup(
      JSON.stringify({
        version: 2,
        name: "My Project",
        items: [{ ...PAINT_ITEM, stairSafetyVersion: 99 }],
      }),
    );
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;
    expect(validated.project.items[0]?.stairSafetyVersion).toBeUndefined();
  });

  it("gives duplicate ids fresh ids so every restored item stays addressable", () => {
    const validated = validateProjectBackup(
      JSON.stringify({
        version: 2,
        name: "My Project",
        items: [{ ...PAINT_ITEM }, { ...PRIMER_ITEM, id: PAINT_ITEM.id }],
      }),
    );
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;
    const ids = validated.project.items.map((item) => item.id);
    expect(new Set(ids).size).toBe(2);
    expect(ids[0]).toBe(PAINT_ITEM.id);
    expect(ids[1]).not.toBe(PAINT_ITEM.id);
  });
});

describe("backup restore through LocalStorage", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it("saves a validated backup and reloads it identical", () => {
    const project = emptyProject();
    project.name = "Restored 厨房";
    project.items.push({ ...PAINT_ITEM }, { ...PRIMER_ITEM });
    const validated = validateProjectBackup(validBackup(project));
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;
    expect(replaceProjectFromBackup(validated.project)).toEqual({
      status: "restored",
      reason: "ok",
    });
    expect(loadProject()).toEqual(validated.project);
    expect(JSON.parse(localStorage.getItem(PROJECT_STORAGE_KEY) as string)).toEqual(
      JSON.parse(serializeProject(validated.project)),
    );
  });

  it("replacing with an empty backup clears the items but keeps the name", () => {
    localStorage.setItem(
      PROJECT_STORAGE_KEY,
      JSON.stringify({ version: 2, name: "Old", items: [PAINT_ITEM] }),
    );
    const validated = validateProjectBackup(
      JSON.stringify({ version: 2, name: "Fresh start", items: [] }),
    );
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;
    expect(replaceProjectFromBackup(validated.project)).toEqual({
      status: "restored",
      reason: "ok",
    });
    expect(loadProject().items).toEqual([]);
    expect(loadProject().name).toBe("Fresh start");
  });

  it("a quota failure leaves the previous project intact", () => {
    const previous = JSON.stringify({ version: 2, name: "Keep me", items: [PAINT_ITEM] });
    localStorage.setItem(PROJECT_STORAGE_KEY, previous);
    // jsdom exposes localStorage as a getter-only window property, so
    // the throwing stub is installed with defineProperty (and the
    // stub delegates its reads to the real store it captured first).
    const real = globalThis.localStorage;
    const throwing = {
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
    Object.defineProperty(globalThis, "localStorage", {
      value: throwing,
      configurable: true,
      writable: true,
    });
    try {
      expect(trySaveProject(emptyProject())).toBe(false);
      const validated = validateProjectBackup(
        JSON.stringify({ version: 2, name: "New", items: [PRIMER_ITEM] }),
      );
      expect(validated.ok).toBe(true);
      if (!validated.ok) return;
      // The write failed, and the previous project was verified
      // still in place afterwards — not merely assumed kept.
      expect(replaceProjectFromBackup(validated.project)).toEqual({
        status: "failed-preserved",
        reason: "write-failed",
      });
    } finally {
      Object.defineProperty(globalThis, "localStorage", {
        value: real,
        configurable: true,
        writable: true,
      });
    }
    // The previous project is still there, byte for byte.
    expect(localStorage.getItem(PROJECT_STORAGE_KEY)).toBe(previous);
    expect(loadProject().name).toBe("Keep me");
  });

  it("returns false when localStorage is unavailable, without throwing", () => {
    const real = globalThis.localStorage;
    Object.defineProperty(globalThis, "localStorage", {
      value: undefined,
      configurable: true,
      writable: true,
    });
    try {
      expect(trySaveProject(emptyProject())).toBe(false);
      expect(replaceProjectFromBackup(emptyProject())).toEqual({
        status: "not-restored",
        reason: "storage-unavailable",
      });
      // Pure validation and export still work without storage.
      expect(validateProjectBackup(validBackup(emptyProject())).ok).toBe(true);
      expect(() => exportProjectBackup(emptyProject())).not.toThrow();
    } finally {
      Object.defineProperty(globalThis, "localStorage", {
        value: real,
        configurable: true,
        writable: true,
      });
    }
  });
});

describe("QA-17CA-01 — a backup generated by the app itself must restore", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  function seedOneItem() {
    const project = emptyProject();
    project.items.push({ ...PAINT_ITEM });
    localStorage.setItem(PROJECT_STORAGE_KEY, serializeProject(project));
    return PAINT_ITEM.id;
  }

  it("repro 1: quantity 10001 set through updateProjectItem exports and restores", () => {
    const id = seedOneItem();
    const updated = updateProjectItem(id, { quantity: 10001 });
    expect(updated.items[0]?.quantity).toBe(10001);
    const exported = exportProjectBackup(loadProject());
    const validated = validateProjectBackup(exported);
    expect(validated.ok).toBe(true);
  });

  it("repro 2: a 201-character label set through updateProjectItem exports and restores", () => {
    const id = seedOneItem();
    const label = "x".repeat(201);
    const updated = updateProjectItem(id, { label });
    expect(updated.items[0]?.label).toBe(label);
    const validated = validateProjectBackup(exportProjectBackup(loadProject()));
    expect(validated.ok).toBe(true);
  });

  it("501 valid saved items export and restore", () => {
    const project = emptyProject();
    project.name = "Big project";
    project.items.push(
      ...Array.from({ length: 501 }, (_, i) => ({
        ...PAINT_ITEM,
        id: `item-${i}`,
        label: `Paint — Room ${i}`,
      })),
    );
    // The stored form itself accepts all 501 items.
    expect(parseProject(serializeProject(project)).items).toHaveLength(501);
    const validated = validateProjectBackup(exportProjectBackup(project));
    expect(validated.ok).toBe(true);
  });

  it("a room name over 80 characters set through updateProjectItem exports and restores", () => {
    const id = seedOneItem();
    const room = "x".repeat(120);
    const updated = updateProjectItem(id, { room });
    expect(updated.items[0]?.room).toBe(room);
    const validated = validateProjectBackup(exportProjectBackup(loadProject()));
    expect(validated.ok).toBe(true);
  });

  it("a price above the old import limit set through updateProjectItem exports and restores", () => {
    const id = seedOneItem();
    const updated = updateProjectItem(id, { costUsd: 2_000_000_000 });
    expect(updated.items[0]?.costUsd).toBe(2_000_000_000);
    const validated = validateProjectBackup(exportProjectBackup(loadProject()));
    expect(validated.ok).toBe(true);
  });

  it("a version 1 project with a 201-character label restores", () => {
    const raw = JSON.stringify({
      version: 1,
      items: [
        {
          calculatorSlug: "paint-calculator",
          label: "x".repeat(201),
          lines: ["2 gallons of paint"],
          savedAt: 1_700_000_000_000,
        },
      ],
    });
    expect(parseProject(raw).items).toHaveLength(1);
    const validated = validateProjectBackup(raw);
    expect(validated.ok).toBe(true);
  });

  it("a large project approaching storage capacity exports and restores", () => {
    const line = "x".repeat(1000);
    const project = emptyProject();
    project.items.push(
      ...Array.from({ length: 2000 }, (_, i) => ({
        ...PAINT_ITEM,
        id: `item-big-${i}`,
        label: `Paint — Room ${i}`,
        lines: [line, line],
      })),
    );
    const exported = exportProjectBackup(project);
    const bytes = new TextEncoder().encode(exported).length;
    // Larger than the old 1 MB cap, within the new capacity-sized cap.
    expect(bytes).toBeGreaterThan(1_000_000);
    expect(bytes).toBeLessThan(PROJECT_BACKUP_MAX_FILE_BYTES);
    // The stored form itself accepts it.
    expect(parseProject(exported).items).toHaveLength(2000);
    const validated = validateProjectBackup(exported);
    expect(validated.ok).toBe(true);
    if (validated.ok) expect(validated.project).toEqual(project);
  });

  it("Unicode content is measured in bytes, not characters, at the size boundary", () => {
    // Multibyte labels: ~2.2 MB of UTF-8 bytes, every field well
    // inside the per-field limits, so only the byte-size rule can
    // decide this file.
    const unit = "油漆 — 客厅墙面 🎨";
    const project = emptyProject();
    project.items.push(
      ...Array.from({ length: 300 }, (_, i) => ({
        ...PAINT_ITEM,
        id: `item-uni-${i}`,
        label: unit.repeat(200),
        lines: [unit.repeat(100)],
      })),
    );
    const exported = exportProjectBackup(project);
    const bytes = new TextEncoder().encode(exported).length;
    expect(bytes).toBeGreaterThan(1_000_000);
    expect(bytes).toBeLessThan(PROJECT_BACKUP_MAX_FILE_BYTES);
    const validated = validateProjectBackup(exported);
    expect(validated.ok).toBe(true);
  });

  it("a backup of exactly the maximum byte size validates; one byte over does not", () => {
    // Build a document of an exact byte size by padding the first
    // item's ASCII label (1 char = 1 byte, so the count is exact).
    // Lengths are tracked arithmetically (all ASCII) instead of
    // re-encoding the growing document on every step.
    function buildOfByteLength(target: number): string {
      const line = "x".repeat(9000);
      const itemJson = (id: string, label: string) =>
        JSON.stringify({ ...PAINT_ITEM, id, label, lines: [line] });
      const prefix = '{"version":2,"name":"Boundary","items":[';
      const suffix = "]}";
      let itemsJson = "";
      let n = 0;
      while (true) {
        const next = itemJson(`item-b-${n}`, `Item ${n}`);
        const sep = n === 0 ? "" : ",";
        const total = prefix.length + itemsJson.length + sep.length + next.length + suffix.length;
        if (total > target) break;
        itemsJson += sep + next;
        n += 1;
      }
      const current = prefix.length + itemsJson.length + suffix.length;
      const pad = target - current;
      expect(pad).toBeGreaterThanOrEqual(0);
      expect(pad).toBeLessThan(10_000);
      const doc = JSON.parse(prefix + itemsJson + suffix) as {
        version: number;
        name: string;
        items: (typeof PAINT_ITEM)[];
      };
      const first = doc.items[0]!;
      first.label = `Item 0${"x".repeat(pad)}`;
      const out = JSON.stringify(doc);
      expect(new TextEncoder().encode(out).length).toBe(target);
      return out;
    }
    const exact = buildOfByteLength(PROJECT_BACKUP_MAX_FILE_BYTES);
    expect(validateProjectBackup(exact).ok).toBe(true);
    const oneOver = buildOfByteLength(PROJECT_BACKUP_MAX_FILE_BYTES + 1);
    const over = validateProjectBackup(oneOver);
    expect(over.ok).toBe(false);
    if (!over.ok) expect(over.error).toMatch(/too large/);
  });

  it("a complete round-trip is exactly equal, including ids and saved dates", () => {
    const project = emptyProject();
    project.name = "Round-trip 厨房";
    project.items.push(
      { ...PAINT_ITEM },
      {
        // Keys in canonical order (as validateProjectBackup builds
        // them), so the serialized forms compare byte for byte.
        id: "item-primer-1",
        calculatorSlug: "primer-calculator",
        label: "Primer — Living room walls",
        lines: ["2 gallons of primer"],
        quantity: 2,
        costUsd: 30,
        costPartial: true,
        costLabel: "Partial cost (primer only)",
        costDetail: "Excludes topcoat",
        room: "Living room",
        savedAt: 1_700_000_000_001,
      },
    );
    const validated = validateProjectBackup(exportProjectBackup(project));
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;
    expect(validated.project).toEqual(project);
    expect(serializeProject(validated.project)).toBe(serializeProject(project));
  });
});

describe("QA-17CA-R2-03 — the validator accepts every value the application can save", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  function seedOneItem() {
    const project = emptyProject();
    project.items.push({ ...PAINT_ITEM });
    localStorage.setItem(PROJECT_STORAGE_KEY, serializeProject(project));
    return PAINT_ITEM.id;
  }

  it("repro: quantity 1,000,001 and a 10,001-character label set through updateProjectItem export and restore", () => {
    const id = seedOneItem();
    const label = "x".repeat(10_001);
    const updated = updateProjectItem(id, { quantity: 1_000_001, label });
    expect(updated.items[0]?.quantity).toBe(1_000_001);
    expect(updated.items[0]?.label).toBe(label);
    const exported = exportProjectBackup(loadProject());
    const validated = validateProjectBackup(exported);
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;
    expect(validated.project.items[0]?.quantity).toBe(1_000_001);
    expect(validated.project.items[0]?.label).toBe(label);
    expect(serializeProject(validated.project)).toBe(serializeProject(loadProject()));
  });

  it("a unit cost above Number.MAX_SAFE_INTEGER set through updateProjectItem exports and restores", () => {
    const id = seedOneItem();
    const updated = updateProjectItem(id, { costUsd: 1e16 });
    expect(updated.items[0]?.costUsd).toBe(1e16);
    const validated = validateProjectBackup(exportProjectBackup(loadProject()));
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;
    expect(validated.project.items[0]?.costUsd).toBe(1e16);
  });

  it("a room name of 10,001 characters set through updateProjectItem exports and restores", () => {
    const id = seedOneItem();
    const room = "x".repeat(10_001);
    const updated = updateProjectItem(id, { room });
    expect(updated.items[0]?.room).toBe(room);
    const validated = validateProjectBackup(exportProjectBackup(loadProject()));
    expect(validated.ok).toBe(true);
  });

  it("a project name of 10,001 characters exports and restores", () => {
    const project = emptyProject();
    project.name = "x".repeat(10_001);
    project.items.push({ ...PAINT_ITEM });
    const validated = validateProjectBackup(exportProjectBackup(project));
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;
    expect(validated.project.name).toBe("x".repeat(10_001));
  });

  it("an item with 1,001 detail lines exports and restores", () => {
    const project = emptyProject();
    project.items.push({
      ...PAINT_ITEM,
      lines: Array.from({ length: 1001 }, (_, i) => `Line ${i}`),
    });
    const validated = validateProjectBackup(exportProjectBackup(project));
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;
    expect(validated.project.items[0]?.lines).toHaveLength(1001);
  });

  it("a savedAt beyond the old year-9999 cap exports and restores", () => {
    const project = emptyProject();
    project.items.push({ ...PAINT_ITEM, savedAt: 253402300800000 });
    const validated = validateProjectBackup(exportProjectBackup(project));
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;
    expect(validated.project.items[0]?.savedAt).toBe(253402300800000);
  });

  it("still rejects impossible values: non-integer, negative, or non-finite numbers", () => {
    const badItems = [
      { ...PAINT_ITEM, quantity: 0 },
      { ...PAINT_ITEM, quantity: -1 },
      { ...PAINT_ITEM, quantity: 1.5 },
      { ...PAINT_ITEM, costUsd: -1 },
      { ...PAINT_ITEM, savedAt: -1 },
      { ...PAINT_ITEM, savedAt: "yesterday" },
    ];
    for (const item of badItems) {
      expect(
        validateProjectBackup(JSON.stringify({ version: 2, name: "My Project", items: [item] })).ok,
      ).toBe(false);
    }
  });

  it("still rejects a file over the 5 MB size limit", () => {
    const oversized = JSON.stringify({
      version: 2,
      name: "My Project",
      items: [{ ...PAINT_ITEM, label: "x".repeat(PROJECT_BACKUP_MAX_FILE_BYTES) }],
    });
    expect(validateProjectBackup(oversized).ok).toBe(false);
  });
});

describe("QA-17CA-02 — storage access that throws must never crash or lose data", () => {
  function installThrowingLocalStorageGetter() {
    const real = globalThis.localStorage;
    Object.defineProperty(globalThis, "localStorage", {
      get() {
        throw new DOMException("Access denied", "SecurityError");
      },
      configurable: true,
    });
    return () => {
      Object.defineProperty(globalThis, "localStorage", {
        value: real,
        configurable: true,
        writable: true,
      });
    };
  }

  it("a throwing localStorage getter does not throw from load/save/replace", () => {
    const restore = installThrowingLocalStorageGetter();
    try {
      expect(() => loadProject()).not.toThrow();
      expect(loadProject()).toEqual(emptyProject());
      expect(() => saveProject(emptyProject())).not.toThrow();
      expect(() => trySaveProject(emptyProject())).not.toThrow();
      expect(trySaveProject(emptyProject())).toBe(false);
      expect(() => replaceProjectFromBackup(emptyProject())).not.toThrow();
      expect(replaceProjectFromBackup(emptyProject())).toEqual({
        status: "not-restored",
        reason: "storage-unavailable",
      });
    } finally {
      restore();
    }
  });

  it("localStorage undefined does not throw from load/save/replace", () => {
    const real = globalThis.localStorage;
    Object.defineProperty(globalThis, "localStorage", {
      value: undefined,
      configurable: true,
      writable: true,
    });
    try {
      expect(() => loadProject()).not.toThrow();
      expect(loadProject()).toEqual(emptyProject());
      expect(() => saveProject(emptyProject())).not.toThrow();
      expect(trySaveProject(emptyProject())).toBe(false);
      expect(replaceProjectFromBackup(emptyProject())).toEqual({
        status: "not-restored",
        reason: "storage-unavailable",
      });
    } finally {
      Object.defineProperty(globalThis, "localStorage", {
        value: real,
        configurable: true,
        writable: true,
      });
    }
  });

  it("getItem throwing leaves the stored bytes untouched and reports failure", () => {
    const previous = JSON.stringify({ version: 2, name: "Keep me", items: [PAINT_ITEM] });
    localStorage.setItem(PROJECT_STORAGE_KEY, previous);
    const real = globalThis.localStorage;
    const stub = {
      getItem: (_key: string): string | null => {
        throw new DOMException("Access denied", "SecurityError");
      },
      setItem: (key: string, value: string) => real.setItem(key, value),
      removeItem: (key: string) => real.removeItem(key),
      clear: () => real.clear(),
      key: (index: number) => real.key(index),
      get length() {
        return real.length;
      },
    };
    Object.defineProperty(globalThis, "localStorage", {
      value: stub,
      configurable: true,
      writable: true,
    });
    try {
      expect(() => loadProject()).not.toThrow();
      expect(loadProject()).toEqual(emptyProject());
      // The current project cannot be read, so nothing is written.
      expect(replaceProjectFromBackup(emptyProject())).toEqual({
        status: "not-restored",
        reason: "unreadable",
      });
      expect(trySaveProject(emptyProject())).toBe(false);
    } finally {
      Object.defineProperty(globalThis, "localStorage", {
        value: real,
        configurable: true,
        writable: true,
      });
    }
    // The previous project is still there, byte for byte.
    expect(localStorage.getItem(PROJECT_STORAGE_KEY)).toBe(previous);
    expect(loadProject().name).toBe("Keep me");
    localStorage.clear();
  });

  it("a read-back failure reports false instead of claiming success", () => {
    const real = globalThis.localStorage;
    const stub = {
      getItem: (_key: string): string | null => null,
      setItem: (key: string, value: string) => real.setItem(key, value),
      removeItem: (key: string) => real.removeItem(key),
      clear: () => real.clear(),
      key: (index: number) => real.key(index),
      get length() {
        return real.length;
      },
    };
    Object.defineProperty(globalThis, "localStorage", {
      value: stub,
      configurable: true,
      writable: true,
    });
    try {
      // setItem works, but the read-back never returns what was
      // written, so the save must not report success.
      expect(trySaveProject(emptyProject())).toBe(false);
    } finally {
      Object.defineProperty(globalThis, "localStorage", {
        value: real,
        configurable: true,
        writable: true,
      });
    }
    localStorage.clear();
  });
});

describe("QA-17CA-03 — restore selection sessions (generation tokens)", () => {
  it("only the latest selection's token is current", () => {
    const session = new RestoreSession();
    const first = session.beginSelection();
    const second = session.beginSelection();
    expect(session.isCurrent(first)).toBe(false);
    expect(session.isCurrent(second)).toBe(true);
    expect(first).not.toBe(second);
  });

  it("a token from an earlier selection stays stale after a newer one begins", () => {
    const session = new RestoreSession();
    const a = session.beginSelection();
    const b = session.beginSelection();
    const c = session.beginSelection();
    expect(session.isCurrent(a)).toBe(false);
    expect(session.isCurrent(b)).toBe(false);
    expect(session.isCurrent(c)).toBe(true);
  });

  it("invalidate orphans every outstanding token, including the latest", () => {
    const session = new RestoreSession();
    const token = session.beginSelection();
    expect(session.isCurrent(token)).toBe(true);
    session.invalidate();
    expect(session.isCurrent(token)).toBe(false);
  });

  it("a fresh selection after invalidate gets a live token", () => {
    const session = new RestoreSession();
    const stale = session.beginSelection();
    session.invalidate();
    const fresh = session.beginSelection();
    expect(session.isCurrent(stale)).toBe(false);
    expect(session.isCurrent(fresh)).toBe(true);
  });

  it("an unknown token is never current", () => {
    const session = new RestoreSession();
    session.beginSelection();
    expect(session.isCurrent(0)).toBe(false);
    expect(session.isCurrent(999)).toBe(false);
  });
});
