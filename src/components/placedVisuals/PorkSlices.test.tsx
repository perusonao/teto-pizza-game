import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { render } from "@testing-library/react";
import { getIngredient } from "../../data/ingredients";
import { IngredientPieceVisual } from "../IngredientPieceVisual";
import { PorkSlices } from "./PorkSlices";
import {
  PORK_GLYPH_DIAMETER_RATIO,
  PORK_ROTATION_RANGE_DEGREES,
  PORK_SHRINK,
  PORK_SLICES,
  porkBakeState,
  porkSliceBounds,
} from "./porkSlicesData";

const count = (html: string, part: string) => (html.match(new RegExp(`data-pork-part="${part}"`, "g")) ?? []).length;
const mmPerUnit = (300 * PORK_GLYPH_DIAMETER_RATIO) / 64;

describe("PorkSlices (Topping Visuals 2.0, Cycle 40 cuban-pizza)", () => {
  it("renders a Style Lock V2 64x64 SVG without ids, defs or gradients, with its own visual key", () => {
    const html = renderToStaticMarkup(<PorkSlices />);
    expect(html).toContain('viewBox="0 0 64 64"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('class="ingredient-glyph ingredient-glyph--pork-slices"');
    expect(html).toContain('data-ingredient-visual="pork-slices"');
    expect(html).toContain('data-pork-placed="true"');
    expect(html).toContain('data-pork-bake-state="raw"');
    expect(html).not.toMatch(/<defs|linearGradient|radialGradient|url\(#|\sid=/);
    expect(html).not.toContain("\u{1F416}");
  });

  it("is a handful of three roast pork slices, each with a meat face, a thickness band, a fat layer, a crust edge, grain and a gloss", () => {
    const html = renderToStaticMarkup(<PorkSlices />);
    expect(PORK_SLICES).toHaveLength(3);
    for (const part of ["contact-shadow", "side", "meat", "grain", "pores", "fat", "fat-edge", "crust", "gloss"]) expect(count(html, part)).toBe(3);
    // raw: nothing browned yet
    expect(count(html, "toast")).toBe(0);
    expect(count(html, "browned-spots")).toBe(0);
  });

  it("draws slices at real proportions (about 4 x 2.7 cm) and keeps the pile inside the 64x64 box", () => {
    for (const slice of PORK_SLICES) {
      const lengthMm = slice.rx * 2 * mmPerUnit;
      const widthMm = slice.ry * 2 * mmPerUnit;
      expect(lengthMm).toBeGreaterThanOrEqual(38);
      expect(lengthMm).toBeLessThanOrEqual(48);
      expect(widthMm).toBeGreaterThanOrEqual(24);
      expect(widthMm).toBeLessThanOrEqual(32);
      expect(slice.rx).toBeGreaterThan(slice.ry);
      const b = porkSliceBounds(slice);
      expect(b.minX).toBeGreaterThanOrEqual(0);
      expect(b.maxX).toBeLessThanOrEqual(64);
      expect(b.minY).toBeGreaterThanOrEqual(0);
      expect(b.maxY).toBeLessThanOrEqual(64);
    }
  });

  it("goes through four ordered bake states: browned edges from roasted, shrinking as it bakes", () => {
    expect(porkBakeState(0)).toBe("raw");
    expect(porkBakeState(0.4)).toBe("warming");
    expect(porkBakeState(0.9)).toBe("roasted");
    expect(porkBakeState(1.5)).toBe("charred");
    const raw = renderToStaticMarkup(<PorkSlices />);
    expect(raw).not.toContain("scale(");
    expect(renderToStaticMarkup(<PorkSlices bakeHeat={0.4} />)).toContain('data-pork-bake-state="warming"');
    const roasted = renderToStaticMarkup(<PorkSlices bakeHeat={0.9} />);
    expect(roasted).toContain('data-pork-bake-state="roasted"');
    expect(count(roasted, "toast")).toBe(3);
    expect(count(roasted, "browned-spots")).toBe(3);
    expect(renderToStaticMarkup(<PorkSlices bakeHeat={1.5} />)).toContain('data-pork-bake-state="charred"');
    expect(PORK_SHRINK.raw).toBe(1);
    expect(PORK_SHRINK.warming).toBeLessThan(PORK_SHRINK.raw);
    expect(PORK_SHRINK.roasted).toBeLessThan(PORK_SHRINK.warming);
    expect(PORK_SHRINK.charred).toBeLessThan(PORK_SHRINK.roasted);
  });

  it("is sized at 30% of the dough and allows +/-180 degrees of rotation", () => {
    expect(PORK_GLYPH_DIAMETER_RATIO).toBeCloseTo(0.3, 5);
    expect(PORK_ROTATION_RANGE_DEGREES).toBe(180);
  });

  it("is the placed art for pork; the selection surface keeps the emoji and the catalogue is unchanged", () => {
    const ingredient = getIngredient("pork")!;
    const placed = render(<IngredientPieceVisual ingredient={ingredient} bakeHeat={0.9} />);
    const svg = placed.container.querySelector('svg[data-pork-placed="true"]');
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute("data-pork-bake-state")).toBe("roasted");
    expect(placed.container.textContent).not.toContain("\u{1F416}");
    placed.unmount();
    const selection = render(<IngredientPieceVisual ingredient={ingredient} surface="selection" />);
    expect(selection.container.querySelector('svg[data-pork-placed="true"]')).toBeNull();
    expect(selection.container.textContent).toContain("\u{1F416}");
    expect(ingredient.pieceVisual).toBeUndefined();
  });
});
