/**
 * Labeled SVG room diagram for the Paint Calculator (Phase 18 Day 4
 * pilot — Owner decision 2026-12-03: labeled SVG diagrams, not photos).
 *
 * Rendered by the shared GenericCalculator island beside the Room
 * dimensions inputs, so it follows the active mode (Room dimensions
 * only — the Known wall area mode has no room to draw) and can
 * highlight the label of the field being edited. Labels match the
 * input labels exactly: "Room length", "Room width", "Wall height",
 * "Doors", "Windows".
 *
 * Drawing (viewBox 0 0 360 272, two panels, same visual language as
 * the guide-section diagrams in MeasurementDiagram.astro — slate
 * strokes #334155, slate fills, teal reserved for other diagrams):
 * a floor plan (length along the bottom, width up the side, a door
 * gap with swing and a window in the top wall) above a wall elevation
 * (one long wall, height up the side, with an unlabelled door and
 * window opening — the doors and windows are labelled once, in the
 * plan). The three measured dimensions use brand-600 #c2410c
 * (DESIGN.md "Tape-Measure Orange"); the door/window markers are
 * slate until highlighted. The drawing invents no measurement the
 * calculator does not use: the elevation's width is the room's
 * length, so it carries no second length label.
 */

export type RoomDiagramField = "length" | "width" | "height" | "doors" | "windows";

interface RoomDiagramProps {
  /**
   * Field id whose label is highlighted (the field the user is
   * editing), or null for none. Any id outside the five room fields
   * is ignored — e.g. "coats" has no label in the drawing.
   */
  highlight?: string | null;
}

interface LabelDef {
  id: RoomDiagramField;
  text: string;
  x: number;
  y: number;
  fontSize: number;
  /** True for the measured dimensions (brand-600 always); door/window markers are slate until highlighted. */
  dimension: boolean;
  /** Rotation centre for the side labels (same as the text position). */
  rotate?: { cx: number; cy: number };
  /** Highlight pill rect, in the label's local (pre-rotation) frame. */
  pill: { x: number; y: number; w: number; h: number };
}

const LABELS: LabelDef[] = [
  {
    id: "length",
    text: "Room length",
    x: 155,
    y: 174,
    fontSize: 13,
    dimension: true,
    pill: { x: 109, y: 158, w: 92, h: 22 },
  },
  {
    id: "width",
    text: "Room width",
    x: 300,
    y: 74,
    fontSize: 13,
    dimension: true,
    rotate: { cx: 300, cy: 74 },
    pill: { x: 256, y: 58, w: 88, h: 22 },
  },
  {
    id: "height",
    text: "Wall height",
    x: 300,
    y: 228,
    fontSize: 13,
    dimension: true,
    rotate: { cx: 300, cy: 228 },
    pill: { x: 254, y: 212, w: 92, h: 22 },
  },
  {
    id: "doors",
    text: "Doors",
    x: 173,
    y: 140,
    fontSize: 12,
    dimension: false,
    pill: { x: 151, y: 123, w: 44, h: 20 },
  },
  {
    id: "windows",
    text: "Windows",
    x: 130,
    // Baseline 66 (was 48): the label's box (y 35–52) overlapped the
    // "Floor plan" caption's box (y 34–49) by ~6 px, rendering as
    // "Floor plaWindows" on the live page. Nudged down 18 px so its box
    // (y 53–70) clears the caption with a ~4 px gap; still centred on
    // the window in the top wall (x 105–155) and clear of the door
    // swing arc below (starts y 76).
    y: 66,
    fontSize: 12,
    dimension: false,
    pill: { x: 102, y: 51, w: 56, h: 20 },
  },
];

function DiagramLabel({ label, highlighted }: { label: LabelDef; highlighted: boolean }) {
  const fill = label.dimension || highlighted ? "#c2410c" : "#334155";
  const text = (
    <text
      x={label.x}
      y={label.y}
      textAnchor="middle"
      fontSize={label.fontSize}
      fontWeight={highlighted ? 700 : 600}
      fill={fill}
      data-diagram-label={label.text}
      data-highlighted={highlighted ? "true" : undefined}
    >
      {label.text}
    </text>
  );
  const pill = highlighted ? (
    <rect
      x={label.pill.x}
      y={label.pill.y}
      width={label.pill.w}
      height={label.pill.h}
      rx={4}
      fill="#ffedd5"
      stroke="#c2410c"
      strokeWidth={1.5}
    />
  ) : null;
  if (label.rotate) {
    return (
      <g transform={`rotate(90 ${label.rotate.cx} ${label.rotate.cy})`}>
        {pill}
        {text}
      </g>
    );
  }
  return (
    <>
      {pill}
      {text}
    </>
  );
}

export function RoomDiagram({ highlight }: RoomDiagramProps) {
  return (
    <figure className="mx-auto w-full max-w-md">
      <svg
        viewBox="0 0 360 272"
        className="h-auto w-full rounded-lg border border-slate-200 bg-white"
        role="img"
        // Accessible name is deliberately short: a longer aria-label
        // containing input-label words ("room length", "wall height")
        // makes Playwright getByLabel("Room length") ambiguous
        // (strict-mode violation). The full description is in <desc>.
        aria-label="Room diagram"
        data-testid="room-diagram"
      >
        <title>Room diagram</title>
        <desc>
          Floor plan of a room with its length, width, door and window marked, and a wall elevation
          showing the wall height. Measure length and width at floor level, wall height floor to
          ceiling, and count the doors and windows.
        </desc>
        <defs>
          <marker
            id="arr-room"
            markerWidth="8"
            markerHeight="8"
            refX="4"
            refY="4"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 8 4 L 0 8 z" fill="#334155" />
          </marker>
        </defs>

        {/* Floor plan */}
        <rect
          x="50"
          y="28"
          width="210"
          height="92"
          fill="#e2e8f0"
          stroke="#334155"
          strokeWidth="2"
        />
        <text x="58" y="46" fontSize="11" fill="#64748b">
          Floor plan
        </text>
        {/* Window in the top wall */}
        <rect
          x="105"
          y="25"
          width="50"
          height="6"
          fill="#ffffff"
          stroke="#334155"
          strokeWidth="1.5"
        />
        {/* Door gap in the bottom wall, with leaf and swing */}
        <rect
          x="150"
          y="112"
          width="46"
          height="8"
          fill="#ffffff"
          stroke="#334155"
          strokeWidth="1.5"
        />
        <line x1="150" y1="120" x2="150" y2="76" stroke="#334155" strokeWidth="1.5" />
        <path d="M 150 76 A 44 44 0 0 1 194 120" fill="none" stroke="#334155" strokeWidth="1" />
        {/* Room length, below the plan */}
        <line
          x1="50"
          y1="156"
          x2="260"
          y2="156"
          stroke="#334155"
          strokeWidth="1.5"
          markerStart="url(#arr-room)"
          markerEnd="url(#arr-room)"
        />
        {/* Room width, right of the plan */}
        <line
          x1="282"
          y1="28"
          x2="282"
          y2="120"
          stroke="#334155"
          strokeWidth="1.5"
          markerStart="url(#arr-room)"
          markerEnd="url(#arr-room)"
        />

        {/* Wall elevation: one long wall (its width is the room length) */}
        <rect
          x="50"
          y="196"
          width="210"
          height="64"
          fill="#e2e8f0"
          stroke="#334155"
          strokeWidth="2"
        />
        <text x="58" y="212" fontSize="11" fill="#64748b">
          Wall — elevation
        </text>
        {/* Door opening (unlabelled — doors are labelled once, in the plan) */}
        <rect
          x="88"
          y="222"
          width="34"
          height="38"
          fill="#ffffff"
          stroke="#334155"
          strokeWidth="1.5"
        />
        {/* Window opening (unlabelled — windows are labelled once, in the plan) */}
        <rect
          x="168"
          y="212"
          width="44"
          height="28"
          fill="#ffffff"
          stroke="#334155"
          strokeWidth="1.5"
        />
        <line x1="190" y1="212" x2="190" y2="240" stroke="#334155" strokeWidth="1" />
        <line x1="168" y1="226" x2="212" y2="226" stroke="#334155" strokeWidth="1" />
        {/* Wall height, right of the elevation */}
        <line
          x1="282"
          y1="196"
          x2="282"
          y2="260"
          stroke="#334155"
          strokeWidth="1.5"
          markerStart="url(#arr-room)"
          markerEnd="url(#arr-room)"
        />

        {LABELS.map((label) => (
          <DiagramLabel key={label.id} label={label} highlighted={highlight === label.id} />
        ))}
      </svg>
      <figcaption className="mt-2 text-sm text-slate-500">
        Measure the room&apos;s length and width at floor level, the wall height floor to ceiling,
        and count the doors and windows.
      </figcaption>
    </figure>
  );
}
