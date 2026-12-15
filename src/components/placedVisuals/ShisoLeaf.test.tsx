import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { render } from "@testing-library/react";
import { getIngredient } from "../../data/ingredients";
import { IngredientPieceVisual } from "../IngredientPieceVisual";
import { ShisoPlaced } from "./ShisoLeaf";
import {
  SHISO_GLYPH_DIAMETER_RATIO,
  SHISO_PALETTE,
  SHISO_ROTATION_RANGE_DEGREES,
  SHISO_SHRINK,
  shisoBakeState,
  shisoBladeBounds,
} from "./shisoLeafData";

const count = (html: string, part: string) => (html.match(new RegExp(`data-shiso-part="${part}"`, "g")) ?? []).length;

describe("ShisoPlaced (Topping Visuals 2.0, Cycle 54 ikura-salmon-pizza)", () => {
  it("renders a Style Lock V2 64x64 SVG without ids, defs or gradients, keeping the catalogue visual key", () => {
    const html = renderToStaticMarkup(<ShisoPlaced />);
    expect(html).toContain('viewBox="0 0 64 64"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('class="ingredient-glyph ingredient-glyph--shiso-placed"');
    expect(html).toContain('data-ingredient-visual="shiso-leaf"');
    expect(html).toContain('data-shiso-placed="true"');
    expect(html).toContain('data-shiso-bake-state="raw"');
    expect(html).not.toMatch(/<defs|linearGradient|radialGradient|url\(#|\sid=/);
  });

  it("draws one whole leaf with stalk, midrib, veins, sheen and a hugging contact shadow, and no floor oval", () => {
    const html = renderToStaticMarkup(<ShisoPlaced />);
    for (const part of ["leaf-body", "light-half", "veins", "midrib", "stalk", "sheen", "contact-shadow"]) expect(count(html, part)).toBe(1);
    expect(count(html, "edge-toast")).toBe(0);
    expect(html).not.toContain("<ellipse cx=\"32\" cy=\"60\"");
  });

  it("is a ~6 cm leaf inside the 64x64 box (30 cm pizza, 26% box)", () => {
    const b = shisoBladeBounds();
    const mmPerUnit = (300 * SHISO_GLYPH_DIAMETER_RATIO) / 64;
    expect((b.maxY - b.minY) * mmPerUnit).toBeGreaterThanOrEqual(52);
    expect((b.maxY - b.minY) * mmPerUnit).toBeLessThanOrEqual(70);
    expect(b.minX).toBeGreaterThanOrEqual(0);
    expect(b.maxX).toBeLessThanOrEqual(64);
    expect(b.minY).toBeGreaterThanOrEqual(0);
    expect(b.maxY).toBeLessThanOrEqual(64);
  });

  it("transitions across four ordered bake states, shrinking slightly and crisping the tips only from roasted", () => {
    expect(shisoBakeState(0)).toBe("raw");
    expect(shisoBakeState(0.4)).toBe("warming");
    expect(shisoBakeState(0.9)).toBe("roasted");
    expect(shisoBakeState(1.5)).toBe("charred");
    expect(renderToStaticMarkup(<ShisoPlaced />)).not.toContain("translate(32 32) scale(");
    expect(renderToStaticMarkup(<ShisoPlaced bakeHeat={0.4} />)).toContain('data-shiso-bake-state="warming"');
    expect(count(renderToStaticMarkup(<ShisoPlaced bakeHeat={0.9} />), "edge-toast")).toBe(1);
    expect(count(renderToStaticMarkup(<ShisoPlaced bakeHeat={1.5} />), "edge-toast")).toBe(1);
    expect(SHISO_SHRINK.warming).toBeLessThan(SHISO_SHRINK.raw);
    expect(SHISO_SHRINK.roasted).toBeLessThan(SHISO_SHRINK.warming);
    expect(SHISO_SHRINK.charred).toBeLessThan(SHISO_SHRINK.roasted);
    expect(SHISO_PALETTE.raw.leaf).not.toBe(SHISO_PALETTE.charred.leaf);
  });

  it("is sized at 26% of the dough and allows +/-180 degrees of rotation", () => {
    expect(SHISO_GLYPH_DIAMETER_RATIO).toBeCloseTo(0.26, 5);
    expect(SHISO_ROTATION_RANGE_DEGREES).toBe(180);
  });

  it("is the placed art for shiso while the selection surface keeps the shiso-leaf icon untouched", () => {
    const ingredient = getIngredient("shiso")!;
    const placed = render(<IngredientPieceVisual ingredient={ingredient} bakeHeat={0.9} />);
    const svg = placed.container.querySelector('svg[data-shiso-placed="true"]');
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute("data-ingredient-visual")).toBe("shiso-leaf");
    expect(svg?.getAttribute("data-shiso-bake-state")).toBe("roasted");
    placed.unmount();
    const selection = render(<IngredientPieceVisual ingredient={ingredient} surface="selection" />);
    expect(selection.container.querySelector('svg[data-shiso-placed="true"]')).toBeNull();
    expect(selection.container.querySelector('svg.ingredient-glyph--shiso-leaf[data-ingredient-visual="shiso-leaf"]')).not.toBeNull();
    expect(ingredient.pieceVisual).toBe("shiso-leaf");
  });
});
