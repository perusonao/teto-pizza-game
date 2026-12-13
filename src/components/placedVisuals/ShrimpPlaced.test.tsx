import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { getIngredient } from "../../data/ingredients";
import { IngredientPieceVisual } from "../IngredientPieceVisual";
import { ShrimpPlaced } from "./ShrimpPlaced";
import {
  SHRIMP_CURL_REACH,
  SHRIMP_GEOMETRY,
  SHRIMP_GLYPH_DIAMETER_RATIO,
  SHRIMP_PALETTE,
  SHRIMP_PLACEMENTS,
  SHRIMP_SEGMENT_STOPS,
  shrimpBakeState,
} from "./shrimpPlacedData";
import { renderPlacedVisual } from "./registry";

/** Every end / control point in a path string made of M, L, Q, A and Z commands (an arc contributes only its end point). */
function pathPoints(d: string): [number, number][] {
  const tokens = d.match(/[MLQAZ]|-?\d+(?:\.\d+)?/g) ?? [];
  const points: [number, number][] = [];
  let i = 0;
  while (i < tokens.length) {
    const cmd = tokens[i++];
    if (cmd === "Z") continue;
    const count = cmd === "Q" ? 4 : cmd === "A" ? 7 : 2;
    const args = tokens.slice(i, i + count).map(Number);
    i += count;
    for (let k = cmd === "A" ? 5 : 0; k + 1 < args.length; k += 2) points.push([args[k], args[k + 1]]);
  }
  return points;
}

describe("ShrimpPlaced (#824 Cycle 28)", () => {
  it("draws two peeled tail-on shrimp, self-contained and hidden from assistive tech", () => {
    const { container } = render(<ShrimpPlaced />);
    const svg = container.querySelector('svg[data-shrimp-placed="true"]')!;
    expect(svg.getAttribute("viewBox")).toBe("0 0 64 64");
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    // The catalogue pieceVisual name stays on the placed art so stage lookups by pieceVisual still match.
    expect(svg.getAttribute("data-ingredient-visual")).toBe("shrimp-curl");
    expect(svg.querySelectorAll("[data-shrimp]")).toHaveLength(2);
    expect(svg.querySelectorAll('[data-shrimp-part="body"]')).toHaveLength(2);
    expect(svg.querySelectorAll('[data-shrimp-part="back"]')).toHaveLength(2);
    expect(svg.querySelectorAll('[data-shrimp-part="tail"]')).toHaveLength(2);
    expect(svg.querySelectorAll('[data-shrimp-part="seam"]')).toHaveLength(2 * SHRIMP_SEGMENT_STOPS.length);
    expect(container.innerHTML).not.toMatch(/\sid=|url\(#|<defs|Gradient/);
  });

  it("keeps the curl geometry inside its declared reach and every shrimp inside the viewBox", () => {
    for (const d of [SHRIMP_GEOMETRY.bodyD, SHRIMP_GEOMETRY.tailD]) {
      for (const [x, y] of pathPoints(d)) expect(Math.hypot(x, y)).toBeLessThanOrEqual(SHRIMP_CURL_REACH);
    }
    for (const shrimp of SHRIMP_PLACEMENTS) {
      const reach = SHRIMP_CURL_REACH * shrimp.scale;
      expect(Math.min(shrimp.cx, shrimp.cy) - reach).toBeGreaterThanOrEqual(0);
      expect(Math.max(shrimp.cx, shrimp.cy) + reach).toBeLessThanOrEqual(64);
    }
  });

  it("is about real size: two curled shrimp in 30% of the dough", () => {
    expect(SHRIMP_GLYPH_DIAMETER_RATIO).toBe(0.3);
  });

  it.each([
    [0, "raw"],
    [0.24, "raw"],
    [0.25, "warmed"],
    [0.65, "cooked"],
    [1, "cooked"],
    [1.35, "charred"],
    [2, "charred"],
  ] as const)("bakeHeat %s -> %s", (heat, state) => {
    expect(shrimpBakeState(heat)).toBe(state);
    const { container } = render(<ShrimpPlaced bakeHeat={heat} />);
    expect(container.querySelector("svg")!.getAttribute("data-shrimp-state")).toBe(state);
    expect(container.querySelector('[data-shrimp-part="back"]')!.getAttribute("fill")).toBe(SHRIMP_PALETTE[state].back);
  });

  it("turns from translucent grey-pink to coral as it cooks, and singes only when over-baked", () => {
    expect(SHRIMP_PALETTE.raw.back).not.toBe(SHRIMP_PALETTE.cooked.back);
    expect(render(<ShrimpPlaced bakeHeat={1} />).container.querySelectorAll('[data-shrimp-part="singe"]')).toHaveLength(0);
    expect(render(<ShrimpPlaced bakeHeat={1.6} />).container.querySelectorAll('[data-shrimp-part="singe"]').length).toBeGreaterThan(0);
  });

  it("is used on the pizza surface with bake heat, while the selection surface keeps the shrimp-curl icon", () => {
    expect(renderPlacedVisual("shrimp", 1)?.props).toEqual({ bakeHeat: 1 });
    const ingredient = getIngredient("shrimp")!;
    expect(render(<IngredientPieceVisual ingredient={ingredient} />).container.querySelector('svg[data-shrimp-placed="true"]')).not.toBeNull();
    const selection = render(<IngredientPieceVisual ingredient={ingredient} surface="selection" />).container;
    expect(selection.querySelector('svg[data-shrimp-placed="true"]')).toBeNull();
    expect(selection.querySelector('svg[data-ingredient-visual="shrimp-curl"]')).not.toBeNull();
  });
});
