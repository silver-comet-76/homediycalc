// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { RoomDiagram } from "./RoomDiagram";

const LABELS = ["Room length", "Room width", "Wall height", "Doors", "Windows"];

/**
 * Queries are scoped to each render's container: this repo has no
 * global testing-library cleanup, so screen queries would see every
 * earlier render's labels too.
 */
function labelEl(container: HTMLElement, label: string): Element | null {
  return container.querySelector(`[data-diagram-label="${label}"]`);
}

describe("RoomDiagram", () => {
  it("renders all five input labels and an accessible svg", () => {
    const { container } = render(<RoomDiagram />);
    const svg = container.querySelector('[data-testid="room-diagram"]');
    expect(svg).toBeTruthy();
    expect(svg?.getAttribute("role")).toBe("img");
    // Accessible name is the short "Room diagram": a longer aria-label
    // containing input-label words ("room length", "wall height") made
    // getByLabel("Room length") ambiguous in Playwright (strict mode).
    // The full description lives in <desc>, not in the name.
    expect(svg?.getAttribute("aria-label")).toBe("Room diagram");
    expect(svg?.querySelector("desc")?.textContent).toContain("Floor plan");
    expect(svg?.querySelector("desc")?.textContent).toContain("wall height");
    expect(svg?.querySelector("title")?.textContent).toBe("Room diagram");
    expect(svg?.querySelector("desc")).toBeTruthy();
    for (const label of LABELS) {
      expect(labelEl(container, label)?.textContent).toBe(label);
    }
  });

  it("highlights only the focused field's label", () => {
    const { container, rerender } = render(<RoomDiagram highlight="length" />);
    expect(labelEl(container, "Room length")?.getAttribute("data-highlighted")).toBe("true");
    expect(labelEl(container, "Room width")?.getAttribute("data-highlighted")).toBeNull();
    rerender(<RoomDiagram highlight="doors" />);
    expect(labelEl(container, "Doors")?.getAttribute("data-highlighted")).toBe("true");
    expect(labelEl(container, "Room length")?.getAttribute("data-highlighted")).toBeNull();
  });

  it("ignores a highlight id with no label in the drawing", () => {
    const { container } = render(<RoomDiagram highlight="coats" />);
    for (const label of LABELS) {
      expect(labelEl(container, label)?.getAttribute("data-highlighted")).toBeNull();
    }
  });
});
