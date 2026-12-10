// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { SlabDiagram } from "./SlabDiagram";

const LABELS = ["Length", "Width", "Thickness", "Thickened edge depth", "Thickened edge width"];

/**
 * Queries are scoped to each render's container: this repo has no
 * global testing-library cleanup, so screen queries would see every
 * earlier render's labels too.
 */
function labelEl(container: HTMLElement, label: string): Element | null {
  return container.querySelector(`[data-diagram-label="${label}"]`);
}

describe("SlabDiagram", () => {
  it("renders all five input labels and an accessible svg", () => {
    const { container } = render(<SlabDiagram />);
    const svg = container.querySelector('[data-testid="slab-diagram"]');
    expect(svg).toBeTruthy();
    expect(svg?.getAttribute("role")).toBe("img");
    // Accessible name is the short "Slab section": a longer aria-label
    // containing input-label words ("thickness", "thickened edge
    // depth") would make getByLabel ambiguous in Playwright (the
    // Day 4 lesson). The full description lives in <desc>.
    expect(svg?.getAttribute("aria-label")).toBe("Slab section");
    expect(svg?.querySelector("desc")?.textContent).toContain("cross-section");
    expect(svg?.querySelector("desc")?.textContent).toContain("thickened edge");
    expect(svg?.querySelector("desc")?.textContent).toContain("not to scale");
    expect(svg?.querySelector("title")?.textContent).toBe("Slab section");
    for (const label of LABELS) {
      expect(labelEl(container, label)?.textContent).toBe(label);
    }
  });

  it("highlights only the focused field's label", () => {
    const { container, rerender } = render(<SlabDiagram highlight="thickness" />);
    expect(labelEl(container, "Thickness")?.getAttribute("data-highlighted")).toBe("true");
    expect(labelEl(container, "Length")?.getAttribute("data-highlighted")).toBeNull();
    rerender(<SlabDiagram highlight="edgeDepth" />);
    expect(labelEl(container, "Thickened edge depth")?.getAttribute("data-highlighted")).toBe(
      "true",
    );
    expect(labelEl(container, "Thickness")?.getAttribute("data-highlighted")).toBeNull();
    rerender(<SlabDiagram highlight="edgeWidth" />);
    expect(labelEl(container, "Thickened edge width")?.getAttribute("data-highlighted")).toBe(
      "true",
    );
    expect(labelEl(container, "Thickened edge depth")?.getAttribute("data-highlighted")).toBeNull();
  });

  it("ignores a highlight id with no label in the drawing", () => {
    const { container } = render(<SlabDiagram highlight="waste" />);
    for (const label of LABELS) {
      expect(labelEl(container, label)?.getAttribute("data-highlighted")).toBeNull();
    }
  });
});
