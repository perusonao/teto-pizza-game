import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { getIngredient } from "../../data/ingredients";
import { getRecipe } from "../../data/recipes";
import { IngredientPieceVisual } from "../IngredientPieceVisual";
import { GARLIC_GLYPH_DIAMETER_RATIO } from "./garlicSlicesData";
import { MincedGarlic } from "./MincedGarlic";
import {
  MINCED_GARLIC_BIT_COUNT,
  MINCED_GARLIC_BIT_MAX,
  MINCED_GARLIC_BIT_MIN,
  MINCED_GARLIC_BITS,
  MINCED_GARLIC_GLYPH_DIAMETER_RATIO,
  MINCED_GARLIC_PALETTE,
  MINCED_GARLIC_RECIPE_IDS,
  mincedGarlicBakeState,
  usesMincedGarlic,
} from "./mincedGarlicData";
import { renderPlacedVisual } from "./registry";

function pathPoints(d: string): [number, number][] {
  const nums = (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
  const points: [number, number][] = [];
  for (let i = 0; i + 1 < nums.length; i += 2) points.push([nums[i], nums[i + 1]]);
  return points;
}

describe("MincedGarlic (#824 Cycle 32 new-haven-apizza)", () => {
  it("draws a pinch of 22 minced bits, self-contained and hidden from assistive tech", () => {
    const { container } = render(<MincedGarlic />);
    const svg = container.querySelector('svg[data-ingredient-visual="garlic-minced"]')!;
    expect(svg.getAttribute("viewBox")).toBe("0 0 64 64");
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    expect(svg.getAttribute("data-garlic-minced")).toBe("true");
    expect(svg.querySelectorAll("[data-garlic-bit]")).toHaveLength(MINCED_GARLIC_BIT_COUNT);
    expect(svg.querySelectorAll("[data-garlic-slice]")).toHaveLength(0);
    expect(container.innerHTML).not.toMatch(/\sid=|url\(#|<defs|Gradient/);
  });

  it("is deterministic, stays inside the viewBox and the bits do not pile up", () => {
    expect(MINCED_GARLIC_BITS).toHaveLength(MINCED_GARLIC_BIT_COUNT);
    for (const bit of MINCED_GARLIC_BITS) {
      for (const [x, y] of pathPoints(bit.d)) {
        expect(x).toBeGreaterThanOrEqual(2);
        expect(x).toBeLessThanOrEqual(62);
        expect(y).toBeGreaterThanOrEqual(2);
        expect(y).toBeLessThanOrEqual(62);
      }
    }
    for (let i = 0; i < MINCED_GARLIC_BITS.length; i += 1) {
      for (let j = i + 1; j < MINCED_GARLIC_BITS.length; j += 1) {
        const a = MINCED_GARLIC_BITS[i];
        const b = MINCED_GARLIC_BITS[j];
        expect(Math.hypot(a.cx - b.cx, a.cy - b.cy)).toBeGreaterThan((a.size + b.size) * 0.5);
      }
    }
    expect(new Set(MINCED_GARLIC_BITS.map((b) => b.tone)).size).toBe(3);
  });

  it("is about real size: the garlic's 23% box, bits about 3-6 mm on a 30 cm pie", () => {
    expect(MINCED_GARLIC_GLYPH_DIAMETER_RATIO).toBe(GARLIC_GLYPH_DIAMETER_RATIO);
    const mmPerUnit = (300 * MINCED_GARLIC_GLYPH_DIAMETER_RATIO) / 64;
    expect(MINCED_GARLIC_BIT_MIN * mmPerUnit).toBeGreaterThan(2.5);
    expect(MINCED_GARLIC_BIT_MAX * mmPerUnit).toBeLessThan(6.5);
    for (const bit of MINCED_GARLIC_BITS) {
      expect(bit.size).toBeGreaterThanOrEqual(MINCED_GARLIC_BIT_MIN);
      expect(bit.size).toBeLessThanOrEqual(MINCED_GARLIC_BIT_MAX);
    }
  });

  it.each([
    [0, "raw"],
    [0.25, "warming"],
    [1, "toasted"],
    [1.35, "charred"],
  ] as const)("bakeHeat %s -> %s", (heat, state) => {
    expect(mincedGarlicBakeState(heat)).toBe(state);
    const { container } = render(<MincedGarlic bakeHeat={heat} />);
    expect(container.querySelector("svg")!.getAttribute("data-garlic-bake-state")).toBe(state);
    const tone = MINCED_GARLIC_BITS[0].tone;
    expect(container.querySelector('[data-garlic-part="flesh"]')!.getAttribute("fill")).toBe(MINCED_GARLIC_PALETTE[state].flesh[tone]);
  });

  it("applies to the New Haven apizza only; other garlic recipes keep the slices", () => {
    expect([...MINCED_GARLIC_RECIPE_IDS]).toEqual(["new-haven-apizza"]);
    expect(getRecipe("new-haven-apizza")?.requiredIngredients.some((r) => r.ingredientId === "garlic")).toBe(true);
    expect(usesMincedGarlic("new-haven-apizza")).toBe(true);
    expect(usesMincedGarlic("marinara")).toBe(false);
    expect(renderPlacedVisual("garlic", 1, "new-haven-apizza")?.type).toBe(MincedGarlic);
    expect(renderPlacedVisual("garlic", 1, "marinara")?.type).not.toBe(MincedGarlic);
    expect(renderPlacedVisual("garlic", 1)?.type).not.toBe(MincedGarlic);
  });

  it("is used on the pizza surface for the recipe, while the selection surface keeps the emoji", () => {
    const ingredient = getIngredient("garlic")!;
    const placed = render(<IngredientPieceVisual ingredient={ingredient} recipeId="new-haven-apizza" bakeHeat={1} />).container;
    expect(placed.querySelector('svg[data-ingredient-visual="garlic-minced"]')).toHaveAttribute("data-garlic-bake-state", "toasted");
    const grandma = render(<IngredientPieceVisual ingredient={ingredient} recipeId="grandma-pizza" />).container;
    expect(grandma.querySelector('svg[data-ingredient-visual="garlic-slices"]')).not.toBeNull();
    const selection = render(<IngredientPieceVisual ingredient={ingredient} recipeId="new-haven-apizza" surface="selection" />).container;
    expect(selection.querySelector("svg[data-garlic-minced]")).toBeNull();
  });
});
