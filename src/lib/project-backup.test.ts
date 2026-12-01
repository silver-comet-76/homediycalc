// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  PROJECT_BACKUP_MAX_FILE_BYTES,
  PROJECT_BACKUP_MAX_ITEMS,
  PROJECT_SCHEMA_VERSION,
  PROJECT_STORAGE_KEY,
  STAIR_SAFETY_VERSION,
  emptyProject,
  exportProjectBackup,
  loadProject,
  projectBackupFilename,
  replaceProjectFromBackup,
  serializeProject,
  trySaveProject,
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

  it("rejects too many items", () => {
    const items = Array.from({ length: PROJECT_BACKUP_MAX_ITEMS + 1 }, (_, i) => ({
      ...PAINT_ITEM,
      id: `item-${i}`,
    }));
    const result = validateProjectBackup(JSON.stringify({ version: 2, name: "My Project", items }));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain(String(PROJECT_BACKUP_MAX_ITEMS + 1));
  });

  it("rejects over-long fields", () => {
    const cases = [
      { version: 2, name: "x".repeat(81), items: [] },
      {
        version: 2,
        name: "My Project",
        items: [{ ...PAINT_ITEM, label: "x".repeat(201) }],
      },
      {
        version: 2,
        name: "My Project",
        items: [{ ...PAINT_ITEM, room: "x".repeat(81) }],
      },
      {
        version: 2,
        name: "My Project",
        items: [{ ...PAINT_ITEM, lines: ["x".repeat(1001)] }],
      },
      {
        version: 2,
        name: "My Project",
        items: [{ ...PAINT_ITEM, warnings: ["x".repeat(2001)] }],
      },
      {
        version: 2,
        name: "My Project",
        items: [
          {
            ...PAINT_ITEM,
            costPartial: true,
            costLabel: "x".repeat(501),
          },
        ],
      },
    ];
    for (const doc of cases) {
      expect(validateProjectBackup(JSON.stringify(doc)).ok).toBe(false);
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
    expect(replaceProjectFromBackup(validated.project)).toBe(true);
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
    expect(replaceProjectFromBackup(validated.project)).toBe(true);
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
      expect(replaceProjectFromBackup(validated.project)).toBe(false);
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
      expect(replaceProjectFromBackup(emptyProject())).toBe(false);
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
