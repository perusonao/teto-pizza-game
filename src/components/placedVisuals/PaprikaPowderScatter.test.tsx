import { render } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { getIngredient } from "../../data/ingredients";
import { IngredientPieceVisual } from "../IngredientPieceVisual";
import { PaprikaPowderScatter } from "./PaprikaPowderScatter";
import {
  PAPRIKA_DUST_CLOUDS,
  PAPRIKA_GRAINS,
  PAPRIKA_GRAIN_REACH,
  PAPRIKA_POWDER_GLYPH_DIAMETER_RATIO,
  PAPRIKA_POWDER_PALETTE,
  PAPRIKA_POWDER_ROTATION_RANGE_DEGREES,
  paprikaPowderBakeState,
  type PaprikaPowderBakeState,
} from "./paprikaPowderScatterData";

function luminance(hex: string): number {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function isWarmRed(hex: string): boolean {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return r > g && r > b && r - b >= 45;
}

describe("PaprikaPowderScatter (Topping Visuals 2.0, Cycle 50 goulash-pizza)", () => {
  it("renders a self-contained Style Lock V2 SVG with no id/defs/gradients or floor shadow", () => {
    const html = renderToStaticMarkup(<PaprikaPowderScatter />);
    expect(html).toContain('viewBox="0 0 64 64"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('class="ingredient-glyph ingredient-glyph--paprika-powder-scatter"');
    expect(html).toContain('data-ingredient-visual="paprika-powder-pile"');
    expect(html).toContain('data-paprika-powder-placed="true"');
    expect(html).toContain('data-paprika-powder-bake-state="raw"');
    expect(html).not.toMatch(/<defs|linearGradient|radialGradient|url\(#|\sid="/);
    // Must not carry the selection icon's detached floor shadow or triangular mound.
    expect(html).not.toContain('cy="57"');
  });

  it("renders subtle dusting wisps beneath 84 deterministic spice particles inside the 64x64 viewBox", () => {
    const html = renderToStaticMarkup(<PaprikaPowderScatter />);
    expect(PAPRIKA_DUST_CLOUDS).toHaveLength(7);
    expect(PAPRIKA_GRAINS).toHaveLength(84);
    expect(html).toContain('data-paprika-powder-part="dust-clouds"');
    expect(html).toContain('data-paprika-powder-part="grains"');

    for (const grain of PAPRIKA_GRAINS) {
      const margin = PAPRIKA_GRAIN_REACH * grain.scale;
      expect(grain.cx - margin).toBeGreaterThan(2);
      expect(grain.cx + margin).toBeLessThan(62);
      expect(grain.cy - margin).toBeGreaterThan(2);
      expect(grain.cy + margin).toBeLessThan(62);
    }

    for (const cloud of PAPRIKA_DUST_CLOUDS) {
      const reach = Math.max(cloud.rx, cloud.ry);
      expect(cloud.cx - reach).toBeGreaterThan(8);
      expect(cloud.cx + reach).toBeLessThan(56);
      expect(cloud.cy - reach).toBeGreaterThan(8);
      expect(cloud.cy + reach).toBeLessThan(56);
    }
  });

  it("progresses through 4 bake states while keeping Hungarian paprika red tones vibrant", () => {
    expect(paprikaPowderBakeState(0)).toBe("raw");
    expect(paprikaPowderBakeState(0.4)).toBe("warming");
    expect(paprikaPowderBakeState(0.9)).toBe("roasted");
    expect(paprikaPowderBakeState(1.5)).toBe("charred");

    const raw = renderToStaticMarkup(<PaprikaPowderScatter bakeHeat={0} />);
    expect(raw).toContain('data-paprika-powder-bake-state="raw"');
    expect(raw).not.toContain('data-paprika-powder-part="toast"');
    expect(raw).not.toContain('data-paprika-powder-part="sheen"');

    const warming = renderToStaticMarkup(<PaprikaPowderScatter bakeHeat={0.4} />);
    expect(warming).toContain('data-paprika-powder-bake-state="warming"');
    expect(warming).toContain('data-paprika-powder-part="sheen"');

    const roasted = renderToStaticMarkup(<PaprikaPowderScatter bakeHeat={0.9} />);
    expect(roasted).toContain('data-paprika-powder-bake-state="roasted"');
    expect(roasted).toContain('data-paprika-powder-part="toast"');

    const charred = renderToStaticMarkup(<PaprikaPowderScatter bakeHeat={1.5} />);
    expect(charred).toContain('data-paprika-powder-bake-state="charred"');

    const states: PaprikaPowderBakeState[] = ["raw", "warming", "roasted", "charred"];
    for (let i = 1; i < states.length; i++) {
      expect(luminance(PAPRIKA_POWDER_PALETTE[states[i]].tones.vermilion)).toBeLessThan(
        luminance(PAPRIKA_POWDER_PALETTE[states[i - 1]].tones.vermilion),
      );
    }
    for (const state of ["raw", "warming", "roasted"] as const) {
      for (const tone of ["deep", "crimson", "vermilion", "bright", "amber"] as const) {
        expect(isWarmRed(PAPRIKA_POWDER_PALETTE[state].tones[tone])).toBe(true);
      }
    }
    // High contrast on white sour-cream base (#f1ecdc).
    expect(luminance("#f1ecdc") - luminance(PAPRIKA_POWDER_PALETTE.raw.tones.crimson)).toBeGreaterThan(140);
  });

  it("exports dough-relative 34% ratio and 180-degree rotation dispersion", () => {
    expect(PAPRIKA_POWDER_GLYPH_DIAMETER_RATIO).toBeCloseTo(0.34, 5);
    expect(PAPRIKA_POWDER_ROTATION_RANGE_DEGREES).toBe(180);
  });

  it("is wired for placed paprika-powder while the selection surface keeps paprika-powder-pile untouched", () => {
    const ingredient = getIngredient("paprika-powder")!;
    const placed = render(<IngredientPieceVisual ingredient={ingredient} bakeHeat={0.9} />);
    const placedSvg = placed.container.querySelector('svg[data-paprika-powder-placed="true"]');
    expect(placedSvg).not.toBeNull();
    expect(placedSvg?.getAttribute("data-ingredient-visual")).toBe("paprika-powder-pile");
    expect(placedSvg?.getAttribute("data-paprika-powder-bake-state")).toBe("roasted");

    const selection = render(<IngredientPieceVisual ingredient={ingredient} surface="selection" />);
    expect(selection.container.querySelector('svg[data-paprika-powder-placed="true"]')).toBeNull();
    const selSvg = selection.container.querySelector('svg[data-ingredient-visual="paprika-powder-pile"]');
    expect(selSvg).not.toBeNull();
    expect(selSvg?.classList.contains("ingredient-glyph--paprika-powder-pile")).toBe(true);
  });
});
