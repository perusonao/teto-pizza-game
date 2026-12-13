import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { render } from "@testing-library/react";
import { getIngredient } from "../../data/ingredients";
import { IngredientPieceVisual } from "../IngredientPieceVisual";
import { CucumberSlices } from "./CucumberSlices";
import {
  CUCUMBER_GLYPH_DIAMETER_RATIO,
  CUCUMBER_ROTATION_RANGE_DEGREES,
  CUCUMBER_SHRINK,
  CUCUMBER_SLICES,
  cucumberBakeState,
  cucumberSliceBounds,
} from "./cucumberSlicesData";

const count = (html: string, part: string) => (html.match(new RegExp(`data-cucumber-part="${part}"`, "g")) ?? []).length;
const mmPerUnit = (300 * CUCUMBER_GLYPH_DIAMETER_RATIO) / 64;

describe("CucumberSlices (Topping Visuals 2.0, Cycle 47 peking-duck-pizza)", () => {
  it("renders a Style Lock V2 64x64 SVG without ids, defs or gradients, with its own visual key", () => {
    const html = renderToStaticMarkup(<CucumberSlices />);
    expect(html).toContain('viewBox="0 0 64 64"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('class="ingredient-glyph ingredient-glyph--cucumber-slices"');
    expect(html).toContain('data-ingredient-visual="cucumber-slices"');
    expect(html).toContain('data-cucumber-placed="true"');
    expect(html).toContain('data-cucumber-bake-state="raw"');
    expect(html).not.toMatch(/<defs|linearGradient|radialGradient|url\(#|\sid=/);
    expect(html).not.toContain("\u{1F95D}");
  });

  it("is two overlapping slices with green skin, watery flesh, a three-lobed seed gel core, placenta and pale seeds", () => {
    const html = renderToStaticMarkup(<CucumberSlices />);
    expect(CUCUMBER_SLICES).toHaveLength(2);
    for (const part of ["contact-shadow", "skin", "skin-flecks", "inner-skin", "flesh", "seed-gel", "placenta", "seeds", "gloss"]) {
      expect(count(html, part)).toBe(2);
    }
    expect((html.match(/<ellipse/g) ?? []).length).toBe(12);
    expect(count(html, "rim-browning")).toBe(0);
    expect(count(html, "browned-spots")).toBe(0);
  });

  it("draws slices at realistic proportions and keeps both slices inside the 64x64 viewBox", () => {
    for (const slice of CUCUMBER_SLICES) {
      const widthMm = slice.rx * 2 * mmPerUnit;
      const heightMm = slice.ry * 2 * mmPerUnit;
      expect(widthMm).toBeGreaterThanOrEqual(36);
      expect(widthMm).toBeLessThanOrEqual(48);
      expect(heightMm).toBeGreaterThanOrEqual(34);
      expect(heightMm).toBeLessThanOrEqual(45);
      const b = cucumberSliceBounds(slice);
      expect(b.minX).toBeGreaterThanOrEqual(0);
      expect(b.maxX).toBeLessThanOrEqual(64);
      expect(b.minY).toBeGreaterThanOrEqual(0);
      expect(b.maxY).toBeLessThanOrEqual(64);
    }
  });

  it("transitions across four ordered bake states with subtle shrink and browning from roasted onward", () => {
    expect(cucumberBakeState(0)).toBe("raw");
    expect(cucumberBakeState(0.4)).toBe("warming");
    expect(cucumberBakeState(0.9)).toBe("roasted");
    expect(cucumberBakeState(1.5)).toBe("charred");
    expect(renderToStaticMarkup(<CucumberSlices />)).not.toContain("scale(");
    expect(renderToStaticMarkup(<CucumberSlices bakeHeat={0.4} />)).toContain('data-cucumber-bake-state="warming"');
    const roasted = renderToStaticMarkup(<CucumberSlices bakeHeat={0.9} />);
    expect(roasted).toContain('data-cucumber-bake-state="roasted"');
    expect(count(roasted, "rim-browning")).toBe(2);
    expect(count(roasted, "browned-spots")).toBe(2);
    expect(renderToStaticMarkup(<CucumberSlices bakeHeat={1.5} />)).toContain('data-cucumber-bake-state="charred"');
    expect(CUCUMBER_SHRINK.raw).toBe(1);
    expect(CUCUMBER_SHRINK.warming).toBeLessThan(CUCUMBER_SHRINK.raw);
    expect(CUCUMBER_SHRINK.roasted).toBeLessThan(CUCUMBER_SHRINK.warming);
    expect(CUCUMBER_SHRINK.charred).toBeLessThan(CUCUMBER_SHRINK.roasted);
  });

  it("is sized at 28% of the dough and allows +/-180 degrees of rotation", () => {
    expect(CUCUMBER_GLYPH_DIAMETER_RATIO).toBeCloseTo(0.28, 5);
    expect(CUCUMBER_ROTATION_RANGE_DEGREES).toBe(180);
  });

  it("is the placed art for cucumber while the selection surface keeps the catalogue icon untouched", () => {
    const ingredient = getIngredient("cucumber")!;
    const placed = render(<IngredientPieceVisual ingredient={ingredient} bakeHeat={0.9} />);
    const svg = placed.container.querySelector('svg[data-cucumber-placed="true"]');
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute("data-cucumber-bake-state")).toBe("roasted");
    expect(placed.container.textContent).not.toContain("\u{1F95D}");
    placed.unmount();
    const selection = render(<IngredientPieceVisual ingredient={ingredient} surface="selection" />);
    expect(selection.container.querySelector('svg[data-cucumber-placed="true"]')).toBeNull();
    expect(selection.container.textContent).toContain("\u{1F95D}");
    expect(ingredient.pieceVisual).toBeUndefined();
  });
});
