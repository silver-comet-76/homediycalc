// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  PROJECT_STORAGE_KEY,
  emptyProject,
  loadProject,
  parseProject,
  readStoredProject,
  replaceProjectFromBackup,
  serializeProject,
  validateProjectBackup,
} from "./project";
import type { ProjectData, StoredProjectRead } from "./project";

/**
 * Phase 17C-A Corrective Round 2 — data integrity and portability
 * hardening (QA-17CA-R2-01/02/03).
 *
 * R2-01: a backup must be generated from ONE guarded storage read
 * that distinguishes a successful read, genuinely empty storage,
 * unavailable storage, and unreadable stored data — never from a
 * separate availability probe followed by a potentially failing
 * read, which can silently export an empty backup for a project
 * that still has items.
 *
 * R2-02: restore returns an explicit outcome — restored, not
 * restored, failed with the previous project verified preserved,
 * or unverified — instead of a boolean that cannot tell a kept
 * previous project from an unverifiable one.
 *
 * R2-03 is covered in project-backup.test.ts (validator accepts
 * every value the application can save).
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

function quotaError(): Error {
  const error = new Error("Quota exceeded");
  error.name = "QuotaExceededError";
  return error;
}

function securityError(): Error {
  return new DOMException("Access denied", "SecurityError");
}

/**
 * A localStorage stand-in whose calls can be scripted per call, in
 * order. Unscripted calls fall through to the in-memory map. Every
 * call is counted, so a test can assert exactly how many storage
 * reads a code path performs — the R2-01 property is that a backup
 * read is exactly ONE getItem call.
 */
class ScriptedStorage {
  private data = new Map<string, string>();
  calls = { getItem: 0, setItem: 0, removeItem: 0 };
  private getItemScript: Array<{ value: string | null } | { error: Error }> = [];
  private setItemScript: Array<{ store: boolean } | { error: Error }> = [];
  private removeItemScript: Array<{ error?: Error }> = [];

  constructor(initial?: Record<string, string>) {
    for (const [key, value] of Object.entries(initial ?? {})) this.data.set(key, value);
  }

  scriptGetItem(...steps: Array<{ value: string | null } | { error: Error }>): void {
    this.getItemScript.push(...steps);
  }

  scriptSetItem(...steps: Array<{ store: boolean } | { error: Error }>): void {
    this.setItemScript.push(...steps);
  }

  scriptRemoveItem(...steps: Array<{ error?: Error }>): void {
    this.removeItemScript.push(...steps);
  }

  getItem(key: string): string | null {
    this.calls.getItem += 1;
    const step = this.getItemScript.shift();
    if (step) {
      if ("error" in step) throw step.error;
      return step.value;
    }
    return this.data.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.calls.setItem += 1;
    const step = this.setItemScript.shift();
    if (step) {
      if ("error" in step) throw step.error;
      if (step.store) this.data.set(key, value);
      return;
    }
    this.data.set(key, value);
  }

  removeItem(key: string): void {
    this.calls.removeItem += 1;
    const step = this.removeItemScript.shift();
    if (step?.error) throw step.error;
    this.data.delete(key);
  }

  clear(): void {
    this.data.clear();
  }

  key(index: number): string | null {
    return [...this.data.keys()][index] ?? null;
  }

  get length(): number {
    return this.data.size;
  }

  snapshot(key: string): string | null {
    return this.data.get(key) ?? null;
  }
}

function installStorage(storage: unknown): () => void {
  const real = globalThis.localStorage;
  Object.defineProperty(globalThis, "localStorage", {
    value: storage,
    configurable: true,
    writable: true,
  });
  return () => {
    Object.defineProperty(globalThis, "localStorage", {
      value: real,
      configurable: true,
      writable: true,
    });
  };
}

function installThrowingGetter(): () => void {
  const real = globalThis.localStorage;
  Object.defineProperty(globalThis, "localStorage", {
    get() {
      throw securityError();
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

describe("QA-17CA-R2-01 — one guarded read, four distinguishable results", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  function oneItemRaw(): string {
    const project = emptyProject();
    project.items.push({ ...PAINT_ITEM });
    return serializeProject(project);
  }

  it("a valid stored project reads ok in exactly one getItem call", () => {
    const raw = oneItemRaw();
    const storage = new ScriptedStorage({ [PROJECT_STORAGE_KEY]: raw });
    const restore = installStorage(storage);
    try {
      const read = readStoredProject();
      expect(read.status).toBe("ok");
      expect(read.raw).toBe(raw);
      expect(read.project).toEqual(parseProject(raw));
      expect(read.droppedItems).toBe(0);
      expect(read.invalidReason).toBe("");
      // The whole point: one snapshot, no probe-then-read pair.
      expect(storage.calls.getItem).toBe(1);
    } finally {
      restore();
    }
  });

  it("genuinely empty storage reads as empty, not as a failure", () => {
    const storage = new ScriptedStorage();
    const restore = installStorage(storage);
    try {
      const read = readStoredProject();
      expect(read.status).toBe("empty");
      expect(read.project).toEqual(emptyProject());
      expect(read.raw).toBeNull();
      expect(storage.calls.getItem).toBe(1);
    } finally {
      restore();
    }
  });

  it("an empty-string stored value reads as empty", () => {
    const storage = new ScriptedStorage({ [PROJECT_STORAGE_KEY]: "" });
    const restore = installStorage(storage);
    try {
      expect(readStoredProject().status).toBe("empty");
    } finally {
      restore();
    }
  });

  it("a throwing localStorage getter reads as unavailable, without throwing", () => {
    const restore = installThrowingGetter();
    try {
      expect(() => readStoredProject()).not.toThrow();
      const read = readStoredProject();
      expect(read.status).toBe("unavailable");
      expect(read.project).toEqual(emptyProject());
      expect(read.raw).toBeNull();
    } finally {
      restore();
    }
  });

  it("localStorage undefined reads as unavailable, without throwing", () => {
    const restore = installStorage(undefined);
    try {
      expect(() => readStoredProject()).not.toThrow();
      expect(readStoredProject().status).toBe("unavailable");
    } finally {
      restore();
    }
  });

  it("getItem throwing reads as unavailable and leaves the stored bytes untouched", () => {
    const raw = oneItemRaw();
    const storage = new ScriptedStorage({ [PROJECT_STORAGE_KEY]: raw });
    storage.scriptGetItem({ error: securityError() });
    const restore = installStorage(storage);
    try {
      // One call only: the scripted fault fires exactly once, so
      // the result of that single call is what is asserted.
      let read: StoredProjectRead | undefined;
      expect(() => {
        read = readStoredProject();
      }).not.toThrow();
      expect(read?.status).toBe("unavailable");
      expect(read?.project).toEqual(emptyProject());
      expect(read?.raw).toBeNull();
      // The read failed, but nothing was written or deleted.
      expect(storage.snapshot(PROJECT_STORAGE_KEY)).toBe(raw);
      expect(storage.calls.setItem).toBe(0);
      expect(storage.calls.removeItem).toBe(0);
    } finally {
      restore();
    }
  });

  it("corrupt stored JSON reads as invalid and preserves the raw bytes", () => {
    const storage = new ScriptedStorage({ [PROJECT_STORAGE_KEY]: "{not json" });
    const restore = installStorage(storage);
    try {
      const read = readStoredProject();
      expect(read.status).toBe("invalid");
      expect(read.invalidReason).toBe("corrupt");
      expect(read.raw).toBe("{not json");
      expect(read.project).toEqual(emptyProject());
      // loadProject keeps its old forgiving behaviour (empty, no
      // crash) — the new read result is what backup callers must
      // use to tell "empty" from "unreadable".
      expect(loadProject()).toEqual(emptyProject());
    } finally {
      restore();
    }
  });

  it("an unsupported stored schema version reads as invalid", () => {
    const raw = JSON.stringify({ version: 99, name: "Future", items: [] });
    const storage = new ScriptedStorage({ [PROJECT_STORAGE_KEY]: raw });
    const restore = installStorage(storage);
    try {
      const read = readStoredProject();
      expect(read.status).toBe("invalid");
      expect(read.invalidReason).toBe("unsupported-version");
      expect(read.raw).toBe(raw);
    } finally {
      restore();
    }
  });

  it("a stored project with one malformed item reads as invalid and counts the dropped item", () => {
    const raw = JSON.stringify({
      version: 2,
      name: "Mixed",
      items: [{ ...PAINT_ITEM }, { calculatorSlug: "broken" }],
    });
    const storage = new ScriptedStorage({ [PROJECT_STORAGE_KEY]: raw });
    const restore = installStorage(storage);
    try {
      const read = readStoredProject();
      expect(read.status).toBe("invalid");
      expect(read.invalidReason).toBe("dropped-items");
      expect(read.droppedItems).toBe(1);
      expect(read.raw).toBe(raw);
      // The good item is still parsed — but the read is invalid, so
      // a backup must refuse rather than silently omit the bad one.
      expect(read.project.items).toHaveLength(1);
    } finally {
      restore();
    }
  });

  it("a version 1 stored project reads ok and migrates, with nothing dropped", () => {
    const raw = JSON.stringify({
      version: 1,
      items: [
        {
          calculatorSlug: "paint-calculator",
          label: "Paint — Living room walls",
          lines: ["2 gallons of paint"],
          savedAt: 1_700_000_000_000,
        },
      ],
    });
    const storage = new ScriptedStorage({ [PROJECT_STORAGE_KEY]: raw });
    const restore = installStorage(storage);
    try {
      const read = readStoredProject();
      expect(read.status).toBe("ok");
      expect(read.droppedItems).toBe(0);
      expect(read.project.items).toHaveLength(1);
      expect(read.project.items[0]?.quantity).toBe(1);
      expect(read.project.items[0]?.room).toBe("General");
    } finally {
      restore();
    }
  });
});

describe("QA-17CA-R2-02 — explicit restore outcomes", () => {
  function previousRaw(): string {
    const project = emptyProject();
    project.name = "Keep me";
    project.items.push({ ...PAINT_ITEM });
    return serializeProject(project);
  }

  function nextProject(): ProjectData {
    const project = emptyProject();
    project.name = "Restored";
    project.items.push({ ...PRIMER_ITEM });
    return project;
  }

  it("restored: the write succeeds and the read-back verifies", () => {
    const previous = previousRaw();
    const storage = new ScriptedStorage({ [PROJECT_STORAGE_KEY]: previous });
    const restore = installStorage(storage);
    try {
      const next = nextProject();
      const outcome = replaceProjectFromBackup(next, previous);
      expect(outcome).toEqual({ status: "restored", reason: "ok" });
      expect(storage.snapshot(PROJECT_STORAGE_KEY)).toBe(serializeProject(next));
    } finally {
      restore();
    }
  });

  it("restored: calling without an expected snapshot still verifies the write", () => {
    const previous = previousRaw();
    const storage = new ScriptedStorage({ [PROJECT_STORAGE_KEY]: previous });
    const restore = installStorage(storage);
    try {
      const next = nextProject();
      expect(replaceProjectFromBackup(next)).toEqual({ status: "restored", reason: "ok" });
      expect(storage.snapshot(PROJECT_STORAGE_KEY)).toBe(serializeProject(next));
    } finally {
      restore();
    }
  });

  it("not-restored: storage unavailable at the start writes nothing", () => {
    const restore = installStorage(undefined);
    try {
      expect(() => replaceProjectFromBackup(nextProject(), null)).not.toThrow();
      expect(replaceProjectFromBackup(nextProject(), null)).toEqual({
        status: "not-restored",
        reason: "storage-unavailable",
      });
    } finally {
      restore();
    }
  });

  it("not-restored: the current project unreadable writes nothing", () => {
    const previous = previousRaw();
    const storage = new ScriptedStorage({ [PROJECT_STORAGE_KEY]: previous });
    storage.scriptGetItem({ error: securityError() });
    const restore = installStorage(storage);
    try {
      expect(replaceProjectFromBackup(nextProject(), previous)).toEqual({
        status: "not-restored",
        reason: "unreadable",
      });
      expect(storage.snapshot(PROJECT_STORAGE_KEY)).toBe(previous);
      expect(storage.calls.setItem).toBe(0);
    } finally {
      restore();
    }
  });

  it("not-restored: the project changed since the snapshot writes nothing", () => {
    const previous = previousRaw();
    const changed = previousRaw().replace("Keep me", "Changed meanwhile");
    const storage = new ScriptedStorage({ [PROJECT_STORAGE_KEY]: changed });
    const restore = installStorage(storage);
    try {
      expect(replaceProjectFromBackup(nextProject(), previous)).toEqual({
        status: "not-restored",
        reason: "changed",
      });
      expect(storage.snapshot(PROJECT_STORAGE_KEY)).toBe(changed);
      expect(storage.calls.setItem).toBe(0);
    } finally {
      restore();
    }
  });

  it("failed-preserved: a quota failure leaves the verified previous project", () => {
    const previous = previousRaw();
    const storage = new ScriptedStorage({ [PROJECT_STORAGE_KEY]: previous });
    storage.scriptSetItem({ error: quotaError() });
    const restore = installStorage(storage);
    try {
      expect(replaceProjectFromBackup(nextProject(), previous)).toEqual({
        status: "failed-preserved",
        reason: "write-failed",
      });
      expect(storage.snapshot(PROJECT_STORAGE_KEY)).toBe(previous);
    } finally {
      restore();
    }
  });

  it("failed-preserved: a write that does not stick leaves the verified previous project", () => {
    const previous = previousRaw();
    const storage = new ScriptedStorage({ [PROJECT_STORAGE_KEY]: previous });
    // setItem reports success but stores nothing.
    storage.scriptSetItem({ store: false });
    const restore = installStorage(storage);
    try {
      expect(replaceProjectFromBackup(nextProject(), previous)).toEqual({
        status: "failed-preserved",
        reason: "write-failed",
      });
      expect(storage.snapshot(PROJECT_STORAGE_KEY)).toBe(previous);
    } finally {
      restore();
    }
  });

  it("failed-preserved: a read-back failure with a successful rollback", () => {
    const previous = previousRaw();
    const storage = new ScriptedStorage({ [PROJECT_STORAGE_KEY]: previous });
    // Current read ok, write ok, read-back throws, rollback ok.
    storage.scriptGetItem({ value: previous }, { error: new Error("read-back failed") });
    const restore = installStorage(storage);
    try {
      expect(replaceProjectFromBackup(nextProject(), previous)).toEqual({
        status: "failed-preserved",
        reason: "write-failed",
      });
      expect(storage.snapshot(PROJECT_STORAGE_KEY)).toBe(previous);
    } finally {
      restore();
    }
  });

  it("unverified: the finding's exact repro — write succeeds, read-back throws, rollback throws", () => {
    const previous = previousRaw();
    const storage = new ScriptedStorage({ [PROJECT_STORAGE_KEY]: previous });
    storage.scriptGetItem({ value: previous }, { error: new Error("read-back failed") });
    storage.scriptSetItem({ store: true }, { error: new Error("rollback failed") });
    const restore = installStorage(storage);
    try {
      // The stored data is actually the NEW project, so the
      // outcome must be unverified — never "previous kept".
      expect(replaceProjectFromBackup(nextProject(), previous)).toEqual({
        status: "unverified",
        reason: "rollback-failed",
      });
      expect(storage.snapshot(PROJECT_STORAGE_KEY)).toBe(serializeProject(nextProject()));
    } finally {
      restore();
    }
  });

  it("unverified: read-back returns foreign data and rollback verification fails", () => {
    const previous = previousRaw();
    const storage = new ScriptedStorage({ [PROJECT_STORAGE_KEY]: previous });
    storage.scriptGetItem(
      { value: previous },
      { value: "foreign-data" },
      { error: new Error("read-back failed") },
    );
    const restore = installStorage(storage);
    try {
      expect(replaceProjectFromBackup(nextProject(), previous)).toEqual({
        status: "unverified",
        reason: "verification-failed",
      });
    } finally {
      restore();
    }
  });

  it("a backup generated from a guarded read restores exactly", () => {
    const project = emptyProject();
    project.name = "Round-trip 厨房";
    project.items.push({ ...PAINT_ITEM }, { ...PRIMER_ITEM });
    const storage = new ScriptedStorage();
    const restore = installStorage(storage);
    try {
      const validated = validateProjectBackup(JSON.stringify(project));
      expect(validated.ok).toBe(true);
      if (!validated.ok) return;
      expect(replaceProjectFromBackup(validated.project, null)).toEqual({
        status: "restored",
        reason: "ok",
      });
      const read = readStoredProject();
      expect(read.status).toBe("ok");
      expect(read.project).toEqual(validated.project);
    } finally {
      restore();
    }
  });
});
