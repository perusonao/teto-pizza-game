import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { render } from "@testing-library/react";
import { getIngredient } from "../../data/ingredients";
import { IngredientPieceVisual } from "../IngredientPieceVisual";
import { EggplantRounds } from "./EggplantRounds";
import {
  EGGPLANT_GLYPH_DIAMETER_RATIO,
  EGGPLANT_ROTATION_RANGE_DEGREES,
  EGGPLANT_SHRINK,
  EGGPLANT_SLICES,
  eggplantBakeState,
  eggplantFrontSliceDiameter,
} from "./eggplantRoundsData";

const count = (html: string, part: string) => (html.match(new RegExp(`data-eggplant-part="${part}"`, "g")) ?? []).length;

describe("EggplantRounds (Topping Visuals 2.0, Cycle 34 ratatouille-pizza)", () => {
  it("renders a Style Lock V2 64x64 SVG without ids, defs or gradients and keeps the eggplant-slices key", () => {
    const html = renderToStaticMarkup(<EggplantRounds />);
    expect(html).toContain('viewBox="0 0 64 64"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('class="ingredient-glyph ingredient-glyph--eggplant-rounds"');
    expect(html).toContain('data-ingredient-visual="eggplant-slices"');
    expect(html).toContain('data-eggplant-placed="true"');
    expect(html).toContain('data-eggplant-bake-state="raw"');
    expect(html).not.toMatch(/<defs|linearGradient|radialGradient|url\(#|\sid=/);
  });

  it("is two round slices, each with a thin skin, flesh, a seed zone, faint lines and small seeds", () => {
    const html = renderToStaticMarkup(<EggplantRounds />);
    expect(EGGPLANT_SLICES).toHaveLength(2);
    for (const part of ["skin", "skin-gloss", "flesh", "under-skin", "seed-zone", "veins", "seeds"]) expect(count(html, part)).toBe(2);
    expect((html.match(/<ellipse/g) ?? []).length).toBe(52);
    // the front slice is the larger one; both are nearly round
    expect(EGGPLANT_SLICES[1].r).toBeGreaterThan(EGGPLANT_SLICES[0].r);
    for (const s of EGGPLANT_SLICES) expect(s.squash).toBeLessThan(1.1);
  });

  it("keeps the front slice at about 20% of the pizza (6 cm on 30 cm) and the skin thin", () => {
    expect((eggplantFrontSliceDiameter() / 64) * EGGPLANT_GLYPH_DIAMETER_RATIO).toBeCloseTo(0.2, 2);
    // 1 viewBox unit = 30% of 30 cm / 64 = about 1.4 mm; the skin ring is 1.6 units (about 2.2 mm), under a tenth of the radius
    for (const s of EGGPLANT_SLICES) expect(1.6 / s.r).toBeLessThan(0.1);
  });

  it("keeps every slice inside the 64x64 box", () => {
    for (const s of EGGPLANT_SLICES) {
      const reach = s.r * s.squash * 1.02;
      expect(s.cx - reach).toBeGreaterThanOrEqual(0);
      expect(s.cx + reach).toBeLessThanOrEqual(64);
      expect(s.cy - reach).toBeGreaterThanOrEqual(0);
      expect(s.cy + reach).toBeLessThanOrEqual(64);
    }
  });

  it("goes through four ordered bake states: gloss from warming, browning from roasted, shrinking as it bakes", () => {
    expect(eggplantBakeState(0)).toBe("raw");
    expect(eggplantBakeState(0.4)).toBe("warming");
    expect(eggplantBakeState(0.9)).toBe("roasted");
    expect(eggplantBakeState(1.5)).toBe("charred");
    const raw = renderToStaticMarkup(<EggplantRounds />);
    expect(count(raw, "oil-sheen")).toBe(0);
    expect(count(raw, "rim-browning")).toBe(0);
    const warming = renderToStaticMarkup(<EggplantRounds bakeHeat={0.4} />);
    expect(count(warming, "oil-sheen")).toBe(2);
    expect(count(warming, "rim-browning")).toBe(0);
    const roasted = renderToStaticMarkup(<EggplantRounds bakeHeat={0.9} />);
    expect(count(roasted, "rim-browning")).toBe(2);
    expect(count(roasted, "caramel-spots")).toBe(2);
    expect(count(roasted, "skin-wrinkles")).toBe(2);
    expect(renderToStaticMarkup(<EggplantRounds bakeHeat={1.5} />)).toContain('data-eggplant-bake-state="charred"');
    expect(EGGPLANT_SHRINK.raw).toBe(1);
    expect(EGGPLANT_SHRINK.charred).toBeLessThan(EGGPLANT_SHRINK.roasted);
    expect(EGGPLANT_SHRINK.roasted).toBeLessThan(EGGPLANT_SHRINK.warming);
  });

  it("is sized at 30% of the dough and allows +/-180 degrees of rotation", () => {
    expect(EGGPLANT_GLYPH_DIAMETER_RATIO).toBeCloseTo(0.3, 5);
    expect(EGGPLANT_ROTATION_RANGE_DEGREES).toBe(180);
  });

  it("is the placed art for eggplant; the selection surface keeps the emoji and the catalogue gets no pieceVisual", () => {
    const ingredient = getIngredient("eggplant")!;
    const placed = render(<IngredientPieceVisual ingredient={ingredient} bakeHeat={0.9} />);
    const svg = placed.container.querySelector('svg[data-eggplant-placed="true"]');
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute("data-eggplant-bake-state")).toBe("roasted");
    placed.unmount();
    const selection = render(<IngredientPieceVisual ingredient={ingredient} surface="selection" />);
    expect(selection.container.querySelector('svg[data-eggplant-placed="true"]')).toBeNull();
    expect(selection.container.textContent).toContain("\u{1F346}");
    expect(ingredient.pieceVisual).toBeUndefined();
  });
});
