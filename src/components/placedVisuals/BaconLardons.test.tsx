import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { getIngredient } from "../../data/ingredients";
import { getRecipe } from "../../data/recipes";
import { IngredientPieceVisual } from "../IngredientPieceVisual";
import { BaconLardons } from "./BaconLardons";
import { BaconStrips } from "./BaconStrips";
import {
  BACON_LARDONS,
  BACON_LARDON_GLYPH_DIAMETER_RATIO,
  BACON_LARDON_PALETTE,
  BACON_LARDON_RECIPE_IDS,
  BACON_LARDON_ROTATION_RANGE_DEGREES,
  baconLardonBakeState,
  lardonReach,
  usesBaconLardons,
} from "./baconLardonsData";
import { BACON_GLYPH_DIAMETER_RATIO, BACON_ROTATION_RANGE_DEGREES } from "./baconStripsData";
import { renderPlacedVisual } from "./registry";

/** On a 30 cm pizza: cm per viewBox unit of the placed box. */
const CM_PER_UNIT = (30 * BACON_LARDON_GLYPH_DIAMETER_RATIO) / 64;

describe("BaconLardons (#824 Cycle 37 flammkuchen)", () => {
  it("draws seven lardons with a lean band, a fat band and a cut side, self-contained and hidden from assistive tech", () => {
    const { container } = render(<BaconLardons />);
    const svg = container.querySelector('svg[data-bacon-lardons="true"]')!;
    expect(svg.getAttribute("viewBox")).toBe("0 0 64 64");
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    expect(svg.getAttribute("data-ingredient-visual")).toBe("bacon-strips");
    expect(svg.querySelectorAll("[data-bacon-lardon]")).toHaveLength(7);
    for (const part of ["lean", "fat", "side", "outline"]) expect(svg.querySelectorAll(`[data-bacon-part="${part}"]`)).toHaveLength(7);
    expect(svg.querySelectorAll("[data-bacon-strip]")).toHaveLength(0);
    expect(container.innerHTML).not.toMatch(/\sid=|url\(#|<defs|Gradient|NaN/);
  });

  it("keeps every lardon inside the viewBox", () => {
    for (const lardon of BACON_LARDONS) {
      const reach = lardonReach(lardon);
      expect(Math.min(lardon.cx, lardon.cy) - reach).toBeGreaterThanOrEqual(0);
      expect(Math.max(lardon.cx, lardon.cy) + reach).toBeLessThanOrEqual(64);
    }
  });

  it("is about real size: the bacon's 27% box and rotation, lardons about 1.5-2.7 cm long and 5-8 mm thick on a 30 cm pizza", () => {
    expect(BACON_LARDON_GLYPH_DIAMETER_RATIO).toBe(BACON_GLYPH_DIAMETER_RATIO);
    expect(BACON_LARDON_ROTATION_RANGE_DEGREES).toBe(BACON_ROTATION_RANGE_DEGREES);
    for (const lardon of BACON_LARDONS) {
      expect(lardon.length * CM_PER_UNIT).toBeGreaterThan(1.5);
      expect(lardon.length * CM_PER_UNIT).toBeLessThan(2.7);
      expect(lardon.width * CM_PER_UNIT).toBeGreaterThan(0.5);
      expect(lardon.width * CM_PER_UNIT).toBeLessThan(0.8);
      expect(lardon.length / lardon.width).toBeGreaterThan(2.5);
    }
    // differently turned, not stamped
    expect(new Set(BACON_LARDONS.map((l) => l.angle)).size).toBe(BACON_LARDONS.length);
  });

  it.each([
    [0, "raw"],
    [0.41, "raw"],
    [0.5, "warming"],
    [1, "roasted"],
    [1.54, "roasted"],
    [1.6, "charred"],
    [2, "charred"],
  ] as const)("bakeHeat %s -> %s", (heat, state) => {
    expect(baconLardonBakeState(heat)).toBe(state);
    const { container } = render(<BaconLardons bakeHeat={heat} />);
    expect(container.querySelector("svg")!.getAttribute("data-bacon-bake-state")).toBe(state);
    expect(container.querySelector('[data-bacon-part="lean"]')!.getAttribute("fill")).toBe(BACON_LARDON_PALETTE[state].lean);
  });

  it("renders its fat, crisps and darkens as it bakes; raw has no browned edge or rendered fat", () => {
    const raw = render(<BaconLardons bakeHeat={0} />).container;
    expect(raw.querySelectorAll('[data-bacon-part="crisp"]')).toHaveLength(0);
    expect(raw.querySelectorAll('[data-bacon-part="rendered-fat"]')).toHaveLength(0);
    const roasted = render(<BaconLardons bakeHeat={1} />).container;
    expect(roasted.querySelectorAll('[data-bacon-part="crisp"]')).toHaveLength(7);
    expect(roasted.querySelectorAll('[data-bacon-part="rendered-fat"]')).toHaveLength(7);
    const { raw: r, roasted: d, charred: c } = BACON_LARDON_PALETTE;
    expect(d.shrink).toBeLessThan(r.shrink);
    expect(c.shrink).toBeLessThan(d.shrink);
    expect(d.fatOpacity).toBeLessThan(r.fatOpacity);
    const lum = (hex: string) => {
      const n = parseInt(hex.slice(1), 16);
      return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
    };
    expect(lum(d.lean)).toBeLessThan(lum(r.lean));
    expect(lum(c.lean)).toBeLessThan(lum(d.lean));
    expect(lum(r.fat) - lum(r.lean)).toBeGreaterThan(60);
  });

  it("applies to the tarte flambée only; other bacon recipes keep the strips", () => {
    expect([...BACON_LARDON_RECIPE_IDS]).toEqual(["flammkuchen"]);
    expect(getRecipe("flammkuchen")?.requiredIngredients.some((r) => r.ingredientId === "bacon")).toBe(true);
    expect(usesBaconLardons("flammkuchen")).toBe(true);
    expect(usesBaconLardons("breakfast-pizza")).toBe(false);
    expect(usesBaconLardons(undefined)).toBe(false);
    expect(renderPlacedVisual("bacon", 1, "flammkuchen")?.type).toBe(BaconLardons);
    expect(renderPlacedVisual("bacon", 1, "flammkuchen")?.props).toEqual({ bakeHeat: 1 });
    expect(renderPlacedVisual("bacon", 1, "meat-lovers")?.type).toBe(BaconStrips);
    expect(renderPlacedVisual("bacon", 1)?.type).toBe(BaconStrips);
  });

  it("is used on the pizza surface for the recipe, while the selection surface keeps the bacon-rashers icon", () => {
    const ingredient = getIngredient("bacon")!;
    const placed = render(<IngredientPieceVisual ingredient={ingredient} recipeId="flammkuchen" bakeHeat={0} />).container;
    expect(placed.querySelector('svg[data-bacon-lardons="true"]')).not.toBeNull();
    expect(placed.querySelector("[data-bacon-strip]")).toBeNull();
    const breakfast = render(<IngredientPieceVisual ingredient={ingredient} recipeId="breakfast-pizza" />).container;
    expect(breakfast.querySelector("[data-bacon-strip]")).not.toBeNull();
    expect(breakfast.querySelector("svg[data-bacon-lardons]")).toBeNull();
    const selection = render(<IngredientPieceVisual ingredient={ingredient} recipeId="flammkuchen" surface="selection" />).container;
    expect(selection.querySelector("svg[data-bacon-lardons]")).toBeNull();
    expect(selection.querySelector("[data-bacon-strip]")).toBeNull();
  });
});
