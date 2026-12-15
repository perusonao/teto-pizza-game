import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { render } from "@testing-library/react";
import { getIngredient } from "../../data/ingredients";
import { IngredientPieceVisual } from "../IngredientPieceVisual";
import { SweetPotatoChunks } from "./SweetPotatoChunks";
import {
  SWEET_POTATO_CHUNKS,
  SWEET_POTATO_GLYPH_DIAMETER_RATIO,
  SWEET_POTATO_PALETTE,
  SWEET_POTATO_ROTATION_RANGE_DEGREES,
  SWEET_POTATO_SHRINK,
  sweetPotatoBakeState,
  sweetPotatoChunkBounds,
} from "./sweetPotatoChunksData";

const count = (html: string, part: string) => (html.match(new RegExp(`data-sweet-potato-part="${part}"`, "g")) ?? []).length;
const mmPerUnit = (300 * SWEET_POTATO_GLYPH_DIAMETER_RATIO) / 64;
const hexLuminance = (hex: string) => {
  const v = hex.replace("#", "");
  return 0.299 * parseInt(v.slice(0, 2), 16) + 0.587 * parseInt(v.slice(2, 4), 16) + 0.114 * parseInt(v.slice(4, 6), 16);
};

describe("SweetPotatoChunks (Topping Visuals 2.0, Cycle 58 new-zealand-lamb-pizza)", () => {
  it("renders a Style Lock V2 64x64 SVG without ids, defs or gradients, with its own visual key", () => {
    const html = renderToStaticMarkup(<SweetPotatoChunks />);
    expect(html).toContain('viewBox="0 0 64 64"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('class="ingredient-glyph ingredient-glyph--sweet-potato-chunks"');
    expect(html).toContain('data-ingredient-visual="sweet-potato-chunks"');
    expect(html).toContain('data-sweet-potato-placed="true"');
    expect(html).toContain('data-sweet-potato-bake-state="raw"');
    expect(html).not.toMatch(/<defs|linearGradient|radialGradient|url\(#|\sid=/);
    expect(html).not.toContain("\u{1F360}");
  });

  it("is a tumble of four chunks, each with flesh, a purple-red skin, veins and a gloss", () => {
    const html = renderToStaticMarkup(<SweetPotatoChunks />);
    expect(SWEET_POTATO_CHUNKS).toHaveLength(4);
    for (const part of ["contact-shadow", "flesh", "skin", "veins", "gloss"]) expect(count(html, part)).toBe(4);
    expect(count(html, "toast")).toBe(0);
    expect(count(html, "caramel-spots")).toBe(0);
  });

  it("draws chunks about 2.2 cm across and keeps the tumble inside the 64x64 box", () => {
    for (const chunk of SWEET_POTATO_CHUNKS) {
      const widthMm = chunk.rx * 2 * mmPerUnit;
      expect(widthMm).toBeGreaterThanOrEqual(18);
      expect(widthMm).toBeLessThanOrEqual(26);
      const b = sweetPotatoChunkBounds(chunk);
      expect(b.minX).toBeGreaterThanOrEqual(0);
      expect(b.maxX).toBeLessThanOrEqual(64);
      expect(b.minY).toBeGreaterThanOrEqual(0);
      expect(b.maxY).toBeLessThanOrEqual(64);
    }
  });

  it("goes through four ordered bake states: caramel spots and roasted edges from roasted, shrinking as it bakes", () => {
    expect([0, 0.4, 0.9, 1.5].map(sweetPotatoBakeState)).toEqual(["raw", "warming", "roasted", "charred"]);
    expect(sweetPotatoBakeState()).toBe("raw");
    expect(renderToStaticMarkup(<SweetPotatoChunks />)).not.toContain("scale(");
    expect(renderToStaticMarkup(<SweetPotatoChunks bakeHeat={0.4} />)).toContain('data-sweet-potato-bake-state="warming"');
    const roasted = renderToStaticMarkup(<SweetPotatoChunks bakeHeat={0.9} />);
    expect(roasted).toContain('data-sweet-potato-bake-state="roasted"');
    expect(count(roasted, "toast")).toBe(4);
    expect(count(roasted, "caramel-spots")).toBe(4);
    expect(renderToStaticMarkup(<SweetPotatoChunks bakeHeat={1.5} />)).toContain('data-sweet-potato-bake-state="charred"');
    const lum = (["raw", "warming", "roasted", "charred"] as const).map((s) => hexLuminance(SWEET_POTATO_PALETTE[s].flesh));
    expect(lum[0]).toBeGreaterThan(lum[1]);
    expect(lum[1]).toBeGreaterThan(lum[2]);
    expect(lum[2]).toBeGreaterThan(lum[3]);
    expect(SWEET_POTATO_SHRINK.raw).toBe(1);
    expect(SWEET_POTATO_SHRINK.charred).toBeLessThan(SWEET_POTATO_SHRINK.roasted);
  });

  it("is sized at 30% of the dough and allows +/-180 degrees of rotation", () => {
    expect(SWEET_POTATO_GLYPH_DIAMETER_RATIO).toBeCloseTo(0.3, 5);
    expect(SWEET_POTATO_ROTATION_RANGE_DEGREES).toBe(180);
  });

  it("is the placed art for sweet-potato; the selection surface keeps the emoji and the catalogue is unchanged", () => {
    const ingredient = getIngredient("sweet-potato")!;
    const placed = render(<IngredientPieceVisual ingredient={ingredient} bakeHeat={0.9} />);
    const svg = placed.container.querySelector('svg[data-sweet-potato-placed="true"]');
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute("data-sweet-potato-bake-state")).toBe("roasted");
    expect(placed.container.textContent).not.toContain("\u{1F360}");
    placed.unmount();
    const selection = render(<IngredientPieceVisual ingredient={ingredient} surface="selection" />);
    expect(selection.container.querySelector('svg[data-sweet-potato-placed="true"]')).toBeNull();
    expect(selection.container.textContent).toContain("\u{1F360}");
    expect(ingredient.pieceVisual).toBeUndefined();
  });
});
