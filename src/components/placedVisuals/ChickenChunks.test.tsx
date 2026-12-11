import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { getIngredient } from "../../data/ingredients";
import { IngredientPieceVisual } from "../IngredientPieceVisual";
import { ChickenChunks } from "./ChickenChunks";
import { CHICKEN_CHUNKS, CHICKEN_GLYPH_DIAMETER_RATIO, CHICKEN_PALETTE, chickenBakeState } from "./chickenChunksData";
import { renderPlacedVisual } from "./registry";

describe("ChickenChunks (#824 Cycle 27)", () => {
  it("draws three boneless pieces, self-contained and hidden from assistive tech", () => {
    const { container } = render(<ChickenChunks />);
    const svg = container.querySelector('svg[data-ingredient-visual="chicken-chunks"]')!;
    expect(svg.getAttribute("viewBox")).toBe("0 0 64 64");
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    expect(svg.querySelectorAll('[data-chicken-part="body"]')).toHaveLength(3);
    expect(svg.querySelectorAll('[data-chicken-part="fibre"]')).toHaveLength(3);
    expect(container.innerHTML).not.toMatch(/\sid=|url\(#|<defs|Gradient/);
  });

  it("keeps every outline inside the viewBox", () => {
    for (const chunk of CHICKEN_CHUNKS) {
      for (const value of chunk.bodyD.match(/-?\d+(\.\d+)?/g)!.map(Number)) {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(64);
      }
    }
  });

  it("is generously sized relative to the dough", () => {
    expect(CHICKEN_GLYPH_DIAMETER_RATIO).toBe(0.34);
  });

  it.each([
    [0, "raw"],
    [0.24, "raw"],
    [0.25, "warming"],
    [0.65, "roasted"],
    [1, "roasted"],
    [1.25, "charred"],
    [2, "charred"],
  ] as const)("bakeHeat %s -> %s", (heat, state) => {
    expect(chickenBakeState(heat)).toBe(state);
    const { container } = render(<ChickenChunks bakeHeat={heat} />);
    expect(container.querySelector("svg")!.getAttribute("data-chicken-bake-state")).toBe(state);
    expect(container.querySelector('[data-chicken-part="face"]')!.getAttribute("fill")).toBe(CHICKEN_PALETTE[state].face);
  });

  it("is used on the pizza surface with bake heat, while the selection surface keeps the emoji", () => {
    expect(renderPlacedVisual("chicken", 1)?.props).toEqual({ bakeHeat: 1 });
    const ingredient = getIngredient("chicken")!;
    expect(render(<IngredientPieceVisual ingredient={ingredient} />).container.querySelector('svg[data-ingredient-visual="chicken-chunks"]')).not.toBeNull();
    const selection = render(<IngredientPieceVisual ingredient={ingredient} surface="selection" />).container;
    expect(selection.querySelector('svg[data-ingredient-visual="chicken-chunks"]')).toBeNull();
    expect(selection.textContent).toContain("\u{1F357}");
  });
});
