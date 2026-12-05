/**
 * Labeled SVG tile diagram for the Tile Calculator (Phase 18 Day 6 —
 * second in the Owner's 2026-12-03 diagram rollout after the Paint
 * pilot: labeled SVG diagrams, not photos).
 *
 * Rendered by the shared GenericCalculator island beside the Room
 * dimensions inputs, so it follows the active mode (Room dimensions
 * only — the Known area mode has no room length/width to draw) and
 * can highlight the label of the field being edited. Labels match
 * the input labels exactly: "Length", "Width", "Tile length",
 * "Tile width", "Grout joint width".
 *
 * Drawing (viewBox 0 0 360 330, two panels, same visual language as
 * RoomDiagram — slate strokes #334155, slate fills, measured
 * dimensions in brand-600 #c2410c): a tiled floor or wall (length
 * along the bottom, width up the side) above one enlarged tile pair
 * separated by a grout joint (tile length along the bottom, tile
 * width up the side, joint width bracketed above the gap). The
 * drawing invents no measurement the calculator does not use: the
 * grid is illustrative, not a tile count.
 */

export type TileDiagramField = "length" | "width" | "tileLength" | "tileWidth" | "joint";

interface TileDiagramProps {
  /**
   * Field id whose label is highlighted (the field the user is
   * editing), or null for none. Any id outside the five tile fields
   * is ignored — e.g. "waste" has no label in the drawing.
   */
  highlight?: string | null;
}

interface LabelDef {
  id: TileDiagramField;
  text: string;
  x: number;
  y: number;
  fontSize: number;
  /** Rotation centre for the side labels (same as the text position). */
  rotate?: { cx: number; cy: number };
  /** Highlight pill rect, in the label's local (pre-rotation) frame. */
  pill: { x: number; y: number; w: number; h: number };
}

const LABELS: LabelDef[] = [
  {
    id: "length",
    text: "Length",
    x: 155,
    y: 172,
    fontSize: 13,
    pill: { x: 127, y: 156, w: 56, h: 22 },
  },
  {
    id: "width",
    text: "Width",
    x: 304,
    y: 83,
    fontSize: 13,
    rotate: { cx: 304, cy: 83 },
    pill: { x: 278, y: 67, w: 52, h: 22 },
  },
  {
    id: "tileLength",
    text: "Tile length",
    x: 110,
    y: 318,
    fontSize: 13,
    pill: { x: 70, y: 302, w: 80, h: 22 },
  },
  {
    id: "tileWidth",
    text: "Tile width",
    x: 314,
    y: 253,
    fontSize: 13,
    rotate: { cx: 314, cy: 253 },
    pill: { x: 276, y: 237, w: 76, h: 22 },
  },
  {
    id: "joint",
    text: "Grout joint width",
    x: 166,
    y: 196,
    fontSize: 12,
    pill: { x: 108, y: 180, w: 116, h: 20 },
  },
];

function DiagramLabel({ label, highlighted }: { label: LabelDef; highlighted: boolean }) {
  const text = (
    <text
      x={label.x}
      y={label.y}
      textAnchor="middle"
      fontSize={label.fontSize}
      fontWeight={highlighted ? 700 : 600}
      fill="#c2410c"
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

export function TileDiagram({ highlight }: TileDiagramProps) {
  return (
    <figure className="mx-auto w-full max-w-md">
      <svg
        viewBox="0 0 360 330"
        className="h-auto w-full rounded-lg border border-slate-200 bg-white"
        role="img"
        // Accessible name is deliberately short: a longer aria-label
        // containing input-label words ("tile length", "grout joint
        // width") makes Playwright getByLabel ambiguous (the Day 4
        // lesson). The full description is in <desc>.
        aria-label="Tile layout"
        data-testid="tile-diagram"
      >
        <title>Tile layout</title>
        <desc>
          A tiled floor or wall with its length and width marked, above an enlarged pair of tiles
          showing the tile length, tile width, and the grout joint between them. Measure the floor
          or wall length and width in feet, and one tile and its grout joint in inches.
        </desc>
        <defs>
          <marker
            id="arr-tile"
            markerWidth="8"
            markerHeight="8"
            refX="4"
            refY="4"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 8 4 L 0 8 z" fill="#334155" />
          </marker>
        </defs>

        {/* Tiled floor or wall (grid is illustrative, not a count) */}
        <rect
          x="50"
          y="28"
          width="210"
          height="110"
          fill="#e2e8f0"
          stroke="#334155"
          strokeWidth="2"
        />
        {[92, 134, 176, 218].map((x) => (
          <line key={x} x1={x} y1="28" x2={x} y2="138" stroke="#94a3b8" strokeWidth="1.5" />
        ))}
        {[65, 101].map((y) => (
          <line key={y} x1="50" y1={y} x2="260" y2={y} stroke="#94a3b8" strokeWidth="1.5" />
        ))}
        <text x="58" y="46" fontSize="11" fill="#64748b">
          Floor or wall
        </text>
        {/* Length, below the tiled area */}
        <line
          x1="50"
          y1="154"
          x2="260"
          y2="154"
          stroke="#334155"
          strokeWidth="1.5"
          markerStart="url(#arr-tile)"
          markerEnd="url(#arr-tile)"
        />
        {/* Width, right of the tiled area */}
        <line
          x1="282"
          y1="28"
          x2="282"
          y2="138"
          stroke="#334155"
          strokeWidth="1.5"
          markerStart="url(#arr-tile)"
          markerEnd="url(#arr-tile)"
        />

        {/* Enlarged tile pair with a grout joint between them */}
        <rect
          x="60"
          y="218"
          width="100"
          height="70"
          fill="#e2e8f0"
          stroke="#334155"
          strokeWidth="2"
        />
        <rect
          x="172"
          y="218"
          width="100"
          height="70"
          fill="#e2e8f0"
          stroke="#334155"
          strokeWidth="2"
        />
        {/* The joint itself, between the two tiles */}
        <rect x="160" y="218" width="12" height="70" fill="#cbd5e1" />
        {/* Grout joint width bracket above the gap */}
        <line x1="160" y1="206" x2="160" y2="214" stroke="#334155" strokeWidth="1.5" />
        <line x1="172" y1="206" x2="172" y2="214" stroke="#334155" strokeWidth="1.5" />
        <line
          x1="160"
          y1="208"
          x2="172"
          y2="208"
          stroke="#334155"
          strokeWidth="1.5"
          markerStart="url(#arr-tile)"
          markerEnd="url(#arr-tile)"
        />
        {/* Tile length, below the left tile */}
        <line
          x1="60"
          y1="300"
          x2="160"
          y2="300"
          stroke="#334155"
          strokeWidth="1.5"
          markerStart="url(#arr-tile)"
          markerEnd="url(#arr-tile)"
        />
        {/* Tile width, right of the right tile */}
        <line
          x1="292"
          y1="218"
          x2="292"
          y2="288"
          stroke="#334155"
          strokeWidth="1.5"
          markerStart="url(#arr-tile)"
          markerEnd="url(#arr-tile)"
        />

        {LABELS.map((label) => (
          <DiagramLabel key={label.id} label={label} highlighted={highlight === label.id} />
        ))}
      </svg>
      <figcaption className="mt-2 text-sm text-slate-500">
        Measure the floor or wall length and width, then one tile and the grout joint between tiles.
      </figcaption>
    </figure>
  );
}
