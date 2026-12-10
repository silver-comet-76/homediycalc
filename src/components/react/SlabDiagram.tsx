/**
 * Labeled SVG slab diagram for the Concrete Slab Calculator
 * (Phase 18 Day 8 — third in the Owner's 2026-12-03 diagram
 * rollout after the Paint pilot and the Tile diagram: labeled SVG
 * diagrams, not photos).
 *
 * Rendered by the shared GenericCalculator island beside the Slab
 * inputs, so it can highlight the label of the field being edited.
 * Labels match the input labels: "Length", "Width", "Thickness",
 * and the optional "Thickened edge depth" / "Thickened edge width"
 * (the inputs add "(optional)").
 *
 * Drawing (viewBox 0 0 360 330, two panels, same visual language as
 * RoomDiagram / TileDiagram — slate strokes #334155, slate fills,
 * measured dimensions in brand-600 #c2410c): the slab from above
 * (length along the bottom, width up the side) above a cross-section
 * showing the slab thickness and the optional thickened edge (a
 * deeper band around the perimeter). The section is not to scale —
 * a real 4 in thickness against a 20 ft length would be invisible —
 * and the thickened edge is drawn even though it is optional, so
 * users who have one can see which measurements it needs; the
 * caption says to leave it empty for a flat slab.
 */

export type SlabDiagramField = "length" | "width" | "thickness" | "edgeDepth" | "edgeWidth";

interface SlabDiagramProps {
  /**
   * Field id whose label is highlighted (the field the user is
   * editing), or null for none. Any id outside the five slab fields
   * is ignored — e.g. "waste" has no label in the drawing.
   */
  highlight?: string | null;
}

interface LabelDef {
  id: SlabDiagramField;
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
    y: 162,
    fontSize: 13,
    pill: { x: 127, y: 146, w: 56, h: 22 },
  },
  {
    id: "width",
    text: "Width",
    x: 304,
    y: 78,
    fontSize: 13,
    rotate: { cx: 304, cy: 78 },
    pill: { x: 278, y: 62, w: 52, h: 22 },
  },
  {
    id: "thickness",
    text: "Thickness",
    x: 306,
    y: 221,
    fontSize: 13,
    rotate: { cx: 306, cy: 221 },
    pill: { x: 266, y: 205, w: 80, h: 22 },
  },
  {
    id: "edgeDepth",
    text: "Thickened edge depth",
    x: 20,
    y: 239,
    fontSize: 12,
    rotate: { cx: 20, cy: 239 },
    pill: { x: -52, y: 223, w: 144, h: 20 },
  },
  {
    id: "edgeWidth",
    text: "Thickened edge width",
    x: 118,
    y: 308,
    fontSize: 12,
    pill: { x: 46, y: 292, w: 144, h: 20 },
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

export function SlabDiagram({ highlight }: SlabDiagramProps) {
  return (
    <figure className="mx-auto w-full max-w-md">
      <svg
        viewBox="0 0 360 330"
        className="h-auto w-full rounded-lg border border-slate-200 bg-white"
        role="img"
        // Accessible name is deliberately short: a longer aria-label
        // containing input-label words ("thickness", "thickened edge
        // depth") makes Playwright getByLabel ambiguous (the Day 4
        // lesson). The full description is in <desc>.
        aria-label="Slab section"
        data-testid="slab-diagram"
      >
        <title>Slab section</title>
        <desc>
          A concrete slab seen from above with its length and width marked, above a cross-section
          showing the slab thickness and the optional thickened edge around the perimeter, with its
          depth and width marked. Measure the length and width inside the forms, then the thickness;
          leave the thickened edge empty for a flat slab. The cross-section is not to scale.
        </desc>
        <defs>
          <marker
            id="arr-slab"
            markerWidth="8"
            markerHeight="8"
            refX="4"
            refY="4"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 8 4 L 0 8 z" fill="#334155" />
          </marker>
        </defs>

        {/* Slab from above */}
        <rect
          x="50"
          y="28"
          width="210"
          height="100"
          fill="#e2e8f0"
          stroke="#334155"
          strokeWidth="2"
        />
        <text x="58" y="46" fontSize="11" fill="#64748b">
          Slab from above
        </text>
        {/* Length, below the slab */}
        <line
          x1="50"
          y1="144"
          x2="260"
          y2="144"
          stroke="#334155"
          strokeWidth="1.5"
          markerStart="url(#arr-slab)"
          markerEnd="url(#arr-slab)"
        />
        {/* Width, right of the slab */}
        <line
          x1="282"
          y1="28"
          x2="282"
          y2="128"
          stroke="#334155"
          strokeWidth="1.5"
          markerStart="url(#arr-slab)"
          markerEnd="url(#arr-slab)"
        />

        {/* Cross-section: flat slab with a thickened edge each side */}
        <text x="50" y="196" fontSize="11" fill="#64748b">
          Cross-section
        </text>
        <polygon
          points="50,210 270,210 270,268 234,268 234,232 86,232 86,268 50,268"
          fill="#e2e8f0"
          stroke="#334155"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* Ground line under the section */}
        <line x1="42" y1="268" x2="278" y2="268" stroke="#94a3b8" strokeWidth="1.5" />
        {/* Thickness, right of the section (top face to underside) */}
        <line
          x1="284"
          y1="210"
          x2="284"
          y2="232"
          stroke="#334155"
          strokeWidth="1.5"
          markerStart="url(#arr-slab)"
          markerEnd="url(#arr-slab)"
        />
        {/* Thickened edge depth, left of the section */}
        <line
          x1="36"
          y1="210"
          x2="36"
          y2="268"
          stroke="#334155"
          strokeWidth="1.5"
          markerStart="url(#arr-slab)"
          markerEnd="url(#arr-slab)"
        />
        {/* Thickened edge width, below the left edge band */}
        <line x1="50" y1="274" x2="50" y2="284" stroke="#334155" strokeWidth="1.5" />
        <line x1="86" y1="274" x2="86" y2="284" stroke="#334155" strokeWidth="1.5" />
        <line
          x1="50"
          y1="282"
          x2="86"
          y2="282"
          stroke="#334155"
          strokeWidth="1.5"
          markerStart="url(#arr-slab)"
          markerEnd="url(#arr-slab)"
        />

        {LABELS.map((label) => (
          <DiagramLabel key={label.id} label={label} highlighted={highlight === label.id} />
        ))}
      </svg>
      <figcaption className="mt-2 text-sm text-slate-500">
        Measure the slab length and width inside the forms, then the thickness. The thickened edge
        is optional — leave it empty for a flat slab. Cross-section not to scale.
      </figcaption>
    </figure>
  );
}
