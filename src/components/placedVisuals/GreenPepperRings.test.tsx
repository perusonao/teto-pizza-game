import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { render } from "@testing-library/react";
import { getIngredient } from "../../data/ingredients";
import { IngredientPieceVisual } from "../IngredientPieceVisual";
import { GreenPepperRings } from "./GreenPepperRings";
import {
  GREEN_PEPPER_GLYPH_DIAMETER_RATIO,
  GREEN_PEPPER_RINGS,
  GREEN_PEPPER_RING_GEOMETRIES,
  GREEN_PEPPER_ROTATION_RANGE_DEGREES,
  GREEN_PEPPER_SHRINK,
  GREEN_PEPPER_WALL,
  greenPepperBakeState,
} from "./greenPepperRingsData";

const count = (html: string, part: string) => (html.match(new RegExp(`data-green-pepper-part="${part}"`, "g")) ?? []).length;
const cmPerUnit = (30 * GREEN_PEPPER_GLYPH_DIAMETER_RATIO) / 64;

describe("GreenPepperRings (Topping Visuals 2.0, Cycle 36 veggie-supreme-pizza)", () => {
  it("renders a Style Lock V2 64x64 SVG without ids, defs or gradients, keeping the catalogue visual key", () => {
    const html = renderToStaticMarkup(<GreenPepperRings />);
    expect(html).toContain('viewBox="0 0 64 64"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('class="ingredient-glyph ingredient-glyph--green-pepper-rings"');
    expect(html).toContain('data-ingredient-visual="green-pepper-strips"');
    expect(html).toContain('data-green-pepper-placed="true"');
    expect(html).toContain('data-green-pepper-bake-state="raw"');
    expect(html).not.toMatch(/<defs|linearGradient|radialGradient|url\(#|\sid=/);
    // no floor-shadow oval like the selection icon's (cy 57)
    expect(html).not.toContain('cy="57"');
  });

  it("is three hollow lobed rings, each with skin, a paler cut face, an inner edge, pith ridges at the lobe valleys and a wet gloss", () => {
    const html = renderToStaticMarkup(<GreenPepperRings />);
    expect(GREEN_PEPPER_RINGS.map((r) => r.id)).toEqual(["r1", "r2", "r3"]);
    for (const part of ["contact-shadow", "skin", "face", "inner-edge", "pith", "gloss"]) expect(count(html, part)).toBe(3);
    // the wall is cut out with even-odd so the sauce and cheese show through the middle
    expect((html.match(/fill-rule="evenodd"/g) ?? []).length).toBe(9);
    for (const ring of GREEN_PEPPER_RINGS) {
      expect([3, 4]).toContain(ring.lobes);
      expect(GREEN_PEPPER_RING_GEOMETRIES[ring.id].pith).toHaveLength(ring.lobes);
    }
  });

  it("draws rings at real proportions: about 4.2-4.6 cm across with a 3-4 mm wall, inside the 64x64 box", () => {
    for (const ring of GREEN_PEPPER_RINGS) {
      const b = GREEN_PEPPER_RING_GEOMETRIES[ring.id].bounds;
      expect(b.minX).toBeGreaterThanOrEqual(0);
      expect(b.maxX).toBeLessThanOrEqual(64);
      expect(b.minY).toBeGreaterThanOrEqual(0);
      expect(b.maxY).toBeLessThanOrEqual(64);
      const across = (b.maxX - b.minX) * cmPerUnit;
      expect(across).toBeGreaterThan(3.9);
      expect(across).toBeLessThan(4.9);
    }
    const wallMm = GREEN_PEPPER_WALL * cmPerUnit * 10;
    expect(wallMm).toBeGreaterThan(3);
    expect(wallMm).toBeLessThan(4);
  });

  it("goes through four ordered bake states: blisters from roasted, darker scorch when charred, shrinking as it bakes", () => {
    expect(greenPepperBakeState(0)).toBe("raw");
    expect(greenPepperBakeState(0.4)).toBe("warming");
    expect(greenPepperBakeState(0.9)).toBe("roasted");
    expect(greenPepperBakeState(1.5)).toBe("charred");
    const raw = renderToStaticMarkup(<GreenPepperRings />);
    expect(count(raw, "blisters")).toBe(0);
    expect(count(raw, "scorch")).toBe(0);
    expect(raw).not.toContain("scale(");
    const roasted = renderToStaticMarkup(<GreenPepperRings bakeHeat={0.9} />);
    expect(roasted).toContain('data-green-pepper-bake-state="roasted"');
    expect(count(roasted, "blisters")).toBe(3);
    expect(count(roasted, "scorch")).toBe(3);
    expect(renderToStaticMarkup(<GreenPepperRings bakeHeat={1.5} />)).toContain('data-green-pepper-bake-state="charred"');
    expect(GREEN_PEPPER_SHRINK.raw).toBe(1);
    expect(GREEN_PEPPER_SHRINK.warming).toBeLessThan(GREEN_PEPPER_SHRINK.raw);
    expect(GREEN_PEPPER_SHRINK.roasted).toBeLessThan(GREEN_PEPPER_SHRINK.warming);
    expect(GREEN_PEPPER_SHRINK.charred).toBeLessThan(GREEN_PEPPER_SHRINK.roasted);
  });

  it("is sized at 30% of the dough and allows +/-180 degrees of rotation", () => {
    expect(GREEN_PEPPER_GLYPH_DIAMETER_RATIO).toBeCloseTo(0.3, 5);
    expect(GREEN_PEPPER_ROTATION_RANGE_DEGREES).toBe(180);
  });

  it("is the placed art for green-pepper; the selection surface keeps the green-pepper-strips icon and the catalogue is unchanged", () => {
    const ingredient = getIngredient("green-pepper")!;
    const placed = render(<IngredientPieceVisual ingredient={ingredient} bakeHeat={0.9} />);
    const svg = placed.container.querySelector('svg[data-green-pepper-placed="true"]');
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute("data-green-pepper-bake-state")).toBe("roasted");
    expect(placed.container.querySelector(".ingredient-glyph--green-pepper-strips")).toBeNull();
    placed.unmount();
    const selection = render(<IngredientPieceVisual ingredient={ingredient} surface="selection" />);
    expect(selection.container.querySelector('svg[data-green-pepper-placed="true"]')).toBeNull();
    expect(selection.container.querySelector(".ingredient-glyph--green-pepper-strips")).not.toBeNull();
    expect(ingredient.pieceVisual).toBe("green-pepper-strips");
  });
});
