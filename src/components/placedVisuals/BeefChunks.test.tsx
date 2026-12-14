import { render } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { getIngredient } from "../../data/ingredients";
import { IngredientPieceVisual } from "../IngredientPieceVisual";
import { BeefChunks } from "./BeefChunks";
import {
  BEEF_CHUNKS,
  BEEF_CHUNK_GEOMETRIES,
  BEEF_GLYPH_DIAMETER_RATIO,
  BEEF_PALETTE,
  BEEF_ROTATION_RANGE_DEGREES,
  BEEF_SHRINK,
  beefBakeState,
  type BeefBakeState,
} from "./beefChunksData";

function luminance(hex: string): number {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

describe("BeefChunks (Topping Visuals 2.0, Cycle 50 goulash-pizza)", () => {
  it("renders a self-contained Style Lock V2 SVG with no id/defs/gradients", () => {
    const html = renderToStaticMarkup(<BeefChunks />);
    expect(html).toContain('viewBox="0 0 64 64"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('class="ingredient-glyph ingredient-glyph--beef-chunks"');
    expect(html).toContain('data-ingredient-visual="beef-slices"');
    expect(html).toContain('data-beef-placed="true"');
    expect(html).toContain('data-beef-bake-state="raw"');
    expect(html).not.toMatch(/<defs|linearGradient|radialGradient|url\(#|\sid="/);
    // Must not carry a detached selection-icon floor-shadow oval.
    expect(html).not.toContain('cy="57"');
  });

  it("draws three organically cut beef chunks with thickness, grain, marbling, crust rim and contact shadow", () => {
    const html = renderToStaticMarkup(<BeefChunks />);
    expect(BEEF_CHUNKS).toHaveLength(3);
    for (const chunk of BEEF_CHUNKS) {
      expect(html).toContain(`data-beef-chunk="${chunk.id}"`);
    }
    expect(html).toContain('data-beef-part="contact-shadow"');
    expect(html).toContain('data-beef-part="side"');
    expect(html).toContain('data-beef-part="meat"');
    expect(html).toContain('data-beef-part="fat-rim"');
    expect(html).toContain('data-beef-part="bevel"');
    expect(html).toContain('data-beef-part="crust"');
    expect(html).toContain('data-beef-part="grain"');
    expect(html).toContain('data-beef-part="marbling"');
    expect(html).toContain('data-beef-part="gloss"');
  });

  it("keeps all three chunks comfortably inside the 64x64 viewBox", () => {
    for (const chunk of BEEF_CHUNKS) {
      const g = BEEF_CHUNK_GEOMETRIES[chunk.id];
      expect(chunk.cx - g.reach).toBeGreaterThan(2);
      expect(chunk.cx + g.reach).toBeLessThan(62);
      expect(chunk.cy - g.reach).toBeGreaterThan(2);
      expect(chunk.cy + g.reach).toBeLessThan(62);
    }
  });

  it("progresses through 4 bake states (raw -> warming -> roasted -> charred) with monotonic darkening and shrink", () => {
    expect(beefBakeState(0)).toBe("raw");
    expect(beefBakeState(0.4)).toBe("warming");
    expect(beefBakeState(0.9)).toBe("roasted");
    expect(beefBakeState(1.5)).toBe("charred");

    const raw = renderToStaticMarkup(<BeefChunks bakeHeat={0} />);
    expect(raw).toContain('data-beef-bake-state="raw"');
    expect(raw).not.toContain('data-beef-part="browned"');

    const warming = renderToStaticMarkup(<BeefChunks bakeHeat={0.4} />);
    expect(warming).toContain('data-beef-bake-state="warming"');
    expect(warming).toContain('data-beef-part="browned"');

    const roasted = renderToStaticMarkup(<BeefChunks bakeHeat={0.9} />);
    expect(roasted).toContain('data-beef-bake-state="roasted"');
    expect(roasted).toContain('data-beef-part="browned"');

    const charred = renderToStaticMarkup(<BeefChunks bakeHeat={1.5} />);
    expect(charred).toContain('data-beef-bake-state="charred"');

    expect(BEEF_SHRINK.raw).toBe(1);
    expect(BEEF_SHRINK.warming).toBeLessThan(BEEF_SHRINK.raw);
    expect(BEEF_SHRINK.roasted).toBeLessThan(BEEF_SHRINK.warming);
    expect(BEEF_SHRINK.charred).toBeLessThan(BEEF_SHRINK.roasted);

    const states: BeefBakeState[] = ["raw", "warming", "roasted", "charred"];
    for (let i = 1; i < states.length; i++) {
      expect(luminance(BEEF_PALETTE[states[i]].meat.mid)).toBeLessThan(
        luminance(BEEF_PALETTE[states[i - 1]].meat.mid),
      );
    }
    expect(BEEF_PALETTE.roasted.crustOpacity).toBeGreaterThan(BEEF_PALETTE.raw.crustOpacity);
    expect(BEEF_PALETTE.roasted.glossOpacity).toBeGreaterThan(BEEF_PALETTE.raw.glossOpacity);
  });

  it("exports dough-relative 30% ratio and 180-degree rotation dispersion", () => {
    expect(BEEF_GLYPH_DIAMETER_RATIO).toBeCloseTo(0.3, 5);
    expect(BEEF_ROTATION_RANGE_DEGREES).toBe(180);
  });

  it("is wired for placed beef while the selection surface keeps the beef-slices icon untouched", () => {
    const ingredient = getIngredient("beef")!;
    const placed = render(<IngredientPieceVisual ingredient={ingredient} bakeHeat={0.9} />);
    const placedSvg = placed.container.querySelector('svg[data-beef-placed="true"]');
    expect(placedSvg).not.toBeNull();
    expect(placedSvg?.getAttribute("data-ingredient-visual")).toBe("beef-slices");
    expect(placedSvg?.getAttribute("data-beef-bake-state")).toBe("roasted");

    const selection = render(<IngredientPieceVisual ingredient={ingredient} surface="selection" />);
    expect(selection.container.querySelector('svg[data-beef-placed="true"]')).toBeNull();
    const selSvg = selection.container.querySelector('svg[data-ingredient-visual="beef-slices"]');
    expect(selSvg).not.toBeNull();
    expect(selSvg?.classList.contains("ingredient-glyph--beef-slices")).toBe(true);
  });
});
