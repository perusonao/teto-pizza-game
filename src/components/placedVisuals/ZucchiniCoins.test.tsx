import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { render } from "@testing-library/react";
import { getIngredient } from "../../data/ingredients";
import { IngredientPieceVisual } from "../IngredientPieceVisual";
import { ZucchiniCoins } from "./ZucchiniCoins";
import {
  ZUCCHINI_COINS,
  ZUCCHINI_GLYPH_DIAMETER_RATIO,
  ZUCCHINI_ROTATION_RANGE_DEGREES,
  zucchiniBakeState,
} from "./zucchiniCoinsData";

describe("ZucchiniCoins (Topping Visuals 2.0, Cycle 33 pesto-vegetariana)", () => {
  it("renders a Style Lock V2 64x64 SVG without ids, defs or gradients", () => {
    const html = renderToStaticMarkup(<ZucchiniCoins />);
    expect(html).toContain('viewBox="0 0 64 64"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('class="ingredient-glyph ingredient-glyph--zucchini-coins"');
    expect(html).toContain('data-ingredient-visual="zucchini-coins"');
    expect(html).toContain('data-zucchini-placed="true"');
    expect(html).toContain('data-zucchini-bake-state="raw"');
    expect(html).not.toMatch(/<defs|linearGradient|radialGradient|url\(#|\sid=/);
  });

  it("is a shingle of three coins, each with a skin ring, flesh, a seed core, placental lines and eight seeds", () => {
    const html = renderToStaticMarkup(<ZucchiniCoins />);
    expect(ZUCCHINI_COINS).toHaveLength(3);
    for (const part of ["skin", "flesh", "seed-core", "spokes", "seeds", "gloss"]) {
      expect((html.match(new RegExp(`data-zucchini-part="${part}"`, "g")) ?? []).length).toBe(3);
    }
    expect((html.match(/<ellipse/g) ?? []).length).toBe(24);
    // one coin is cut on the slant, so it is a clearly longer oval; the others are nearly round
    const ratios = ZUCCHINI_COINS.map((c) => c.rx / c.ry);
    expect(Math.max(...ratios)).toBeGreaterThan(1.3);
    expect(new Set(ZUCCHINI_COINS.map((c) => c.angle)).size).toBe(3);
  });

  it("keeps every coin inside the 64x64 box", () => {
    for (const c of ZUCCHINI_COINS) {
      const reach = Math.max(c.rx, c.ry) * 1.05;
      expect(c.cx - reach).toBeGreaterThanOrEqual(-2);
      expect(c.cx + reach).toBeLessThanOrEqual(66);
      expect(c.cy - reach).toBeGreaterThanOrEqual(-2);
      expect(c.cy + reach).toBeLessThanOrEqual(66);
    }
  });

  it("browns the rim only from roasted on, across four ordered bake states", () => {
    expect(zucchiniBakeState(0)).toBe("raw");
    expect(zucchiniBakeState(0.4)).toBe("warming");
    expect(zucchiniBakeState(0.9)).toBe("roasted");
    expect(zucchiniBakeState(1.5)).toBe("charred");
    expect(renderToStaticMarkup(<ZucchiniCoins bakeHeat={0.4} />)).not.toContain("rim-browning");
    expect((renderToStaticMarkup(<ZucchiniCoins bakeHeat={0.9} />).match(/data-zucchini-part="rim-browning"/g) ?? []).length).toBe(3);
    expect((renderToStaticMarkup(<ZucchiniCoins bakeHeat={1.5} />).match(/data-zucchini-part="browned-spots"/g) ?? []).length).toBe(3);
  });

  it("is sized at 30% of the dough and allows +/-180 degrees of rotation", () => {
    expect(ZUCCHINI_GLYPH_DIAMETER_RATIO).toBeCloseTo(0.3, 5);
    expect(ZUCCHINI_ROTATION_RANGE_DEGREES).toBe(180);
  });

  it("is the placed art for zucchini; the selection surface keeps the emoji", () => {
    const ingredient = getIngredient("zucchini")!;
    const placed = render(<IngredientPieceVisual ingredient={ingredient} bakeHeat={0.3} />);
    expect(placed.container.querySelectorAll('svg[data-zucchini-placed="true"]')).toHaveLength(1);
    placed.unmount();
    const selection = render(<IngredientPieceVisual ingredient={ingredient} surface="selection" />);
    expect(selection.container.querySelector('svg[data-zucchini-placed="true"]')).toBeNull();
    expect(selection.container.textContent).toContain("\u{1F952}");
  });
});
