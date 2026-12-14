import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { render } from "@testing-library/react";
import { getIngredient } from "../../data/ingredients";
import { IngredientPieceVisual } from "../IngredientPieceVisual";
import { CilantroSprigs } from "./CilantroSprigs";
import {
  CILANTRO_GLYPH_DIAMETER_RATIO,
  CILANTRO_LEAF_GEOMETRIES,
  CILANTRO_LEAVES,
  CILANTRO_ROTATION_RANGE_DEGREES,
  CILANTRO_SHRINK,
  CILANTRO_STEMS,
  cilantroBakeState,
  cilantroLeafBounds,
} from "./cilantroSprigsData";

const count = (html: string, part: string) => (html.match(new RegExp(`data-cilantro-part="${part}"`, "g")) ?? []).length;
const mmPerUnit = (300 * CILANTRO_GLYPH_DIAMETER_RATIO) / 64;

describe("CilantroSprigs (Topping Visuals 2.0, Cycle 48 thai-chicken-pizza)", () => {
  it("renders a Style Lock V2 64x64 SVG without ids, defs or gradients, keeping the catalogue visual key", () => {
    const html = renderToStaticMarkup(<CilantroSprigs />);
    expect(html).toContain('viewBox="0 0 64 64"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('class="ingredient-glyph ingredient-glyph--cilantro-sprigs"');
    expect(html).toContain('data-ingredient-visual="cilantro-leaf"');
    expect(html).toContain('data-cilantro-placed="true"');
    expect(html).toContain('data-cilantro-bake-state="raw"');
    expect(html).not.toMatch(/<defs|linearGradient|radialGradient|url\(#|\sid=/);
  });

  it("composes seven flat-lying torn leaflets and three tender stem segments with veins, sheen and hugging contact shadows", () => {
    const html = renderToStaticMarkup(<CilantroSprigs />);
    expect(CILANTRO_LEAVES).toHaveLength(7);
    expect(CILANTRO_STEMS).toHaveLength(3);
    expect(count(html, "stem")).toBe(3);
    expect(count(html, "leaf-body")).toBe(7);
    expect(count(html, "veins")).toBe(7);
    expect(count(html, "sheen")).toBe(7);
    expect(count(html, "contact-shadow")).toBe(10);
    expect(count(html, "edge-toast")).toBe(0);
  });

  it("draws realistic torn cilantro leaflet sizes and keeps every leaflet inside the 64x64 viewBox", () => {
    for (const leaf of CILANTRO_LEAVES) {
      const spanMm = CILANTRO_LEAF_GEOMETRIES[leaf.variant].spanUnits * leaf.scale * mmPerUnit;
      expect(spanMm).toBeGreaterThanOrEqual(14);
      expect(spanMm).toBeLessThanOrEqual(26);
      const b = cilantroLeafBounds(leaf);
      expect(b.minX).toBeGreaterThanOrEqual(0);
      expect(b.maxX).toBeLessThanOrEqual(64);
      expect(b.minY).toBeGreaterThanOrEqual(0);
      expect(b.maxY).toBeLessThanOrEqual(64);
    }
  });

  it("transitions across four ordered bake states with subtle wilting shrink and edge toasting from roasted onward", () => {
    expect(cilantroBakeState(0)).toBe("raw");
    expect(cilantroBakeState(0.4)).toBe("warming");
    expect(cilantroBakeState(0.9)).toBe("roasted");
    expect(cilantroBakeState(1.5)).toBe("charred");
    const raw = renderToStaticMarkup(<CilantroSprigs />);
    expect(raw).not.toContain("translate(32 32) scale(");
    expect(renderToStaticMarkup(<CilantroSprigs bakeHeat={0.4} />)).toContain('data-cilantro-bake-state="warming"');
    const roasted = renderToStaticMarkup(<CilantroSprigs bakeHeat={0.9} />);
    expect(roasted).toContain('data-cilantro-bake-state="roasted"');
    expect(count(roasted, "edge-toast")).toBe(CILANTRO_LEAVES.filter((l) => l.toastEdge).length);
    const charred = renderToStaticMarkup(<CilantroSprigs bakeHeat={1.5} />);
    expect(charred).toContain('data-cilantro-bake-state="charred"');
    expect(count(charred, "edge-toast")).toBe(CILANTRO_LEAVES.filter((l) => l.toastEdge).length);
    expect(CILANTRO_SHRINK.raw).toBe(1);
    expect(CILANTRO_SHRINK.warming).toBeLessThan(CILANTRO_SHRINK.raw);
    expect(CILANTRO_SHRINK.roasted).toBeLessThan(CILANTRO_SHRINK.warming);
    expect(CILANTRO_SHRINK.charred).toBeLessThan(CILANTRO_SHRINK.roasted);
  });

  it("is sized at 30% of the dough and allows +/-180 degrees of rotation", () => {
    expect(CILANTRO_GLYPH_DIAMETER_RATIO).toBeCloseTo(0.30, 5);
    expect(CILANTRO_ROTATION_RANGE_DEGREES).toBe(180);
  });

  it("is the placed art for cilantro while the selection surface keeps the cilantro-leaf icon untouched", () => {
    const ingredient = getIngredient("cilantro")!;
    const placed = render(<IngredientPieceVisual ingredient={ingredient} bakeHeat={0.9} />);
    const svg = placed.container.querySelector('svg[data-cilantro-placed="true"]');
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute("data-ingredient-visual")).toBe("cilantro-leaf");
    expect(svg?.getAttribute("data-cilantro-bake-state")).toBe("roasted");
    placed.unmount();

    const selection = render(<IngredientPieceVisual ingredient={ingredient} surface="selection" />);
    expect(selection.container.querySelector('svg[data-cilantro-placed="true"]')).toBeNull();
    expect(selection.container.querySelector('svg.ingredient-glyph--cilantro-leaf[data-ingredient-visual="cilantro-leaf"]')).not.toBeNull();
    expect(ingredient.pieceVisual).toBe("cilantro-leaf");
  });
});
