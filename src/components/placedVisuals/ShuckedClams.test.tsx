import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { getIngredient } from "../../data/ingredients";
import { getRecipe } from "../../data/recipes";
import { IngredientPieceVisual } from "../IngredientPieceVisual";
import { CLAM_GLYPH_DIAMETER_RATIO } from "./clamPlacedData";
import { ShuckedClams } from "./ShuckedClams";
import {
  SHUCKED_CLAM_GLYPH_DIAMETER_RATIO,
  SHUCKED_CLAM_MEAT,
  SHUCKED_CLAM_MEAT_REACH,
  SHUCKED_CLAM_PALETTE,
  SHUCKED_CLAM_PLACEMENTS,
  SHUCKED_CLAM_RECIPE_IDS,
  shuckedClamBakeState,
  usesShuckedClams,
} from "./shuckedClamData";
import { renderPlacedVisual } from "./registry";

function pathPoints(d: string): [number, number][] {
  const nums = (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
  const points: [number, number][] = [];
  for (let i = 0; i + 1 < nums.length; i += 2) points.push([nums[i], nums[i + 1]]);
  return points;
}

describe("ShuckedClams (#824 Cycle 32 new-haven-apizza)", () => {
  it("draws three shucked meats and two chopped bits with no shell, self-contained and hidden from assistive tech", () => {
    const { container } = render(<ShuckedClams />);
    const svg = container.querySelector('svg[data-clam-shucked="true"]')!;
    expect(svg.getAttribute("viewBox")).toBe("0 0 64 64");
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    expect(svg.getAttribute("data-ingredient-visual")).toBe("clam-valve");
    expect(svg.querySelectorAll("[data-clam-meat]")).toHaveLength(3);
    expect(svg.querySelectorAll("[data-clam-bit]")).toHaveLength(2);
    expect(svg.querySelectorAll('[data-clam-part="adductor"]')).toHaveLength(6);
    expect(svg.querySelectorAll('[data-clam-part="foot"]')).toHaveLength(5);
    for (const part of ["shell", "nacre", "hinge"]) expect(svg.querySelectorAll(`[data-clam-part="${part}"]`)).toHaveLength(0);
    expect(container.innerHTML).not.toMatch(/\sid=|url\(#|<defs|Gradient/);
  });

  it("keeps every meat inside its declared reach and inside the viewBox", () => {
    for (const [x, y] of pathPoints(SHUCKED_CLAM_MEAT.mantleD)) expect(Math.hypot(x, y)).toBeLessThanOrEqual(SHUCKED_CLAM_MEAT_REACH);
    for (const placement of SHUCKED_CLAM_PLACEMENTS) {
      const reach = (placement.kind === "meat" ? SHUCKED_CLAM_MEAT_REACH : 5) * placement.scale;
      expect(Math.min(placement.cx, placement.cy) - reach).toBeGreaterThanOrEqual(0);
      expect(Math.max(placement.cx, placement.cy) + reach).toBeLessThanOrEqual(64);
    }
  });

  it("is about real size: the clam's 28% box, one shucked littleneck about 8-10% of the dough", () => {
    expect(SHUCKED_CLAM_GLYPH_DIAMETER_RATIO).toBe(CLAM_GLYPH_DIAMETER_RATIO);
    const xs = pathPoints(SHUCKED_CLAM_MEAT.mantleD).map(([x]) => x);
    for (const placement of SHUCKED_CLAM_PLACEMENTS.filter((p) => p.kind === "meat")) {
      const ratio = (((Math.max(...xs) - Math.min(...xs)) * placement.scale) / 64) * SHUCKED_CLAM_GLYPH_DIAMETER_RATIO;
      expect(ratio).toBeGreaterThan(0.08);
      expect(ratio).toBeLessThan(0.1);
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
    expect(shuckedClamBakeState(heat)).toBe(state);
    const { container } = render(<ShuckedClams bakeHeat={heat} />);
    expect(container.querySelector("svg")!.getAttribute("data-clam-state")).toBe(state);
    expect(container.querySelector('[data-clam-part="foot"]')!.getAttribute("fill")).toBe(SHUCKED_CLAM_PALETTE[state].foot);
  });

  it("firms up and shrinks as it cooks, and browns only when over-baked", () => {
    expect(SHUCKED_CLAM_PALETTE.raw.mantleOpacity).toBeLessThan(SHUCKED_CLAM_PALETTE.cooked.mantleOpacity);
    expect(SHUCKED_CLAM_PALETTE.cooked.meatScale).toBeLessThan(SHUCKED_CLAM_PALETTE.raw.meatScale);
    expect(render(<ShuckedClams bakeHeat={1} />).container.querySelectorAll('[data-clam-part="singe"]')).toHaveLength(0);
    expect(render(<ShuckedClams bakeHeat={1.6} />).container.querySelectorAll('[data-clam-part="singe"]').length).toBeGreaterThan(0);
  });

  it("applies to the New Haven apizza only; other clam recipes keep the half shells", () => {
    expect([...SHUCKED_CLAM_RECIPE_IDS]).toEqual(["new-haven-apizza"]);
    expect(getRecipe("new-haven-apizza")?.requiredIngredients.some((r) => r.ingredientId === "clam")).toBe(true);
    expect(usesShuckedClams("new-haven-apizza")).toBe(true);
    expect(usesShuckedClams("vongole")).toBe(false);
    expect(usesShuckedClams(undefined)).toBe(false);
    expect(renderPlacedVisual("clam", 1, "new-haven-apizza")?.type).toBe(ShuckedClams);
    expect(renderPlacedVisual("clam", 1, "new-haven-apizza")?.props).toEqual({ bakeHeat: 1 });
    expect(renderPlacedVisual("clam", 1, "vongole")?.type).not.toBe(ShuckedClams);
    expect(renderPlacedVisual("clam", 1)?.type).not.toBe(ShuckedClams);
  });

  it("is used on the pizza surface for the recipe, while the selection surface keeps the closed clam-valve icon", () => {
    const ingredient = getIngredient("clam")!;
    const placed = render(<IngredientPieceVisual ingredient={ingredient} recipeId="new-haven-apizza" bakeHeat={0} />).container;
    expect(placed.querySelector('svg[data-clam-shucked="true"]')).not.toBeNull();
    expect(placed.querySelector('svg[data-clam-placed="true"]')).toBeNull();
    const vongole = render(<IngredientPieceVisual ingredient={ingredient} recipeId="vongole" />).container;
    expect(vongole.querySelector('svg[data-clam-placed="true"]')).not.toBeNull();
    const selection = render(<IngredientPieceVisual ingredient={ingredient} recipeId="new-haven-apizza" surface="selection" />).container;
    expect(selection.querySelector('svg[data-clam-shucked="true"]')).toBeNull();
    expect(selection.querySelector('svg[data-ingredient-visual="clam-valve"]')).not.toBeNull();
  });
});
