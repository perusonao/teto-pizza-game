import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { getIngredient } from "../../data/ingredients";
import { IngredientPieceVisual } from "../IngredientPieceVisual";
import { ParsleyScatter } from "./ParsleyScatter";
import {
  PARSLEY_FLAKES,
  PARSLEY_GLYPH_DIAMETER_RATIO,
  PARSLEY_PALETTE,
  PARSLEY_SHAPE_REACH,
  PARSLEY_SHAPES,
  parsleyBakeState,
} from "./parsleyScatterData";
import { renderPlacedVisual } from "./registry";

function shapeReach(d: string): number {
  const nums = (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
  let max = 0;
  for (let i = 0; i + 1 < nums.length; i += 2) max = Math.max(max, Math.hypot(nums[i], nums[i + 1]));
  return max;
}

describe("ParsleyScatter (#824 Cycle 30)", () => {
  it("draws a pinch of chopped flat-leaf parsley, self-contained and hidden from assistive tech", () => {
    const { container } = render(<ParsleyScatter />);
    const svg = container.querySelector('svg[data-parsley-placed="true"]')!;
    expect(svg.getAttribute("viewBox")).toBe("0 0 64 64");
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    expect(svg.getAttribute("data-ingredient-visual")).toBe("parsley-scatter");
    expect(svg.querySelectorAll("[data-parsley-flake]")).toHaveLength(PARSLEY_FLAKES.length);
    expect(svg.querySelectorAll('[data-parsley-shape="leaf"]').length).toBeGreaterThanOrEqual(5);
    expect(svg.querySelectorAll('[data-parsley-shape="stem"]').length).toBeGreaterThanOrEqual(2);
    expect(container.innerHTML).not.toMatch(/\sid=|url\(#|<defs|Gradient/);
  });

  it("is deterministic and keeps every piece inside the viewBox", () => {
    for (const d of Object.values(PARSLEY_SHAPES)) expect(shapeReach(d)).toBeLessThanOrEqual(PARSLEY_SHAPE_REACH);
    for (const flake of PARSLEY_FLAKES) {
      const reach = PARSLEY_SHAPE_REACH * flake.scale;
      expect(Math.min(flake.cx, flake.cy) - reach).toBeGreaterThanOrEqual(0);
      expect(Math.max(flake.cx, flake.cy) + reach).toBeLessThanOrEqual(64);
    }
    expect(render(<ParsleyScatter />).container.innerHTML).toBe(render(<ParsleyScatter />).container.innerHTML);
  });

  it("is about real size: torn leaf pieces of roughly chopped parsley, 3-6% of the dough", () => {
    expect(PARSLEY_GLYPH_DIAMETER_RATIO).toBe(0.34);
    for (const flake of PARSLEY_FLAKES.filter((f) => f.shape === "leaf")) {
      const ratio = ((2 * PARSLEY_SHAPE_REACH * flake.scale) / 64) * PARSLEY_GLYPH_DIAMETER_RATIO;
      expect(ratio).toBeGreaterThan(0.03);
      expect(ratio).toBeLessThan(0.06);
    }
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
    expect(parsleyBakeState(heat)).toBe(state);
    const { container } = render(<ParsleyScatter bakeHeat={heat} />);
    expect(container.querySelector("svg")!.getAttribute("data-parsley-state")).toBe(state);
  });

  it("stays green when baked to target, and only crisps edges once cooked", () => {
    const green = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
      return g > r && g > b;
    };
    for (const state of ["raw", "warmed", "cooked"] as const) {
      for (const tone of Object.values(PARSLEY_PALETTE[state].tones)) expect(green(tone)).toBe(true);
    }
    expect(render(<ParsleyScatter bakeHeat={0} />).container.querySelectorAll('[data-parsley-part="toast"]')).toHaveLength(0);
    expect(render(<ParsleyScatter bakeHeat={1} />).container.querySelectorAll('[data-parsley-part="toast"]').length).toBeGreaterThan(0);
  });

  it("is used on the pizza surface with bake heat, while the selection surface keeps the emoji", () => {
    expect(renderPlacedVisual("parsley", 1)?.props).toEqual({ bakeHeat: 1 });
    const ingredient = getIngredient("parsley")!;
    expect(render(<IngredientPieceVisual ingredient={ingredient} />).container.querySelector('svg[data-parsley-placed="true"]')).not.toBeNull();
    const selection = render(<IngredientPieceVisual ingredient={ingredient} surface="selection" />).container;
    expect(selection.querySelector('svg[data-parsley-placed="true"]')).toBeNull();
    expect(selection.textContent).toContain(ingredient.emoji);
  });
});
