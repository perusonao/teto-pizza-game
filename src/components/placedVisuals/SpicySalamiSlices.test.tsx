import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { render } from "@testing-library/react";
import { getIngredient } from "../../data/ingredients";
import { IngredientPieceVisual } from "../IngredientPieceVisual";
import { SpicySalamiSlices } from "./SpicySalamiSlices";
import {
  SPICY_SALAMI_CHILI_FLAKES,
  SPICY_SALAMI_CHILI_SEEDS,
  SPICY_SALAMI_FAT_CUBES,
  SPICY_SALAMI_GLYPH_DIAMETER_RATIO,
  SPICY_SALAMI_PALETTE,
  SPICY_SALAMI_PEPPERCORNS,
  SPICY_SALAMI_ROTATION_RANGE_DEGREES,
  SPICY_SALAMI_SHRINK,
  SPICY_SALAMI_SLICES,
  spicySalamiBakeState,
  spicySalamiSliceBounds,
  type SpicySalamiBakeState,
} from "./spicySalamiSlicesData";

const count = (html: string, part: string) => (html.match(new RegExp(`data-spicy-salami-part="${part}"`, "g")) ?? []).length;
const mmPerUnit = (300 * SPICY_SALAMI_GLYPH_DIAMETER_RATIO) / 64;

describe("SpicySalamiSlices (Topping Visuals 2.0, Cycle 49 diavola-pizza)", () => {
  it("renders a Style Lock V2 64x64 SVG without ids, defs or gradients, with its own visual key", () => {
    const html = renderToStaticMarkup(<SpicySalamiSlices />);
    expect(html).toContain('viewBox="0 0 64 64"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('class="ingredient-glyph ingredient-glyph--spicy-salami-slices"');
    expect(html).toContain('data-ingredient-visual="spicy-salami-slices"');
    expect(html).toContain('data-spicy-salami-placed="true"');
    expect(html).toContain('data-spicy-salami-bake-state="raw"');
    expect(html).not.toMatch(/<defs|linearGradient|radialGradient|url\(#|\sid=/);
    expect(html).not.toContain("\u{1F352}");
  });

  it("composes two overlapping spicy salami slices with coarse lard cubes, chili flakes, chili seeds, peppercorns and chili oil", () => {
    const html = renderToStaticMarkup(<SpicySalamiSlices />);
    expect(SPICY_SALAMI_SLICES).toHaveLength(2);
    expect(SPICY_SALAMI_FAT_CUBES).toHaveLength(12);
    expect(SPICY_SALAMI_CHILI_FLAKES).toHaveLength(8);
    expect(SPICY_SALAMI_CHILI_SEEDS).toHaveLength(4);
    expect(SPICY_SALAMI_PEPPERCORNS).toHaveLength(5);
    for (const part of [
      "contact-shadow",
      "casing-rim",
      "meat-face",
      "curl-shadow",
      "fat-marbling",
      "chili-flakes",
      "chili-seeds",
      "peppercorns",
      "chili-oil",
      "oil-glint",
      "rim-highlight",
    ]) {
      expect(count(html, part)).toBe(2);
    }
    expect(count(html, "char-edge")).toBe(0);
  });

  it("draws slices at realistic salame piccante proportions and keeps both slices inside the 64x64 viewBox across all bake states", () => {
    const states: SpicySalamiBakeState[] = ["raw", "warming", "roasted", "charred"];
    for (const slice of SPICY_SALAMI_SLICES) {
      const lengthMm = slice.rx * 2 * mmPerUnit;
      const widthMm = slice.ry * 2 * mmPerUnit;
      expect(lengthMm).toBeGreaterThanOrEqual(48);
      expect(lengthMm).toBeLessThanOrEqual(56);
      expect(widthMm).toBeGreaterThanOrEqual(42);
      expect(widthMm).toBeLessThanOrEqual(48);
      expect(slice.rx).toBeGreaterThan(slice.ry);
      for (const state of states) {
        const b = spicySalamiSliceBounds(slice, state);
        expect(b.minX).toBeGreaterThanOrEqual(0);
        expect(b.maxX).toBeLessThanOrEqual(64);
        expect(b.minY).toBeGreaterThanOrEqual(0);
        expect(b.maxY).toBeLessThanOrEqual(64);
      }
    }
  });

  it("keeps all interior fat cubes, chili flakes, seeds and peppercorns inside the inner meat ellipse", () => {
    for (const f of SPICY_SALAMI_FAT_CUBES) expect(Math.hypot(f.nx, f.ny)).toBeLessThan(0.86);
    for (const c of SPICY_SALAMI_CHILI_FLAKES) expect(Math.hypot(c.nx, c.ny)).toBeLessThan(0.86);
    for (const s of SPICY_SALAMI_CHILI_SEEDS) expect(Math.hypot(s.nx, s.ny)).toBeLessThan(0.86);
    for (const p of SPICY_SALAMI_PEPPERCORNS) expect(Math.hypot(p.nx, p.ny)).toBeLessThan(0.86);
  });

  it("transitions across four ordered bake states with curling, scorched rim arcs, oil sheen and heat shrink", () => {
    expect(spicySalamiBakeState(0)).toBe("raw");
    expect(spicySalamiBakeState(0.4)).toBe("warming");
    expect(spicySalamiBakeState(0.9)).toBe("roasted");
    expect(spicySalamiBakeState(1.5)).toBe("charred");

    const warming = renderToStaticMarkup(<SpicySalamiSlices bakeHeat={0.4} />);
    expect(warming).toContain('data-spicy-salami-bake-state="warming"');
    expect(count(warming, "char-edge")).toBe(2);

    const roasted = renderToStaticMarkup(<SpicySalamiSlices bakeHeat={0.9} />);
    expect(roasted).toContain('data-spicy-salami-bake-state="roasted"');
    expect(count(roasted, "char-edge")).toBe(2);

    const charred = renderToStaticMarkup(<SpicySalamiSlices bakeHeat={1.5} />);
    expect(charred).toContain('data-spicy-salami-bake-state="charred"');
    expect(count(charred, "char-edge")).toBe(2);

    expect(SPICY_SALAMI_SHRINK.raw).toBe(1);
    expect(SPICY_SALAMI_SHRINK.warming).toBeLessThan(SPICY_SALAMI_SHRINK.raw);
    expect(SPICY_SALAMI_SHRINK.roasted).toBeLessThan(SPICY_SALAMI_SHRINK.warming);
    expect(SPICY_SALAMI_SHRINK.charred).toBeLessThan(SPICY_SALAMI_SHRINK.roasted);

    expect(SPICY_SALAMI_PALETTE.roasted.curlAmount).toBeGreaterThan(SPICY_SALAMI_PALETTE.raw.curlAmount);
    expect(SPICY_SALAMI_PALETTE.roasted.oilOpacity).toBeGreaterThan(SPICY_SALAMI_PALETTE.raw.oilOpacity);
    expect(SPICY_SALAMI_PALETTE.charred.charOpacity).toBeGreaterThan(SPICY_SALAMI_PALETTE.roasted.charOpacity);
  });

  it("is sized at 30% of the dough and allows +/-180 degrees of rotation", () => {
    expect(SPICY_SALAMI_GLYPH_DIAMETER_RATIO).toBeCloseTo(0.3, 5);
    expect(SPICY_SALAMI_ROTATION_RANGE_DEGREES).toBe(180);
  });

  it("is the placed art for spicy-salami while the selection surface keeps the cherry emoji untouched", () => {
    const ingredient = getIngredient("spicy-salami")!;
    const placed = render(<IngredientPieceVisual ingredient={ingredient} bakeHeat={0.9} />);
    const svg = placed.container.querySelector('svg[data-spicy-salami-placed="true"]');
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute("data-spicy-salami-bake-state")).toBe("roasted");
    expect(placed.container.textContent).not.toContain("\u{1F352}");
    placed.unmount();

    const selection = render(<IngredientPieceVisual ingredient={ingredient} surface="selection" />);
    expect(selection.container.querySelector('svg[data-spicy-salami-placed="true"]')).toBeNull();
    expect(selection.container.textContent).toContain("\u{1F352}");
    expect(ingredient.pieceVisual).toBeUndefined();
  });
});
