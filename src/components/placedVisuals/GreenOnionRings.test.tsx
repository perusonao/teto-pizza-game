import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { render } from "@testing-library/react";
import { getIngredient } from "../../data/ingredients";
import { IngredientPieceVisual } from "../IngredientPieceVisual";
import { GreenOnionRings } from "./GreenOnionRings";
import {
  GREEN_ONION_GLYPH_DIAMETER_RATIO,
  GREEN_ONION_ROTATION_RANGE_DEGREES,
  GREEN_ONION_SHRINK,
  GREEN_ONION_SLICES,
  GREEN_ONION_WALL,
  greenOnionBakeState,
  greenOnionReach,
} from "./greenOnionSlicesData";

const count = (html: string, part: string) => (html.match(new RegExp(`data-green-onion-part="${part}"`, "g")) ?? []).length;
const mmPerUnit = (300 * GREEN_ONION_GLYPH_DIAMETER_RATIO) / 64;

describe("GreenOnionRings (Topping Visuals 2.0, Cycle 38 sichuan-eggplant-pizza)", () => {
  it("renders a Style Lock V2 64x64 SVG without ids, defs or gradients, keeping the catalogue visual key", () => {
    const html = renderToStaticMarkup(<GreenOnionRings />);
    expect(html).toContain('viewBox="0 0 64 64"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('class="ingredient-glyph ingredient-glyph--green-onion-rings"');
    expect(html).toContain('data-ingredient-visual="green-onion-slices"');
    expect(html).toContain('data-green-onion-placed="true"');
    expect(html).toContain('data-green-onion-bake-state="raw"');
    expect(html).not.toMatch(/<defs|linearGradient|radialGradient|url\(#|\sid=/);
    // no floor-shadow oval like the selection icon's (cy 58)
    expect(html).not.toContain('cy="58"');
  });

  it("is a pinch of eighteen thin slices: mostly hollow rings, some with a second leaf inside, some opened into a C, a few pressed flat", () => {
    const html = renderToStaticMarkup(<GreenOnionRings />);
    expect(GREEN_ONION_SLICES).toHaveLength(18);
    const shapes = GREEN_ONION_SLICES.map((s) => s.shape);
    expect(shapes.filter((s) => s === "ring").length).toBe(10);
    expect(shapes.filter((s) => s === "double").length).toBe(3);
    expect(shapes.filter((s) => s === "split").length).toBe(3);
    expect(shapes.filter((s) => s === "flat").length).toBe(2);
    for (const part of ["contact-shadow", "wall", "inner"]) expect(count(html, part)).toBe(18);
    expect(count(html, "skin")).toBe(16);
    expect(count(html, "core")).toBe(3);
    expect(count(html, "gloss")).toBe(16);
    // a hollow ring: the wall is a stroke with no fill, so the sauce shows through the middle
    expect(html).toMatch(/data-green-onion-part="wall"[^>]*fill="none"/);
  });

  it("draws slices at real proportions: about 6-9 mm across with a wall of about 1 mm, kept inside the 64x64 box and not piled on each other", () => {
    for (const slice of GREEN_ONION_SLICES) {
      const reach = greenOnionReach(slice);
      expect(slice.cx - reach).toBeGreaterThanOrEqual(0);
      expect(slice.cx + reach).toBeLessThanOrEqual(64);
      expect(slice.cy - reach).toBeGreaterThanOrEqual(0);
      expect(slice.cy + reach).toBeLessThanOrEqual(64);
      const acrossMm = slice.radius * 2 * mmPerUnit;
      expect(acrossMm).toBeGreaterThanOrEqual(5.9);
      expect(acrossMm).toBeLessThanOrEqual(9.6);
    }
    const wallMm = GREEN_ONION_WALL * mmPerUnit;
    expect(wallMm).toBeGreaterThan(0.8);
    expect(wallMm).toBeLessThan(1.4);
    // no two slice centres closer than half their combined radii (a loose pinch, not a heap)
    for (const [i, a] of GREEN_ONION_SLICES.entries()) {
      for (const b of GREEN_ONION_SLICES.slice(i + 1)) expect(Math.hypot(a.cx - b.cx, a.cy - b.cy)).toBeGreaterThan((a.radius + b.radius) * 0.5);
    }
  });

  it("goes through four ordered bake states: browned edges from roasted, shrinking as it bakes, still green", () => {
    expect(greenOnionBakeState(0)).toBe("raw");
    expect(greenOnionBakeState(0.4)).toBe("warming");
    expect(greenOnionBakeState(0.9)).toBe("roasted");
    expect(greenOnionBakeState(1.5)).toBe("charred");
    const raw = renderToStaticMarkup(<GreenOnionRings />);
    expect(count(raw, "toast")).toBe(0);
    expect(raw).not.toContain("scale(");
    expect(renderToStaticMarkup(<GreenOnionRings bakeHeat={0.4} />)).toContain('data-green-onion-bake-state="warming"');
    const roasted = renderToStaticMarkup(<GreenOnionRings bakeHeat={0.9} />);
    expect(roasted).toContain('data-green-onion-bake-state="roasted"');
    expect(count(roasted, "toast")).toBe(GREEN_ONION_SLICES.filter((s) => s.toastEdge).length);
    expect(count(roasted, "toast")).toBeGreaterThan(0);
    expect(renderToStaticMarkup(<GreenOnionRings bakeHeat={1.5} />)).toContain('data-green-onion-bake-state="charred"');
    expect(GREEN_ONION_SHRINK.raw).toBe(1);
    expect(GREEN_ONION_SHRINK.warming).toBeLessThan(GREEN_ONION_SHRINK.raw);
    expect(GREEN_ONION_SHRINK.roasted).toBeLessThan(GREEN_ONION_SHRINK.warming);
    expect(GREEN_ONION_SHRINK.charred).toBeLessThan(GREEN_ONION_SHRINK.roasted);
  });

  it("is sized at 32% of the dough and allows +/-180 degrees of rotation", () => {
    expect(GREEN_ONION_GLYPH_DIAMETER_RATIO).toBeCloseTo(0.32, 5);
    expect(GREEN_ONION_ROTATION_RANGE_DEGREES).toBe(180);
  });

  it("is the placed art for green-onion; the selection surface keeps the green-onion-slices icon and the catalogue is unchanged", () => {
    const ingredient = getIngredient("green-onion")!;
    const placed = render(<IngredientPieceVisual ingredient={ingredient} bakeHeat={0.9} />);
    const svg = placed.container.querySelector('svg[data-green-onion-placed="true"]');
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute("data-green-onion-bake-state")).toBe("roasted");
    expect(placed.container.querySelector(".ingredient-glyph--green-onion-slices")).toBeNull();
    placed.unmount();
    const selection = render(<IngredientPieceVisual ingredient={ingredient} surface="selection" />);
    expect(selection.container.querySelector('svg[data-green-onion-placed="true"]')).toBeNull();
    expect(selection.container.querySelector(".ingredient-glyph--green-onion-slices")).not.toBeNull();
    expect(ingredient.pieceVisual).toBe("green-onion-slices");
  });
});
