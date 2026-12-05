// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { TileDiagram } from "./TileDiagram";

const LABELS = ["Length", "Width", "Tile length", "Tile width", "Grout joint width"];

/**
 * Queries are scoped to each render's container: this repo has no
 * global testing-library cleanup, so screen queries would see every
 * earlier render's labels too.
 */
function labelEl(container: HTMLElement, label: string): Element | null {
  return container.querySelector(`[data-diagram-label="${label}"]`);
}

describe("TileDiagram", () => {
  it("renders all five input labels and an accessible svg", () => {
    const { container } = render(<TileDiagram />);
    const svg = container.querySelector('[data-testid="tile-diagram"]');
    expect(svg).toBeTruthy();
    expect(svg?.getAttribute("role")).toBe("img");
    // Accessible name is the short "Tile layout": a longer aria-label
    // containing input-label words ("tile length", "grout joint
    // width") would make getByLabel ambiguous in Playwright (the
    // Day 4 lesson). The full description lives in <desc>.
    expect(svg?.getAttribute("aria-label")).toBe("Tile layout");
    expect(svg?.querySelector("desc")?.textContent).toContain("tiled floor or wall");
    expect(svg?.querySelector("desc")?.textContent).toContain("grout joint");
    expect(svg?.querySelector("title")?.textContent).toBe("Tile layout");
    for (const label of LABELS) {
      expect(labelEl(container, label)?.textContent).toBe(label);
    }
  });

  it("highlights only the focused field's label", () => {
    const { container, rerender } = render(<TileDiagram highlight="tileLength" />);
    expect(labelEl(container, "Tile length")?.getAttribute("data-highlighted")).toBe("true");
    expect(labelEl(container, "Tile width")?.getAttribute("data-highlighted")).toBeNull();
    rerender(<TileDiagram highlight="joint" />);
    expect(labelEl(container, "Grout joint width")?.getAttribute("data-highlighted")).toBe("true");
    expect(labelEl(container, "Tile length")?.getAttribute("data-highlighted")).toBeNull();
  });

  it("ignores a highlight id with no label in the drawing", () => {
    const { container } = render(<TileDiagram highlight="waste" />);
    for (const label of LABELS) {
      expect(labelEl(container, label)?.getAttribute("data-highlighted")).toBeNull();
    }
  });
});
