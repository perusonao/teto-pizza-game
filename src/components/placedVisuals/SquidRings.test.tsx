import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { render } from "@testing-library/react";
import { getIngredient } from "../../data/ingredients";
import { IngredientPieceVisual } from "../IngredientPieceVisual";
import { SquidRings } from "./SquidRings";
import {
  SQUID_GLYPH_DIAMETER_RATIO,
  SQUID_RINGS,
  SQUID_RING_GEOMETRIES,
  SQUID_ROTATION_RANGE_DEGREES,
  SQUID_SHRINK,
  squidBakeState,
  squidRingBounds,
} from "./squidRingsData";

const count = (html: string, part: string) => (html.match(new RegExp(`data-squid-part="${part}"`, "g")) ?? []).length;
const mmPerUnit = (300 * SQUID_GLYPH_DIAMETER_RATIO) / 64;

describe("SquidRings (Topping Visuals 2.0, Cycle 46 frutti-di-mare)", () => {
  it("renders a Style Lock V2 64x64 SVG without ids, defs or gradients, with its own visual key", () => {
    const html = renderToStaticMarkup(<SquidRings />);
    expect(html).toContain('viewBox="0 0 64 64"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('class="ingredient-glyph ingredient-glyph--squid-rings"');
    expect(html).toContain('data-ingredient-visual="squid-rings"');
    expect(html).toContain('data-squid-placed="true"');
    expect(html).toContain('data-squid-bake-state="raw"');
    expect(html).not.toMatch(/<defs|linearGradient|radialGradient|url\(#|\sid=/);
    expect(html).not.toContain("\u{1F419}");
  });

  it("draws two overlapping hollow rings with 3D side wall, plump crown, thin-skin accents, speckles and gloss", () => {
    const html = renderToStaticMarkup(<SquidRings />);
    expect(SQUID_RINGS.map((r) => r.id)).toEqual(["back", "front"]);
    for (const part of ["contact-shadow", "side", "flesh", "crown", "inner-edge", "skin-accent", "skin-specks", "gloss"]) {
      expect(count(html, part)).toBe(2);
    }
    // Hollow middle cut-out via even-odd compound path (two M...Z loops per ring).
    for (const ring of SQUID_RINGS) {
      const g = SQUID_RING_GEOMETRIES[ring.id];
      expect(g.wallD.match(/M[^M]+Z/g)).toHaveLength(2);
      expect(g.skinSpecks.length).toBeGreaterThanOrEqual(4);
    }
    // Raw: no toasted rims or browned spots yet.
    expect(count(html, "toast")).toBe(0);
    expect(count(html, "browned-spots")).toBe(0);
  });

  it("draws rings at real calamari proportions (~2.9-4.3 cm across, ~6-7.5 mm wall) inside the 64x64 box", () => {
    for (const ring of SQUID_RINGS) {
      const majorMm = ring.rx * 2 * mmPerUnit;
      const minorMm = ring.ry * 2 * mmPerUnit;
      const wallMm = ring.wall * mmPerUnit;
      expect(majorMm).toBeGreaterThanOrEqual(32);
      expect(majorMm).toBeLessThanOrEqual(45);
      expect(minorMm).toBeGreaterThanOrEqual(27);
      expect(minorMm).toBeLessThanOrEqual(39);
      expect(wallMm).toBeGreaterThanOrEqual(5.5);
      expect(wallMm).toBeLessThanOrEqual(7.5);
      const b = squidRingBounds(ring);
      expect(b.minX).toBeGreaterThanOrEqual(2);
      expect(b.maxX).toBeLessThanOrEqual(62);
      expect(b.minY).toBeGreaterThanOrEqual(2);
      expect(b.maxY).toBeLessThanOrEqual(61);
    }
    expect(SQUID_RINGS[0].rx).toBeGreaterThan(SQUID_RINGS[1].rx);
  });

  it("goes through four ordered bake states: toasted rims and browned spots from roasted, shrinking as it bakes", () => {
    expect(squidBakeState(0)).toBe("raw");
    expect(squidBakeState(0.4)).toBe("warming");
    expect(squidBakeState(0.9)).toBe("roasted");
    expect(squidBakeState(1.5)).toBe("charred");
    expect(renderToStaticMarkup(<SquidRings />)).not.toContain("scale(");
    expect(renderToStaticMarkup(<SquidRings bakeHeat={0.4} />)).toContain('data-squid-bake-state="warming"');
    const roasted = renderToStaticMarkup(<SquidRings bakeHeat={0.9} />);
    expect(roasted).toContain('data-squid-bake-state="roasted"');
    expect(count(roasted, "toast")).toBe(2);
    expect(count(roasted, "browned-spots")).toBe(2);
    expect(renderToStaticMarkup(<SquidRings bakeHeat={1.5} />)).toContain('data-squid-bake-state="charred"');
    expect(SQUID_SHRINK.raw).toBe(1);
    expect(SQUID_SHRINK.warming).toBeLessThan(SQUID_SHRINK.raw);
    expect(SQUID_SHRINK.roasted).toBeLessThan(SQUID_SHRINK.warming);
    expect(SQUID_SHRINK.charred).toBeLessThan(SQUID_SHRINK.roasted);
  });

  it("is sized at 28% of the dough and allows +/-180 degrees of rotation", () => {
    expect(SQUID_GLYPH_DIAMETER_RATIO).toBeCloseTo(0.28, 5);
    expect(SQUID_ROTATION_RANGE_DEGREES).toBe(180);
  });

  it("is the placed art for squid; the selection surface keeps the emoji and the catalogue is unchanged", () => {
    const ingredient = getIngredient("squid")!;
    const placed = render(<IngredientPieceVisual ingredient={ingredient} bakeHeat={0.9} />);
    const svg = placed.container.querySelector('svg[data-squid-placed="true"]');
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute("data-squid-bake-state")).toBe("roasted");
    expect(placed.container.textContent).not.toContain("\u{1F419}");
    placed.unmount();
    const selection = render(<IngredientPieceVisual ingredient={ingredient} surface="selection" />);
    expect(selection.container.querySelector('svg[data-squid-placed="true"]')).toBeNull();
    expect(selection.container.textContent).toContain("\u{1F419}");
    expect(ingredient.pieceVisual).toBeUndefined();
  });
});
