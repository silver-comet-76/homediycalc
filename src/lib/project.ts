/**
 * My Project (shopping list / project planner) — LocalStorage persistence.
 *
 * Decided in Phase 1 (resolves ARCHITECTURE.md §13): the single versioned
 * LocalStorage key is `homediycalc:project:v1`. Saving is explicit only —
 * nothing is persisted until the user clicks "Save to My Project" on a
 * calculator page. Corrupt or old-version stored data is ignored, never
 * crashes the page (ADR-7).
 *
 * Schema version 2 (Phase 4): items gained an `id` (stable handle for
 * editing/removing one item), a `quantity` (how many of this item, default
 * 1), and a `room` (project/room grouping, default "General"); the project
 * gained a `name`. The storage key is unchanged. `parseProject` migrates
 * version 1 data (items without id/quantity/room) instead of dropping it —
 * a migration must never lose existing saved items.
 *
 * Phase 8 review response (ADR-16): items gained three optional
 * partial-cost fields (`costPartial`, `costLabel`, `costDetail`). No
 * schema version bump: the fields are optional, `normalizeItem`
 * carries them through a save/reload round-trip, and items saved
 * before they existed normalize to "not partial" — a version bump is
 * unnecessary when optional fields are safely normalized.
 *
 * This module owns serialization and validation only. It never touches
 * `localStorage` directly in a way that throws: all parse/stringify paths
 * are guarded.
 */

/** LocalStorage key for the saved project (single versioned key). */
export const PROJECT_STORAGE_KEY = "homediycalc:project:v1";

/** Current schema version. Version 1 data is migrated, not dropped. */
export const PROJECT_SCHEMA_VERSION = 2;

/** Default room for items saved without one. */
export const DEFAULT_ROOM = "General";

/** Default project name. */
export const DEFAULT_PROJECT_NAME = "My Project";

export interface ProjectItem {
  /** Stable id, assigned when the item is saved. */
  id: string;
  /** Calculator slug, e.g. "paint-calculator". */
  calculatorSlug: string;
  /** Human-readable label, e.g. "Paint — Living room walls". */
  label: string;
  /** Plain-text shopping list lines for this item. */
  lines: string[];
  /** How many of this item (default 1). */
  quantity: number;
  /** Cost in USD for one of this item, present only when prices were entered. */
  costUsd?: number;
  /**
   * True when costUsd covers only part of the job — e.g. the Brick
   * Calculator's bricks-only figure when the mortar bag count is
   * unknown (ADR-13/ADR-16). Optional and backward-compatible: items
   * saved before this field existed have it undefined and are treated
   * as full costs. A partial cost is never presented as a total: the
   * project UI, text export, CSV export, and project total all label
   * it partial (see formatProjectAsText / formatProjectAsCsv).
   */
  costPartial?: boolean;
  /**
   * Label for a partial cost, e.g. "Partial cost (bricks only)".
   * Only meaningful when costPartial is true.
   */
  costLabel?: string;
  /**
   * Detail for a partial cost — what it excludes and why, e.g.
   * "Excludes mortar — no bag count for this brick size or joint".
   * Only meaningful when costPartial is true.
   */
  costDetail?: string;
  /**
   * Safety warnings that travel with the result — e.g. the Stair
   * Calculator's 151 in single-flight warning (Phase 16A). Optional
   * and backward-compatible (ADR-16 pattern): items saved before
   * this field existed have it undefined and render with no warning.
   * The stored text is the raw warning; the "Warning: " prefix is
   * added at format and render time (see prefixWarning).
   */
  warnings?: string[];
  /**
   * Safety-review version marker (QA-16A-06, replaces the removed
   * PHASE_16A_RELEASED_AT_MS timestamp discriminator). Present and
   * equal to STAIR_SAFETY_VERSION only on Stair items saved by a
   * calculator build that persists the current Stair safety warnings
   * (set in GenericCalculator.addToProject for Stair items only).
   * Stair items saved before the marker existed — and any item whose
   * marker is unknown or malformed — have it undefined after
   * normalization, so they are treated as unreviewed and My Project
   * shows the neutral re-check note. The marker is never fabricated
   * for historical records and never modifies them.
   */
  stairSafetyVersion?: number;
  /** Project/room grouping, e.g. "Kitchen" (default "General"). */
  room: string;
  /** Epoch milliseconds when the item was saved. */
  savedAt: number;
}

export interface ProjectData {
  version: number;
  /** Project name, shown on the My Project page and in exports. */
  name: string;
  items: ProjectItem[];
}

/** Build an empty project document. */
export function emptyProject(): ProjectData {
  return { version: PROJECT_SCHEMA_VERSION, name: DEFAULT_PROJECT_NAME, items: [] };
}

/** New stable id for a saved item. */
export function newItemId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Serialize a project to a JSON string for LocalStorage. */
export function serializeProject(project: ProjectData): string {
  return JSON.stringify({ ...project, version: PROJECT_SCHEMA_VERSION });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/**
 * Validate one stored item (version 1 or 2 shape) and normalize it to
 * the version 2 shape. Returns undefined for malformed items, which
 * the caller drops. Missing id/quantity/room (version 1 items) are
 * filled with defaults — migration, not deletion.
 */
function normalizeItem(raw: unknown): ProjectItem | undefined {
  if (!isRecord(raw)) return undefined;
  if (
    typeof raw.calculatorSlug !== "string" ||
    typeof raw.label !== "string" ||
    !Array.isArray(raw.lines) ||
    !raw.lines.every((line) => typeof line === "string") ||
    typeof raw.savedAt !== "number"
  ) {
    return undefined;
  }
  const quantity =
    typeof raw.quantity === "number" && Number.isInteger(raw.quantity) && raw.quantity >= 1
      ? raw.quantity
      : 1;
  const costUsd =
    typeof raw.costUsd === "number" && Number.isFinite(raw.costUsd) ? raw.costUsd : undefined;
  // Partial-cost fields (ADR-16) survive a save/reload round-trip.
  // They are only meaningful with a finite cost: an unpriced item has
  // no cost to be partial about, and items saved before the fields
  // existed (costPartial undefined) are treated as full costs.
  const costPartial = costUsd !== undefined && raw.costPartial === true;
  const costLabel =
    costPartial && typeof raw.costLabel === "string" && raw.costLabel !== ""
      ? raw.costLabel
      : undefined;
  const costDetail =
    costPartial && typeof raw.costDetail === "string" && raw.costDetail !== ""
      ? raw.costDetail
      : undefined;
  // Safety warnings (Phase 16A) survive a save/reload round-trip.
  // Only non-empty strings are kept; items saved before the field
  // existed (or with a malformed value) normalize to undefined and
  // render with no warning — old records are never dropped.
  const warnings = Array.isArray(raw.warnings)
    ? raw.warnings.filter((w): w is string => typeof w === "string" && w !== "")
    : [];
  // Stair safety-review marker (QA-16A-06) survives a save/reload
  // round-trip only when it is exactly the current version. Any
  // other value — unknown future version, wrong type, malformed —
  // normalizes to undefined, so it can never falsely identify a
  // record as currently reviewed. Items saved before the marker
  // existed normalize to undefined and keep the legacy re-check note.
  const stairSafetyVersion =
    raw.stairSafetyVersion === STAIR_SAFETY_VERSION ? STAIR_SAFETY_VERSION : undefined;
  return {
    id: typeof raw.id === "string" && raw.id !== "" ? raw.id : newItemId(),
    calculatorSlug: raw.calculatorSlug,
    label: raw.label,
    lines: raw.lines as string[],
    quantity,
    costUsd,
    costPartial: costPartial ? true : undefined,
    costLabel,
    costDetail,
    warnings: warnings.length > 0 ? warnings : undefined,
    stairSafetyVersion,
    room: typeof raw.room === "string" && raw.room !== "" ? raw.room : DEFAULT_ROOM,
    savedAt: raw.savedAt,
  };
}

export interface ParsedProjectDetailed {
  project: ProjectData;
  /** Number of stored items dropped while parsing. */
  droppedItems: number;
  /**
   * Why the stored document could not be used, or "" when it could.
   * "dropped-items" means the document parsed but one or more items
   * did not survive normalization — the surviving items are a
   * partial view, never a complete backup.
   */
  invalidReason: "" | "corrupt" | "unsupported-version" | "dropped-items";
}

/**
 * Parse stored JSON back into a project, reporting what was lost.
 * Never throws. Version 1 data is migrated to version 2 (items keep
 * their lines, cost, and saved date; they gain an id, quantity 1,
 * and the "General" room).
 */
export function parseProjectDetailed(raw: string | null): ParsedProjectDetailed {
  const empty: ParsedProjectDetailed = {
    project: emptyProject(),
    droppedItems: 0,
    invalidReason: "",
  };
  if (raw === null || raw === "") return empty;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ...empty, invalidReason: "corrupt" };
  }
  if (!isRecord(parsed) || !Array.isArray(parsed.items)) {
    return { ...empty, invalidReason: "corrupt" };
  }
  if (
    typeof parsed.version === "number" &&
    parsed.version !== 1 &&
    parsed.version !== PROJECT_SCHEMA_VERSION
  ) {
    return { ...empty, invalidReason: "unsupported-version" };
  }
  if (parsed.version !== 1 && parsed.version !== PROJECT_SCHEMA_VERSION) {
    return { ...empty, invalidReason: "corrupt" };
  }
  const droppedItems = parsed.items.length;
  const items = parsed.items
    .map(normalizeItem)
    .filter((item): item is ProjectItem => item !== undefined);
  const dropped = droppedItems - items.length;
  return {
    project: {
      version: PROJECT_SCHEMA_VERSION,
      name:
        typeof parsed.name === "string" && parsed.name !== "" ? parsed.name : DEFAULT_PROJECT_NAME,
      items,
    },
    droppedItems: dropped,
    invalidReason: dropped > 0 ? "dropped-items" : "",
  };
}

/**
 * Parse stored JSON back into a project. Returns an empty project for
 * missing, corrupt, or unknown-version data — never throws. Version 1
 * data is migrated to version 2 (items keep their lines, cost, and
 * saved date; they gain an id, quantity 1, and the "General" room).
 * Items that fail normalization are dropped silently, exactly as
 * before — callers that must not lose data silently (backup
 * generation) use parseProjectDetailed() or readStoredProject()
 * instead, which report the dropped items.
 */
export function parseProject(raw: string | null): ProjectData {
  return parseProjectDetailed(raw).project;
}

/** Total estimated cost of a project: sum of unit cost × quantity. */
export function totalProjectCost(project: ProjectData): number {
  return project.items.reduce((sum, item) => sum + (item.costUsd ?? 0) * item.quantity, 0);
}

/** True when at least one item has a cost. */
export function projectHasCost(project: ProjectData): boolean {
  return project.items.some((item) => item.costUsd !== undefined);
}

/** True when an item's cost is partial (covers only part of the job). */
export function isItemCostPartial(item: ProjectItem): boolean {
  return item.costUsd !== undefined && item.costPartial === true;
}

/** True when at least one item has a partial cost. */
export function projectHasPartialCost(project: ProjectData): boolean {
  return project.items.some((item) => isItemCostPartial(item));
}

/** Display label for an item's cost line: its partial label, or "Estimated cost". */
export function itemCostLabel(item: ProjectItem): string {
  return isItemCostPartial(item) ? (item.costLabel ?? "Partial cost") : "Estimated cost";
}

/** Cost-note text for an item, or "" when its cost is complete. */
export function itemCostNote(item: ProjectItem): string {
  if (!isItemCostPartial(item)) return "";
  const label = item.costLabel ?? "Partial cost";
  return item.costDetail ? `${label}; ${item.costDetail}` : label;
}

/** Cost of one item line: unit cost × quantity (0 when unpriced). */
export function itemLineCost(item: ProjectItem): number {
  return (item.costUsd ?? 0) * item.quantity;
}

/**
 * Prefix a warning with "Warning: " unless it already starts with it.
 * Plain-text copies and exports have no amber styling, so the prefix
 * carries the signal. The stored text keeps the raw warning (Phase
 * 16A: the Stair 151 in warning) — the prefix is added at format and
 * render time, never stored twice.
 */
export function prefixWarning(warning: string): string {
  return warning.startsWith("Warning:") ? warning : `Warning: ${warning}`;
}

/** True when an item carries at least one safety warning. */
export function itemHasWarnings(item: ProjectItem): boolean {
  return (item.warnings?.length ?? 0) > 0;
}

// ---------------------------------------------------------------------------
// QA-16A-06 — legacy Stair records (replaces QA-16A-04 timestamp cutoff).
// ---------------------------------------------------------------------------

/**
 * Current Stair safety-review version. A Stair item saved by a build
 * that persists the current Stair safety warnings carries
 * `stairSafetyVersion` equal to this value (set in
 * GenericCalculator.addToProject for Stair items only). The marker —
 * not `savedAt` — is the discriminator between a legacy Stair record
 * (saved before warnings existed, so a missing warning proves
 * nothing) and a current within-limit record (genuinely
 * warning-free): a timestamp cutoff cannot work, because the exact
 * future production deployment timestamp cannot be embedded into an
 * already reviewed source tree. The previous zero placeholder
 * (PHASE_16A_RELEASED_AT_MS) and its release-time mutation
 * requirement are removed entirely.
 *
 * Bump this only when the Stair safety warnings themselves change in
 * a way that makes previously saved warning-free records untrusted;
 * previously saved records then show the neutral re-check note until
 * re-saved, which is the safe direction.
 */
export const STAIR_SAFETY_VERSION = 1;

/**
 * True when a saved Stair item predates the current Stair safety
 * warnings and therefore carries no warning only because warnings
 * were never persisted for it — it may be over the 151 in limit
 * without saying so. False for Stair items with warnings, for Stair
 * items carrying the current safety-review marker, and for non-Stair
 * items. An unknown or malformed marker is not the current version
 * (strict equality), so it never falsely identifies a record as
 * currently reviewed. The record itself is never modified; the
 * caller only shows a re-check note.
 */
export function itemNeedsStairRecheck(item: ProjectItem): boolean {
  return (
    item.calculatorSlug === "stair-calculator" &&
    !itemHasWarnings(item) &&
    item.stairSafetyVersion !== STAIR_SAFETY_VERSION
  );
}

/** Format a project as a plain-text shopping list for copy/export.
 * A partial item cost is shown with its partial label and detail, and
 * a project containing any partial cost totals as a "Partial total
 * (incomplete estimate)" — never as an "Estimated total". A safety
 * warning (Phase 16A, e.g. the Stair 151 in limit) is emitted under
 * its item, prefixed "Warning: ", so a copied list never presents an
 * over-limit result as a compliant design. */
export function formatProjectAsText(project: ProjectData): string {
  if (project.items.length === 0) return "";
  const rooms: string[] = [];
  for (const item of project.items) {
    if (!rooms.includes(item.room)) rooms.push(item.room);
  }
  const sections: string[] = [
    "HomeDIYCalc — My Project shopping list",
    `Project: ${project.name}`,
    "",
  ];
  for (const room of rooms) {
    sections.push(`Room: ${room}`);
    for (const item of project.items.filter((i) => i.room === room)) {
      sections.push(`${item.label}:`);
      for (const line of item.lines) sections.push(`  - ${line}`);
      for (const warning of item.warnings ?? []) {
        sections.push(`  ${prefixWarning(warning)}`);
      }
      if (item.quantity > 1) sections.push(`  Quantity: ${item.quantity}`);
      if (item.costUsd !== undefined) {
        const costLine = `  ${itemCostLabel(item)}: $${itemLineCost(item).toFixed(2)}`;
        sections.push(
          isItemCostPartial(item) && item.costDetail
            ? `${costLine} (${item.costDetail})`
            : costLine,
        );
      }
    }
    sections.push("");
  }
  if (projectHasCost(project)) {
    sections.push(
      projectHasPartialCost(project)
        ? `Partial total (incomplete estimate): $${totalProjectCost(project).toFixed(2)}`
        : `Estimated total: $${totalProjectCost(project).toFixed(2)}`,
    );
  }
  return sections.join("\n").trimEnd();
}

/** Escape one CSV cell per RFC 4180, with a spreadsheet formula-injection guard.
 *
 * QA-16A-03 policy (minimal, dependency-free):
 * - RFC 4180 quoting: any cell containing `,`, `"`, LF (`\n`) or CR (`\r`)
 *   is double-quoted, with `"` doubled. A CR alone (old-Mac line ending
 *   or part of a CRLF pair inside user text) is therefore preserved
 *   inside the quoted cell instead of splitting the row.
 * - Formula guard: if the cell, after stripping leading whitespace and
 *   control characters, starts with one of `=`, `+`, `-`, `@`, or the
 *   cell itself starts with a tab (`\t`) or CR (`\r`), the cell is
 *   prefixed with a single quote `'` (the standard spreadsheet
 *   text-marker) BEFORE quoting. The guard applies to every cell, but
 *   the generated numeric columns (Quantity, Unit cost, Line total)
 *   contain only digits, `.`, or empty, so they pass through
 *   unaffected; only user-controlled text (label, room, lines/details,
 *   cost note, warning) can trigger it.
 *
 * Limitations (what this does NOT guarantee):
 * - Not universal compatibility with every spreadsheet application:
 *   the leading-quote marker is honoured by Excel, LibreOffice, and
 *   Google Sheets, but behaviour varies by application and version.
 * - A user who strips the leading quote, or pastes the value instead
 *   of opening the CSV, can still trigger a formula.
 * - It does not protect against other injection vectors (e.g. a
 *   formula embedded mid-cell, or DDE / macro payloads opened by
 *   other means) — it only neutralises a formula at the start of a
 *   cell. Treat exported CSVs as untrusted input, as with any file
 *   opened in a spreadsheet.
 */
export function escapeCsvCell(value: string): string {
  let cell = value;
  const stripped = value.replace(/^[\s\u0000-\u001f\u007f]+/, "");
  if (/^[=+\-@]/.test(stripped) || value.startsWith("\t") || value.startsWith("\r")) {
    cell = `'${value}`;
  }
  if (/[",\n\r]/.test(cell)) {
    return `"${cell.replace(/"/g, '""')}"`;
  }
  return cell;
}

/**
 * Format a project as CSV for export. One row per item, plus a total
 * row when any item has a cost. Columns: Room, Calculator, Item,
 * Details, Quantity, Unit cost (USD), Line total (USD), Cost note,
 * Warning. The Cost note column carries a partial item's label and
 * detail, and a project containing any partial cost totals as a
 * "Partial total (incomplete estimate)" row — never as a plain
 * "Total". The Warning column (Phase 16A) carries an item's safety
 * warnings joined by "; " — an over-limit Stair result keeps its
 * warning in the export instead of looking compliant.
 */
export function formatProjectAsCsv(project: ProjectData): string {
  const header = [
    "Room",
    "Calculator",
    "Item",
    "Details",
    "Quantity",
    "Unit cost (USD)",
    "Line total (USD)",
    "Cost note",
    "Warning",
  ];
  const rows: string[][] = [header];
  for (const item of project.items) {
    rows.push([
      item.room,
      item.calculatorSlug,
      item.label,
      item.lines.join("; "),
      String(item.quantity),
      item.costUsd !== undefined ? item.costUsd.toFixed(2) : "",
      item.costUsd !== undefined ? itemLineCost(item).toFixed(2) : "",
      itemCostNote(item),
      (item.warnings ?? []).map(prefixWarning).join("; "),
    ]);
  }
  if (projectHasCost(project)) {
    rows.push([
      "",
      "",
      projectHasPartialCost(project) ? "Partial total (incomplete estimate)" : "Total",
      "",
      "",
      "",
      totalProjectCost(project).toFixed(2),
      "",
      "",
    ]);
  }
  return rows.map((row) => row.map(escapeCsvCell).join(",")).join("\n");
}

/**
 * Obtain the browser storage object, or null when storage is not
 * available. Accessing `localStorage` itself can throw (a
 * SecurityError when the browser blocks storage, e.g. in a blocked
 * third-party context), so the access is guarded here — a bare
 * `typeof localStorage` check outside a try/catch cannot catch that
 * (QA-17CA-02). Every storage path in this module goes through this
 * helper, so a blocked store degrades to "unavailable" instead of an
 * uncaught exception.
 */
function getProjectStorage(): Storage | null {
  try {
    const storage: unknown = localStorage;
    if (typeof storage !== "object" || storage === null) return null;
    return storage as Storage;
  } catch {
    return null;
  }
}

/**
 * Storage access for the saved project.
 *
 * The guarded read is the single source of truth about what is
 * stored. It returns a discriminated result so callers can tell
 * apart four situations that must never be confused:
 *
 * - "ok": the stored document parsed and every item survived;
 *   `raw` is the exact stored string the project came from.
 * - "empty": nothing is stored (or the stored value is the empty
 *   string, which the loader has always treated as no project).
 * - "unavailable": localStorage itself could not be read — the
 *   storage getter threw, `localStorage` is undefined, or
 *   `getItem` threw. The stored bytes are untouched and nothing
 *   was written. A caller must never treat this as an empty
 *   project: exporting an "empty backup" here would silently
 *   discard the user's data (QA-17CA-R2-01).
 * - "invalid": bytes were read but could not be used — corrupt
 *   JSON, an unsupported schema version, or one or more items
 *   dropped by parsing. `raw` is preserved verbatim so the caller
 *   can report the problem and offer the raw bytes back; the
 *   parsed project is only a partial view and must never be
 *   exported as if it were the whole project.
 *
 * One call performs exactly ONE `getItem`. Callers must not probe
 * availability separately and then read again: between the probe
 * and the read, storage can become unavailable, and the second
 * read would silently yield an empty project.
 */
export interface StoredProjectRead {
  status: "ok" | "empty" | "unavailable" | "invalid";
  /** The parsed project. Empty when nothing usable could be read. */
  project: ProjectData;
  /** The exact stored string, or null when nothing was read. */
  raw: string | null;
  /** Number of stored items dropped while parsing (0 when ok). */
  droppedItems: number;
  /** Why the stored data could not be used; "" when it could. */
  invalidReason: "" | "corrupt" | "unsupported-version" | "dropped-items";
}

export function readStoredProject(): StoredProjectRead {
  const empty: StoredProjectRead = {
    status: "empty",
    project: emptyProject(),
    raw: null,
    droppedItems: 0,
    invalidReason: "",
  };
  const storage = getProjectStorage();
  if (storage === null) return { ...empty, status: "unavailable" };
  let raw: string | null;
  try {
    raw = storage.getItem(PROJECT_STORAGE_KEY);
  } catch {
    return { ...empty, status: "unavailable" };
  }
  if (raw === null || raw === "") return empty;
  const detailed = parseProjectDetailed(raw);
  if (detailed.invalidReason === "corrupt") {
    return {
      status: "invalid",
      project: emptyProject(),
      raw,
      droppedItems: 0,
      invalidReason: "corrupt",
    };
  }
  if (detailed.invalidReason === "unsupported-version") {
    return {
      status: "invalid",
      project: emptyProject(),
      raw,
      droppedItems: 0,
      invalidReason: "unsupported-version",
    };
  }
  if (detailed.droppedItems > 0) {
    return {
      status: "invalid",
      project: detailed.project,
      raw,
      droppedItems: detailed.droppedItems,
      invalidReason: "dropped-items",
    };
  }
  return {
    status: "ok",
    project: detailed.project,
    raw,
    droppedItems: 0,
    invalidReason: "",
  };
}

export function isProjectStorageAvailable(): boolean {
  return readStoredProject().status !== "unavailable";
}

/** Read the saved project from LocalStorage. Empty when nothing is stored. */
export function loadProject(): ProjectData {
  const storage = getProjectStorage();
  if (storage === null) return emptyProject();
  try {
    return parseProject(storage.getItem(PROJECT_STORAGE_KEY));
  } catch {
    return emptyProject();
  }
}

/** Persist a whole project to LocalStorage. Never throws. */
export function saveProject(project: ProjectData): void {
  const storage = getProjectStorage();
  if (storage === null) return;
  try {
    storage.setItem(PROJECT_STORAGE_KEY, serializeProject(project));
  } catch {
    // Storage full or unavailable: the page must not crash.
  }
}

/**
 * Append one item to the saved project in LocalStorage and return the
 * updated project. The item gains an id, quantity 1, and the
 * "General" room. Saving is explicit only — called from the "Add to
 * Project" button on a calculator page.
 */
export function addItemToProject(item: Omit<ProjectItem, "id" | "quantity" | "room">): ProjectData {
  const project = loadProject();
  project.items.push({
    ...item,
    id: newItemId(),
    quantity: 1,
    room: DEFAULT_ROOM,
  });
  saveProject(project);
  return project;
}

export interface ProjectItemPatch {
  label?: string;
  quantity?: number;
  costUsd?: number;
  room?: string;
}

/**
 * Edit one saved item by id. Quantity is clamped to a whole number
 * of at least 1; a non-finite cost (NaN, from an emptied price field)
 * clears the price; a missing item leaves the project unchanged.
 * Editing the unit price clears the partial-cost flag, label, and
 * detail: the edited price is the user's own figure, no longer the
 * calculator's partial output (ADR-16). Editing only the label,
 * quantity, or room leaves the partial flag untouched.
 * Returns the updated project.
 */
export function updateProjectItem(id: string, patch: ProjectItemPatch): ProjectData {
  const project = loadProject();
  const item = project.items.find((entry) => entry.id === id);
  if (item) {
    if (patch.label !== undefined && patch.label !== "") {
      item.label = patch.label;
    }
    if (patch.quantity !== undefined) {
      item.quantity = Math.max(1, Math.floor(patch.quantity) || 1);
    }
    if (patch.costUsd !== undefined) {
      item.costUsd =
        Number.isFinite(patch.costUsd) && patch.costUsd >= 0 ? patch.costUsd : undefined;
      // A user-edited price replaces the calculator's figure: the
      // partial flag no longer describes this cost.
      item.costPartial = undefined;
      item.costLabel = undefined;
      item.costDetail = undefined;
    }
    if (patch.room !== undefined && patch.room !== "") {
      item.room = patch.room;
    }
    saveProject(project);
  }
  return project;
}

/** Remove one saved item by id. Returns the updated project. */
export function removeProjectItem(id: string): ProjectData {
  const project = loadProject();
  const index = project.items.findIndex((entry) => entry.id === id);
  if (index >= 0) {
    project.items.splice(index, 1);
    saveProject(project);
  }
  return project;
}

/** Remove one saved item by index. Returns the updated project. */
export function removeItemFromProject(index: number): ProjectData {
  const project = loadProject();
  project.items.splice(index, 1);
  saveProject(project);
  return project;
}

/** Clear all saved items. Returns an empty project. */
export function clearProject(): ProjectData {
  const project = emptyProject();
  saveProject(project);
  return project;
}

// ---------------------------------------------------------------------------
// JSON backup / restore (Phase 17C-A — My Project data portability).
// ---------------------------------------------------------------------------
//
// The stored value is already a complete, self-describing JSON document
// (serializeProject), so a backup is that document as a file the user
// holds, and a restore is that file read back entirely in the browser:
// no upload, no server, no account, no network request at any point.
//
// Restore is deliberately STRICTER than parseProject about shape:
// parseProject is forgiving by design (corrupt stored data must never
// crash the page), but a user importing the wrong file must get a
// visible rejection, not a silently empty project. validateProjectBackup
// therefore rejects the whole file — leaving the saved project
// untouched — on malformed JSON, an unsupported schema version, a
// wrong structure, a non-finite number, an oversized file, or a field
// beyond the generous caps below. Restored objects are built
// field-by-field from a validated allowlist; raw parsed JSON is never
// merged onto a live object, so a hostile file cannot inject
// __proto__/constructor/prototype keys or HTML that executes (imported
// strings are data only — the page renders every project string with
// textContent, never innerHTML).
//
// Unknown keys are IGNORED, not rejections: a file that carries extra
// fields (including __proto__/constructor/prototype) still restores,
// with the unrecognized fields dropped. Only the file itself can be
// rejected. That distinction matters: lossless supported project data
// is never discarded, while unsupported or malicious fields never
// reach the restored project.
//
// Compatibility contract (QA-17CA-R2-03): the validator accepts
// exactly what the application can save, and restores it exactly.
// The save/edit paths (updateProjectItem, parseProject) place no
// upper bound on label length, room length, project-name length,
// item count, line count, warning count, quantity, unit cost, or
// saved date — so the validator imposes no per-field caps at all:
// any value those paths can save must either restore directly or,
// when the whole file exceeds the one genuine resource limit below,
// be offered the non-destructive recovery copy (the raw stored
// document, verbatim) instead of a rejection that strands data.
// Nothing is ever silently truncated, clamped, deleted, or
// rewritten, and no guidance ever suggests deleting the only copy
// of a user's data. HomeDIYCalc supports one saved project; there
// is no multi-project management, and "split the project" is never
// an answer.
//
// The validator still rejects what the application cannot produce
// and cannot use: documents of an unsupported schema version,
// wrong-typed or missing required fields, an empty calculator slug
// or label, a quantity that is not a whole number of at least 1, a
// cost that is not a finite amount of at least 0, or a saved date
// that is not a finite number of at least 0. The one remaining
// hard bound is the file size: 5 MB, the typical per-origin
// LocalStorage quota, so any project the browser could store can
// also be backed up and restored directly. A generated backup is
// validated before it is offered, so a project that genuinely
// exceeds the file-size limit is never reported as successfully
// backed up — the user gets the recovery copy and an explicit
// message, and the saved project is left untouched.

/**
 * Maximum backup file size in bytes (5 MB — the typical per-origin
 * LocalStorage quota, so any project the browser could store can also
 * be backed up and restored).
 */
export const PROJECT_BACKUP_MAX_FILE_BYTES = 5_000_000;

export type ProjectBackupValidation =
  { ok: true; project: ProjectData } | { ok: false; error: string };

function backupError(message: string): ProjectBackupValidation {
  return { ok: false, error: message };
}

/**
 * Validate one backup item strictly and build it from a validated
 * allowlist — unknown keys (including __proto__, constructor, and
 * prototype) are dropped, never copied. Returns an error naming the
 * item index when the item is malformed; the whole file is then
 * rejected. Version 1 items (no id/quantity/room) gain defaults,
 * exactly as parseProject migrates them. Duplicate ids gain a fresh
 * id so every restored item keeps a stable, unique handle.
 */
function validateBackupItem(
  raw: unknown,
  index: number,
  seenIds: Set<string>,
): { ok: true; item: ProjectItem } | { ok: false; error: string } {
  const fail = (detail: string) => ({
    ok: false as const,
    error: `Item ${index + 1} is invalid: ${detail}.`,
  });
  if (!isRecord(raw)) return fail("it is not an object");
  if (typeof raw.calculatorSlug !== "string" || raw.calculatorSlug === "") {
    return fail("it has no calculator");
  }
  if (typeof raw.label !== "string" || raw.label === "") {
    return fail("it has no label");
  }
  if (!Array.isArray(raw.lines)) return fail("its details are not a list");
  for (const line of raw.lines) {
    if (typeof line !== "string") return fail("one of its detail lines is not text");
  }
  if (typeof raw.savedAt !== "number" || !Number.isFinite(raw.savedAt) || raw.savedAt < 0) {
    return fail("its saved date is missing or invalid");
  }
  let quantity = 1;
  if (raw.quantity !== undefined) {
    if (typeof raw.quantity !== "number" || !Number.isInteger(raw.quantity) || raw.quantity < 1) {
      return fail("its quantity is not a whole number of at least 1");
    }
    quantity = raw.quantity;
  }
  let costUsd: number | undefined;
  if (raw.costUsd !== undefined) {
    if (typeof raw.costUsd !== "number" || !Number.isFinite(raw.costUsd) || raw.costUsd < 0) {
      return fail("its cost is not a valid amount");
    }
    costUsd = raw.costUsd;
  }
  const costPartial = costUsd !== undefined && raw.costPartial === true;
  let costLabel: string | undefined;
  let costDetail: string | undefined;
  if (raw.costLabel !== undefined) {
    if (typeof raw.costLabel !== "string") return fail("its cost label is not text");
    if (costPartial && raw.costLabel !== "") costLabel = raw.costLabel;
  }
  if (raw.costDetail !== undefined) {
    if (typeof raw.costDetail !== "string") return fail("its cost detail is not text");
    if (costPartial && raw.costDetail !== "") costDetail = raw.costDetail;
  }
  let warnings: string[] | undefined;
  if (raw.warnings !== undefined) {
    if (!Array.isArray(raw.warnings)) return fail("its warnings are not a list");
    for (const warning of raw.warnings) {
      if (typeof warning !== "string" || warning === "") {
        return fail("one of its warnings is not text");
      }
    }
    if (raw.warnings.length > 0) warnings = raw.warnings as string[];
  }
  // An unknown or malformed safety-review marker never reads as
  // reviewed: it normalizes to undefined, exactly as parseProject
  // handles it (QA-16A-06).
  const stairSafetyVersion =
    raw.stairSafetyVersion === STAIR_SAFETY_VERSION ? STAIR_SAFETY_VERSION : undefined;
  let room = DEFAULT_ROOM;
  if (raw.room !== undefined) {
    if (typeof raw.room !== "string") return fail("its room is not text");
    if (raw.room !== "") room = raw.room;
  }
  let id: string;
  if (typeof raw.id === "string" && raw.id !== "") {
    id = seenIds.has(raw.id) ? newItemId() : raw.id;
  } else if (raw.id === undefined || raw.id === "") {
    // Missing (version 1) or empty id, exactly as parseProject
    // migrates it: the item gains a fresh id instead of being lost.
    id = newItemId();
  } else {
    return fail("its id is not valid text");
  }
  seenIds.add(id);
  return {
    ok: true,
    item: {
      id,
      calculatorSlug: raw.calculatorSlug,
      label: raw.label,
      lines: raw.lines as string[],
      quantity,
      costUsd,
      costPartial: costPartial ? true : undefined,
      costLabel,
      costDetail,
      warnings,
      stairSafetyVersion,
      room,
      savedAt: raw.savedAt,
    },
  };
}

/**
 * Strictly validate backup file text. Returns the restored project on
 * success, or a short user-facing error on any failure — in which case
 * the caller must leave the saved project untouched. `byteLength` is
 * the file's byte size when the caller already knows it (File.size);
 * otherwise it is measured from the text. Supported versions are 1
 * and 2, matching parseProject; anything else is rejected as
 * unsupported instead of silently returning an empty project.
 */
export function validateProjectBackup(text: string, byteLength?: number): ProjectBackupValidation {
  const bytes = byteLength ?? new TextEncoder().encode(text).length;
  if (bytes > PROJECT_BACKUP_MAX_FILE_BYTES) {
    return backupError(
      "That backup file is too large (over 5 MB). It may not be a HomeDIYCalc project backup.",
    );
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return backupError("That file is not valid JSON. It may not be a HomeDIYCalc project backup.");
  }
  if (!isRecord(parsed)) {
    return backupError("That file is not a HomeDIYCalc project backup.");
  }
  if (parsed.version !== 1 && parsed.version !== PROJECT_SCHEMA_VERSION) {
    return backupError(
      "That backup was made by an unsupported version of HomeDIYCalc. Download a fresh backup from the My Project page.",
    );
  }
  if (!Array.isArray(parsed.items)) {
    return backupError("That file is not a HomeDIYCalc project backup (no item list).");
  }
  let name = DEFAULT_PROJECT_NAME;
  if (parsed.name !== undefined) {
    if (typeof parsed.name !== "string") {
      return backupError("That backup's project name is not text.");
    }
    if (parsed.name !== "") name = parsed.name;
  }
  const seenIds = new Set<string>();
  const items: ProjectItem[] = [];
  for (let index = 0; index < parsed.items.length; index++) {
    const validated = validateBackupItem(parsed.items[index], index, seenIds);
    if (!validated.ok) return backupError(validated.error);
    items.push(validated.item);
  }
  return { ok: true, project: { version: PROJECT_SCHEMA_VERSION, name, items } };
}

/**
 * Serialize a project for backup download. The output is the stored
 * document itself (schema version included), so a backup made today
 * restores exactly, including ids, saved dates, partial-cost fields,
 * warnings, and the Stair safety-review marker. Unicode is preserved
 * by JSON.stringify; no escaping or transformation is applied.
 */
export function exportProjectBackup(project: ProjectData): string {
  return serializeProject(project);
}

/**
 * Predictable, safe backup filename: only lowercase letters, digits,
 * hyphens, and dots; stamped in UTC so the same project downloaded
 * twice never silently overwrites the first file in the same minute.
 */
export function projectBackupFilename(now: Date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  const stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}-${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}`;
  return `homediycalc-project-backup-${stamp}.json`;
}

/**
 * Filename for a recovery copy: the raw stored document, downloaded
 * verbatim when the project exceeds the 5 MB restore limit. It is a
 * complete copy of the saved project, NOT a directly restorable
 * backup — the restore validator rejects files over 5 MB — so the
 * download status must say so plainly. The saved project is never
 * changed by downloading it.
 */
export function projectBackupRecoveryFilename(now: Date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  const stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}-${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}`;
  return `homediycalc-project-recovery-${stamp}.json`;
}

/**
 * Persist a project and verify the write read back identical. Returns
 * false when storage is unavailable or the write did not stick (for
 * example a full quota) — never throws. The current value is read
 * first: when it cannot be read, nothing is written, so unreadable
 * bytes are never replaced with a new project that cannot be verified
 * (QA-17CA-02).
 */
export function trySaveProject(project: ProjectData): boolean {
  const storage = getProjectStorage();
  if (storage === null) return false;
  try {
    storage.getItem(PROJECT_STORAGE_KEY);
    const serialized = serializeProject(project);
    storage.setItem(PROJECT_STORAGE_KEY, serialized);
    return storage.getItem(PROJECT_STORAGE_KEY) === serialized;
  } catch {
    return false;
  }
}

/**
 * Explicit outcome of a restore replacement. A boolean cannot tell
 * a kept previous project from an unverifiable one (QA-17CA-R2-02):
 * when the write succeeds but the read-back verification throws
 * and the rollback write throws too, the stored data is actually
 * the NEW project — the caller must report that honestly instead
 * of promising the previous project was kept.
 *
 * - "restored": the new project was written and the read-back
 *   verified it byte for byte.
 * - "not-restored": nothing was written — storage was
 *   unavailable, the current project could not be read, or it had
 *   changed since the confirmed snapshot.
 * - "failed-preserved": the replacement failed, and the previous
 *   stored value was verified to still be in place afterwards.
 * - "unverified": the replacement may or may not have happened and
 *   the previous project could not be verified — the caller must
 *   say so and must not promise the previous project was kept.
 *
 * LocalStorage gives no atomic multi-tab guarantee: two tabs can
 * interleave reads and writes, and the "changed" check only
 * compares against the snapshot the caller confirmed. The outcome
 * describes what this call observed, nothing stronger.
 */
export interface RestoreOutcome {
  status: "restored" | "not-restored" | "failed-preserved" | "unverified";
  reason:
    | "ok"
    | "storage-unavailable"
    | "unreadable"
    | "changed"
    | "write-failed"
    | "verification-failed"
    | "rollback-failed";
}

/** Roll back to `previous` after a failed restore and verify the rollback. */
function rollbackAfterFailedRestore(storage: Storage, previous: string | null): RestoreOutcome {
  try {
    if (previous === null) {
      storage.removeItem(PROJECT_STORAGE_KEY);
    } else {
      storage.setItem(PROJECT_STORAGE_KEY, previous);
    }
  } catch {
    return { status: "unverified", reason: "rollback-failed" };
  }
  let after: string | null;
  try {
    after = storage.getItem(PROJECT_STORAGE_KEY);
  } catch {
    return { status: "unverified", reason: "verification-failed" };
  }
  return after === previous
    ? { status: "failed-preserved", reason: "write-failed" }
    : { status: "unverified", reason: "verification-failed" };
}

/**
 * Replace the saved project with a validated backup, verifying the
 * write read back identical. `expectedRaw` is the raw stored value
 * the caller confirmed when the restore summary was shown (null
 * when nothing was stored then): when the current stored value
 * differs from it, the project changed after confirmation and
 * nothing is written — the caller must ask for a fresh
 * confirmation. Omitting it skips the change check. When the
 * current project cannot even be read (storage blocked), nothing is
 * written at all — unreadable bytes are never replaced with a new
 * project. On any failure after the write, the previous stored value
 * is restored and verified before the outcome promises it was kept.
 * Never throws.
 */
export function replaceProjectFromBackup(
  project: ProjectData,
  expectedRaw?: string | null,
): RestoreOutcome {
  const storage = getProjectStorage();
  if (storage === null) return { status: "not-restored", reason: "storage-unavailable" };
  let current: string | null;
  try {
    current = storage.getItem(PROJECT_STORAGE_KEY);
  } catch {
    // The current project cannot be read: do not overwrite bytes we
    // could not read back (QA-17CA-02).
    return { status: "not-restored", reason: "unreadable" };
  }
  if (expectedRaw !== undefined) {
    // null (or "") means "nothing was stored when the summary was
    // shown": any stored value since then is a change. A stored
    // empty string counts as empty, matching the loader.
    const expectedEmpty = expectedRaw === null || expectedRaw === "";
    const currentEmpty = current === null || current === "";
    if (expectedEmpty !== currentEmpty || (!expectedEmpty && current !== expectedRaw)) {
      return { status: "not-restored", reason: "changed" };
    }
  }
  const serialized = serializeProject(project);
  try {
    storage.setItem(PROJECT_STORAGE_KEY, serialized);
  } catch {
    // The write failed outright, so the previous value was most
    // likely never replaced — but only promise it was kept after a
    // verification read confirms it is still there.
    let after: string | null;
    try {
      after = storage.getItem(PROJECT_STORAGE_KEY);
    } catch {
      return { status: "unverified", reason: "verification-failed" };
    }
    return after === current
      ? { status: "failed-preserved", reason: "write-failed" }
      : { status: "unverified", reason: "verification-failed" };
  }
  let readBack: string | null;
  try {
    readBack = storage.getItem(PROJECT_STORAGE_KEY);
  } catch {
    // The write may have succeeded but cannot be confirmed: roll
    // back, and only promise the previous project when the rollback
    // itself verifies.
    return rollbackAfterFailedRestore(storage, current);
  }
  if (readBack === serialized) return { status: "restored", reason: "ok" };
  return rollbackAfterFailedRestore(storage, current);
}

// ---------------------------------------------------------------------------
// Restore selection sessions (QA-17CA-03).
// ---------------------------------------------------------------------------

/**
 * Minimal generation token for restore-file selections. The file read
 * is asynchronous, so an older selection can complete after a newer
 * one — or after Cancel. The page takes a token when a file is
 * chosen (beginSelection) and only lets that token's read become the
 * pending backup while it is still current (isCurrent); selecting a
 * new file or cancelling bumps the generation and orphans every
 * earlier token. Deterministic and DOM-free, so unit tests can drive
 * the exact orderings without timing.
 */
export class RestoreSession {
  private generation = 0;

  /** Start a new selection; returns its generation token. */
  beginSelection(): number {
    this.generation += 1;
    return this.generation;
  }

  /** True only for the token of the latest live selection. */
  isCurrent(token: number): boolean {
    return token === this.generation;
  }

  /** Invalidate every pending selection (e.g. Cancel). */
  invalidate(): void {
    this.generation += 1;
  }
}
