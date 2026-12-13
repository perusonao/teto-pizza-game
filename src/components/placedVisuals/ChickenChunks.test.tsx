import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { render } from "@testing-library/react";
import { getIngredient } from "../../data/ingredients";
import { IngredientPieceVisual } from "../IngredientPieceVisual";
import { ChickenChunks } from "./ChickenChunks";
import {
  CHICKEN_CHUNKS,
  CHICKEN_CHUNK_GEOMETRIES,
  CHICKEN_GLYPH_DIAMETER_RATIO,
  CHICKEN_ROTATION_RANGE_DEGREES,
  CHICKEN_SHRINK,
  chickenBakeState,
} from "./chickenChunksData";

const count = (html: string, part: string) => (html.match(new RegExp(`data-chicken-part="${part}"`, "g")) ?? []).length;
const cmPerUnit = (30 * CHICKEN_GLYPH_DIAMETER_RATIO) / 64;

describe("ChickenChunks (Topping Visuals 2.0, Cycle 39 curry-pizza-japan)", () => {
  it("renders a Style Lock V2 64x64 SVG without ids, defs or gradients and no drumstick bone", () => {
    const html = renderToStaticMarkup(<ChickenChunks />);
    expect(html).toContain('viewBox="0 0 64 64"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('class="ingredient-glyph ingredient-glyph--chicken-chunks"');
    expect(html).toContain('data-ingredient-visual="chicken-chunks"');
    expect(html).toContain('data-chicken-placed="true"');
    expect(html).toContain('data-chicken-bake-state="raw"');
    expect(html).not.toMatch(/<defs|linearGradient|radialGradient|url\(#|\sid=/);
    expect(html).not.toContain("🍗");
  });

  it("is three boneless chunks, each with a contact shadow, a darker side, a cut top, muscle grain and a wet gloss", () => {
    const html = renderToStaticMarkup(<ChickenChunks />);
    expect(CHICKEN_CHUNKS.map((c) => c.id)).toEqual(["c1", "c2", "c3"]);
    for (const part of ["contact-shadow", "side", "top", "grain", "gloss"]) expect(count(html, part)).toBe(3);
    for (const chunk of CHICKEN_CHUNKS) expect(CHICKEN_CHUNK_GEOMETRIES[chunk.id].grain).toHaveLength(3);
  });

  it("draws bite-sized chunks: about 2.4-3.4 cm across, inside the 64x64 box", () => {
    for (const chunk of CHICKEN_CHUNKS) {
      const b = CHICKEN_CHUNK_GEOMETRIES[chunk.id].bounds;
      expect(b.minX).toBeGreaterThanOrEqual(0);
      expect(b.maxX).toBeLessThanOrEqual(64);
      expect(b.minY).toBeGreaterThanOrEqual(0);
      expect(b.maxY).toBeLessThanOrEqual(64);
      const across = Math.max(b.maxX - b.minX, b.maxY - b.minY) * cmPerUnit;
      expect(across).toBeGreaterThan(2.4);
      expect(across).toBeLessThan(3.4);
    }
  });

  it("gives every chunk its own outline (no repeated stamp)", () => {
    const outlines = CHICKEN_CHUNKS.map((c) => CHICKEN_CHUNK_GEOMETRIES[c.id].d);
    expect(new Set(outlines).size).toBe(3);
  });

  it("goes through four ordered bake states: roast patches from roasted, shrinking as it bakes", () => {
    expect(chickenBakeState(0)).toBe("raw");
    expect(chickenBakeState(0.4)).toBe("warming");
    expect(chickenBakeState(0.9)).toBe("roasted");
    expect(chickenBakeState(1.5)).toBe("charred");
    const raw = renderToStaticMarkup(<ChickenChunks />);
    expect(count(raw, "browned")).toBe(0);
    expect(raw).not.toContain("scale(");
    const roasted = renderToStaticMarkup(<ChickenChunks bakeHeat={0.9} />);
    expect(roasted).toContain('data-chicken-bake-state="roasted"');
    expect(count(roasted, "browned")).toBe(3);
    expect(renderToStaticMarkup(<ChickenChunks bakeHeat={1.5} />)).toContain('data-chicken-bake-state="charred"');
    expect(CHICKEN_SHRINK.raw).toBe(1);
    expect(CHICKEN_SHRINK.warming).toBeLessThan(CHICKEN_SHRINK.raw);
    expect(CHICKEN_SHRINK.roasted).toBeLessThan(CHICKEN_SHRINK.warming);
    expect(CHICKEN_SHRINK.charred).toBeLessThan(CHICKEN_SHRINK.roasted);
  });

  it("is sized at 30% of the dough and allows +/-180 degrees of rotation", () => {
    expect(CHICKEN_GLYPH_DIAMETER_RATIO).toBeCloseTo(0.3, 5);
    expect(CHICKEN_ROTATION_RANGE_DEGREES).toBe(180);
  });

  it("is the placed art for chicken; the selection surface keeps the emoji and the catalogue is unchanged", () => {
    const ingredient = getIngredient("chicken")!;
    const placed = render(<IngredientPieceVisual ingredient={ingredient} bakeHeat={0.9} />);
    const svg = placed.container.querySelector('svg[data-chicken-placed="true"]');
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute("data-chicken-bake-state")).toBe("roasted");
    placed.unmount();
    const selection = render(<IngredientPieceVisual ingredient={ingredient} surface="selection" />);
    expect(selection.container.querySelector('svg[data-chicken-placed="true"]')).toBeNull();
    expect(selection.container.textContent).toContain("🍗");
    expect(ingredient.pieceVisual).toBeUndefined();
    expect(ingredient.emoji).toBe("\u{1F357}");
  });
});
