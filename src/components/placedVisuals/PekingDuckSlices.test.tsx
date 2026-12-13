import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { render } from "@testing-library/react";
import { getIngredient } from "../../data/ingredients";
import { IngredientPieceVisual } from "../IngredientPieceVisual";
import { PekingDuckSlices } from "./PekingDuckSlices";
import {
  PEKING_DUCK_GLYPH_DIAMETER_RATIO,
  PEKING_DUCK_ROTATION_RANGE_DEGREES,
  PEKING_DUCK_SHRINK,
  PEKING_DUCK_SLICES,
  pekingDuckBakeState,
  pekingDuckSliceBounds,
} from "./pekingDuckSlicesData";

const count = (html: string, part: string) => (html.match(new RegExp(`data-peking-duck-part="${part}"`, "g")) ?? []).length;
const mmPerUnit = (300 * PEKING_DUCK_GLYPH_DIAMETER_RATIO) / 64;

describe("PekingDuckSlices (Topping Visuals 2.0, Cycle 47 peking-duck-pizza)", () => {
  it("renders a Style Lock V2 64x64 SVG without ids, defs or gradients, with its own visual key", () => {
    const html = renderToStaticMarkup(<PekingDuckSlices />);
    expect(html).toContain('viewBox="0 0 64 64"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('class="ingredient-glyph ingredient-glyph--peking-duck-slices"');
    expect(html).toContain('data-ingredient-visual="peking-duck-slices"');
    expect(html).toContain('data-peking-duck-placed="true"');
    expect(html).toContain('data-peking-duck-bake-state="raw"');
    expect(html).not.toMatch(/<defs|linearGradient|radialGradient|url\(#|\sid=/);
    expect(html).not.toContain("\u{1F986}");
  });

  it("is a fanned shingle of three carved duck slices, each with meat, side thickness, fat ribbon, lacquered skin and gloss", () => {
    const html = renderToStaticMarkup(<PekingDuckSlices />);
    expect(PEKING_DUCK_SLICES).toHaveLength(3);
    for (const part of ["contact-shadow", "side", "meat", "grain", "fat", "skin", "skin-rim", "skin-gloss", "meat-gloss"]) {
      expect(count(html, part)).toBe(3);
    }
    expect(count(html, "toast")).toBe(0);
    expect(count(html, "browned-spots")).toBe(0);
  });

  it("draws slices at realistic proportions and keeps all three slices inside the 64x64 viewBox", () => {
    for (const slice of PEKING_DUCK_SLICES) {
      const lengthMm = slice.rx * 2 * mmPerUnit;
      const widthMm = slice.ry * 2 * mmPerUnit;
      expect(lengthMm).toBeGreaterThanOrEqual(38);
      expect(lengthMm).toBeLessThanOrEqual(46);
      expect(widthMm).toBeGreaterThanOrEqual(22);
      expect(widthMm).toBeLessThanOrEqual(28);
      expect(slice.rx).toBeGreaterThan(slice.ry);
      const b = pekingDuckSliceBounds(slice);
      expect(b.minX).toBeGreaterThanOrEqual(0);
      expect(b.maxX).toBeLessThanOrEqual(64);
      expect(b.minY).toBeGreaterThanOrEqual(0);
      expect(b.maxY).toBeLessThanOrEqual(64);
    }
  });

  it("transitions across four ordered bake states with browned cut edges from roasted and shrink in the oven", () => {
    expect(pekingDuckBakeState(0)).toBe("raw");
    expect(pekingDuckBakeState(0.4)).toBe("warming");
    expect(pekingDuckBakeState(0.9)).toBe("roasted");
    expect(pekingDuckBakeState(1.5)).toBe("charred");
    expect(renderToStaticMarkup(<PekingDuckSlices />)).not.toContain("scale(");
    expect(renderToStaticMarkup(<PekingDuckSlices bakeHeat={0.4} />)).toContain('data-peking-duck-bake-state="warming"');
    const roasted = renderToStaticMarkup(<PekingDuckSlices bakeHeat={0.9} />);
    expect(roasted).toContain('data-peking-duck-bake-state="roasted"');
    expect(count(roasted, "toast")).toBe(3);
    expect(count(roasted, "browned-spots")).toBe(3);
    expect(renderToStaticMarkup(<PekingDuckSlices bakeHeat={1.5} />)).toContain('data-peking-duck-bake-state="charred"');
    expect(PEKING_DUCK_SHRINK.raw).toBe(1);
    expect(PEKING_DUCK_SHRINK.warming).toBeLessThan(PEKING_DUCK_SHRINK.raw);
    expect(PEKING_DUCK_SHRINK.roasted).toBeLessThan(PEKING_DUCK_SHRINK.warming);
    expect(PEKING_DUCK_SHRINK.charred).toBeLessThan(PEKING_DUCK_SHRINK.roasted);
  });

  it("is sized at 30% of the dough and allows +/-180 degrees of rotation", () => {
    expect(PEKING_DUCK_GLYPH_DIAMETER_RATIO).toBeCloseTo(0.3, 5);
    expect(PEKING_DUCK_ROTATION_RANGE_DEGREES).toBe(180);
  });

  it("is the placed art for peking-duck while the selection surface keeps the duck emoji untouched", () => {
    const ingredient = getIngredient("peking-duck")!;
    const placed = render(<IngredientPieceVisual ingredient={ingredient} bakeHeat={0.9} />);
    const svg = placed.container.querySelector('svg[data-peking-duck-placed="true"]');
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute("data-peking-duck-bake-state")).toBe("roasted");
    expect(placed.container.textContent).not.toContain("\u{1F986}");
    placed.unmount();
    const selection = render(<IngredientPieceVisual ingredient={ingredient} surface="selection" />);
    expect(selection.container.querySelector('svg[data-peking-duck-placed="true"]')).toBeNull();
    expect(selection.container.textContent).toContain("\u{1F986}");
    expect(ingredient.pieceVisual).toBeUndefined();
  });
});
