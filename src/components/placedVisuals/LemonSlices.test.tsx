import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { render } from "@testing-library/react";
import { getIngredient } from "../../data/ingredients";
import { IngredientPieceVisual } from "../IngredientPieceVisual";
import { LemonSlices } from "./LemonSlices";
import {
  LEMON_GLYPH_DIAMETER_RATIO,
  LEMON_ROTATION_RANGE_DEGREES,
  LEMON_SHRINK,
  LEMON_SLICES,
  lemonBakeState,
  lemonSliceBounds,
} from "./lemonSlicesData";

const count = (html: string, part: string) => (html.match(new RegExp(`data-lemon-part="${part}"`, "g")) ?? []).length;
const mmPerUnit = (300 * LEMON_GLYPH_DIAMETER_RATIO) / 64;

describe("LemonSlices (Topping Visuals 2.0, Cycle 42 shirasu-pizza)", () => {
  it("renders a Style Lock V2 64x64 SVG without ids, defs or gradients, with its own visual key", () => {
    const html = renderToStaticMarkup(<LemonSlices />);
    expect(html).toContain('viewBox="0 0 64 64"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('class="ingredient-glyph ingredient-glyph--lemon-slices"');
    expect(html).toContain('data-ingredient-visual="lemon-slices"');
    expect(html).toContain('data-lemon-placed="true"');
    expect(html).toContain('data-lemon-bake-state="raw"');
    expect(html).not.toMatch(/<defs|linearGradient|radialGradient|url\(#|\sid=/);
    expect(html).not.toContain("\u{1F34B}");
  });

  it("is a whole wheel with a half wheel over it, each with a rind, a pith, juicy segments, membranes, juice glints and a gloss", () => {
    const html = renderToStaticMarkup(<LemonSlices />);
    expect(LEMON_SLICES.map((s) => s.kind)).toEqual(["whole", "half"]);
    expect(LEMON_SLICES.map((s) => s.segments)).toEqual([9, 5]);
    for (const part of ["contact-shadow", "side", "rind", "pith", "segments", "membranes", "sacs", "gloss"]) expect(count(html, part)).toBe(2);
    // the flat cut edge belongs to the half wheel only; raw: nothing browned yet
    expect(count(html, "cut-edge")).toBe(1);
    expect(count(html, "toast")).toBe(0);
    expect(count(html, "browned-spots")).toBe(0);
    const groups = [...html.matchAll(/data-lemon-part="segments"[^>]*>(.*?)<\/g>/g)].map((m) => (m[1].match(/<path /g) ?? []).length);
    expect(groups).toEqual([9, 5]);
  });

  it("draws slices at real proportions (a wheel about 4.8 cm, a half wheel about 4.2 cm) and keeps both inside the 64x64 box", () => {
    for (const slice of LEMON_SLICES) {
      const diameterMm = slice.radius * 2 * mmPerUnit;
      expect(diameterMm).toBeGreaterThanOrEqual(40);
      expect(diameterMm).toBeLessThanOrEqual(52);
      const b = lemonSliceBounds(slice);
      expect(b.minX).toBeGreaterThanOrEqual(0);
      expect(b.maxX).toBeLessThanOrEqual(64);
      expect(b.minY).toBeGreaterThanOrEqual(0);
      expect(b.maxY).toBeLessThanOrEqual(64);
    }
    expect(LEMON_SLICES[0].radius).toBeGreaterThan(LEMON_SLICES[1].radius);
  });

  it("goes through four ordered bake states: browned rim and spots from roasted, shrinking as it bakes", () => {
    expect(lemonBakeState(0)).toBe("raw");
    expect(lemonBakeState(0.4)).toBe("warming");
    expect(lemonBakeState(0.9)).toBe("roasted");
    expect(lemonBakeState(1.5)).toBe("charred");
    expect(renderToStaticMarkup(<LemonSlices />)).not.toContain("scale(");
    expect(renderToStaticMarkup(<LemonSlices bakeHeat={0.4} />)).toContain('data-lemon-bake-state="warming"');
    const roasted = renderToStaticMarkup(<LemonSlices bakeHeat={0.9} />);
    expect(roasted).toContain('data-lemon-bake-state="roasted"');
    expect(count(roasted, "toast")).toBe(2);
    expect(count(roasted, "browned-spots")).toBe(2);
    expect(renderToStaticMarkup(<LemonSlices bakeHeat={1.5} />)).toContain('data-lemon-bake-state="charred"');
    expect(LEMON_SHRINK.raw).toBe(1);
    expect(LEMON_SHRINK.warming).toBeLessThan(LEMON_SHRINK.raw);
    expect(LEMON_SHRINK.roasted).toBeLessThan(LEMON_SHRINK.warming);
    expect(LEMON_SHRINK.charred).toBeLessThan(LEMON_SHRINK.roasted);
  });

  it("is sized at 30% of the dough and allows +/-180 degrees of rotation", () => {
    expect(LEMON_GLYPH_DIAMETER_RATIO).toBeCloseTo(0.3, 5);
    expect(LEMON_ROTATION_RANGE_DEGREES).toBe(180);
  });

  it("is the placed art for lemon; the selection surface keeps the emoji and the catalogue is unchanged", () => {
    const ingredient = getIngredient("lemon")!;
    const placed = render(<IngredientPieceVisual ingredient={ingredient} bakeHeat={0.9} />);
    const svg = placed.container.querySelector('svg[data-lemon-placed="true"]');
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute("data-lemon-bake-state")).toBe("roasted");
    expect(placed.container.textContent).not.toContain("\u{1F34B}");
    placed.unmount();
    const selection = render(<IngredientPieceVisual ingredient={ingredient} surface="selection" />);
    expect(selection.container.querySelector('svg[data-lemon-placed="true"]')).toBeNull();
    expect(selection.container.textContent).toContain("\u{1F34B}");
    expect(ingredient.pieceVisual).toBeUndefined();
  });
});
