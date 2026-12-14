import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { render } from "@testing-library/react";
import { getIngredient } from "../../data/ingredients";
import { IngredientPieceVisual } from "../IngredientPieceVisual";
import { LambSlices } from "./LambSlices";
import {
  LAMB_GLYPH_DIAMETER_RATIO,
  LAMB_PALETTE,
  LAMB_ROTATION_RANGE_DEGREES,
  LAMB_SHRINK,
  LAMB_SLICES,
  lambBakeState,
  lambSliceBounds,
} from "./lambSlicesData";

const count = (html: string, part: string) => (html.match(new RegExp(`data-lamb-part="${part}"`, "g")) ?? []).length;
const mmPerUnit = (300 * LAMB_GLYPH_DIAMETER_RATIO) / 64;
const hexLuminance = (hex: string) => {
  const v = hex.replace("#", "");
  return 0.299 * parseInt(v.slice(0, 2), 16) + 0.587 * parseInt(v.slice(2, 4), 16) + 0.114 * parseInt(v.slice(4, 6), 16);
};

describe("LambSlices (Topping Visuals 2.0, Cycle 58 new-zealand-lamb-pizza)", () => {
  it("renders a Style Lock V2 64x64 SVG without ids, defs or gradients, with its own visual key", () => {
    const html = renderToStaticMarkup(<LambSlices />);
    expect(html).toContain('viewBox="0 0 64 64"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('class="ingredient-glyph ingredient-glyph--lamb-slices"');
    expect(html).toContain('data-ingredient-visual="lamb-slices"');
    expect(html).toContain('data-lamb-placed="true"');
    expect(html).toContain('data-lamb-bake-state="raw"');
    expect(html).not.toMatch(/<defs|linearGradient|radialGradient|url\(#|\sid=/);
    expect(html).not.toContain("\u{1F411}");
  });

  it("is a handful of three medallions, each with a meat face, a fat cap, a thickness band, grain, herb flecks and a gloss", () => {
    const html = renderToStaticMarkup(<LambSlices />);
    expect(LAMB_SLICES).toHaveLength(3);
    for (const part of ["contact-shadow", "side", "fat", "meat", "grain", "flecks", "gloss"]) expect(count(html, part)).toBe(3);
    expect(count(html, "toast")).toBe(0);
    expect(count(html, "browned-spots")).toBe(0);
  });

  it("draws medallions at real proportions (about 3.4 x 2.8 cm) and keeps the pile inside the 64x64 box", () => {
    for (const slice of LAMB_SLICES) {
      const lengthMm = slice.rx * 2 * mmPerUnit;
      const widthMm = slice.ry * 2 * mmPerUnit;
      expect(lengthMm).toBeGreaterThanOrEqual(30);
      expect(lengthMm).toBeLessThanOrEqual(40);
      expect(widthMm).toBeGreaterThanOrEqual(24);
      expect(widthMm).toBeLessThanOrEqual(34);
      const b = lambSliceBounds(slice);
      expect(b.minX).toBeGreaterThanOrEqual(0);
      expect(b.maxX).toBeLessThanOrEqual(64);
      expect(b.minY).toBeGreaterThanOrEqual(0);
      expect(b.maxY).toBeLessThanOrEqual(64);
    }
  });

  it("goes through four ordered bake states: redder raw, browned when roasted, shrinking as it bakes", () => {
    expect([0, 0.4, 0.9, 1.5].map(lambBakeState)).toEqual(["raw", "warming", "roasted", "charred"]);
    expect(lambBakeState()).toBe("raw");
    expect(renderToStaticMarkup(<LambSlices />)).not.toContain("scale(");
    expect(renderToStaticMarkup(<LambSlices bakeHeat={0.4} />)).toContain('data-lamb-bake-state="warming"');
    const roasted = renderToStaticMarkup(<LambSlices bakeHeat={0.9} />);
    expect(roasted).toContain('data-lamb-bake-state="roasted"');
    expect(count(roasted, "toast")).toBe(3);
    expect(count(roasted, "browned-spots")).toBe(3);
    expect(renderToStaticMarkup(<LambSlices bakeHeat={1.5} />)).toContain('data-lamb-bake-state="charred"');
    const lum = (["raw", "warming", "roasted", "charred"] as const).map((s) => hexLuminance(LAMB_PALETTE[s].meat.mid));
    // The rosy raw red dulls toward brown as it roasts, and burnt is the darkest.
    expect(lum[0]).toBeGreaterThan(lum[2]);
    expect(lum[2]).toBeGreaterThan(lum[3]);
    expect(hexLuminance(LAMB_PALETTE.raw.meat.mid)).toBeLessThan(hexLuminance(LAMB_PALETTE.raw.fat));
    expect(LAMB_SHRINK.raw).toBe(1);
    expect(LAMB_SHRINK.warming).toBeLessThan(LAMB_SHRINK.raw);
    expect(LAMB_SHRINK.roasted).toBeLessThan(LAMB_SHRINK.warming);
    expect(LAMB_SHRINK.charred).toBeLessThan(LAMB_SHRINK.roasted);
  });

  it("is sized at 30% of the dough and allows +/-180 degrees of rotation", () => {
    expect(LAMB_GLYPH_DIAMETER_RATIO).toBeCloseTo(0.3, 5);
    expect(LAMB_ROTATION_RANGE_DEGREES).toBe(180);
  });

  it("is the placed art for lamb; the selection surface keeps the emoji and the catalogue is unchanged", () => {
    const ingredient = getIngredient("lamb")!;
    const placed = render(<IngredientPieceVisual ingredient={ingredient} bakeHeat={0.9} />);
    const svg = placed.container.querySelector('svg[data-lamb-placed="true"]');
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute("data-lamb-bake-state")).toBe("roasted");
    expect(placed.container.textContent).not.toContain("\u{1F411}");
    placed.unmount();
    const selection = render(<IngredientPieceVisual ingredient={ingredient} surface="selection" />);
    expect(selection.container.querySelector('svg[data-lamb-placed="true"]')).toBeNull();
    expect(selection.container.textContent).toContain("\u{1F411}");
    expect(ingredient.pieceVisual).toBeUndefined();
  });
});
