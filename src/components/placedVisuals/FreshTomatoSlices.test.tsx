import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { FreshTomatoSlices } from "./FreshTomatoSlices";
import {
  FRESH_TOMATO_GEOMETRIES,
  FRESH_TOMATO_GLYPH_DIAMETER_RATIO,
  FRESH_TOMATO_PALETTE,
  FRESH_TOMATO_ROTATION_RANGE_DEGREES,
  FRESH_TOMATO_SLICES,
  freshTomatoBakeState,
  freshTomatoPlacementRotation,
} from "./freshTomatoSlicesData";

function hexLuminance(hex: string): number {
  const value = hex.replace("#", "");
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function rgbChannels(hex: string): [number, number, number] {
  const value = hex.replace("#", "");
  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
  ];
}

function circularAngleDiffDeg(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

describe("FreshTomatoSlices (Topping Visuals 2.0, Cycle 24 pesto-caprese)", () => {
  it("renders a Style Lock V2 64x64 SVG without ids, defs, or gradients and preserves the tomato-slice visual contract", () => {
    const html = renderToStaticMarkup(<FreshTomatoSlices />);
    expect(html).toContain('viewBox="0 0 64 64"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('class="ingredient-glyph ingredient-glyph--fresh-tomato-slices"');
    expect(html).toContain('data-ingredient-visual="tomato-slice"');
    expect(html).toContain('data-fresh-tomato-placed="true"');
    expect(html).toContain('data-fresh-tomato-bake-state="raw"');
    expect(html).not.toMatch(/<defs|linearGradient|radialGradient|url\(#|\sid=/);
  });

  it("composes an overlapping organic round slice (4 locules) and plump half-moon slice (3 locules) cleanly inside 64x64", () => {
    const html = renderToStaticMarkup(<FreshTomatoSlices />);
    expect(FRESH_TOMATO_SLICES).toHaveLength(2);
    expect(html).toContain('data-fresh-tomato-slice="round-primary"');
    expect(html).toContain('data-fresh-tomato-variant="roundPrimary"');
    expect(html).toContain('data-fresh-tomato-slice="half-moon-companion"');
    expect(html).toContain('data-fresh-tomato-variant="halfMoonCompanion"');
    expect(FRESH_TOMATO_GEOMETRIES.roundPrimary.loculesD).toHaveLength(4);
    expect(FRESH_TOMATO_GEOMETRIES.halfMoonCompanion.loculesD).toHaveLength(3);
    expect((html.match(/data-fresh-tomato-part="locule"/g) ?? []).length).toBe(7);
    expect((html.match(/data-fresh-tomato-part="seed"/g) ?? []).length).toBe(17);
    for (const slice of FRESH_TOMATO_SLICES) {
      expect(slice.cx).toBeGreaterThanOrEqual(20);
      expect(slice.cx).toBeLessThanOrEqual(45);
      expect(slice.cy).toBeGreaterThanOrEqual(20);
      expect(slice.cy).toBeLessThanOrEqual(45);
    }
  });

  it("transitions across all 4 bakeHeat stages with deeper ruby concentration, shrinkage, skin wrinkles, gloss, and caramelized rim accents", () => {
    expect(freshTomatoBakeState(0)).toBe("raw");
    expect(freshTomatoBakeState(0.4)).toBe("warming");
    expect(freshTomatoBakeState(1.0)).toBe("roasted");
    expect(freshTomatoBakeState(1.5)).toBe("charred");

    const rawHtml = renderToStaticMarkup(<FreshTomatoSlices bakeHeat={0} />);
    const roastedHtml = renderToStaticMarkup(<FreshTomatoSlices bakeHeat={1.0} />);
    const charredHtml = renderToStaticMarkup(<FreshTomatoSlices bakeHeat={1.5} />);

    expect(rawHtml).not.toContain('data-fresh-tomato-part="skin-wrinkle"');
    expect(rawHtml).not.toContain('data-fresh-tomato-part="roast-edge"');
    expect(roastedHtml).toContain('data-fresh-tomato-bake-state="roasted"');
    expect(roastedHtml).toContain('data-fresh-tomato-part="skin-wrinkle"');
    expect(roastedHtml).toContain('data-fresh-tomato-part="roast-edge"');
    expect(charredHtml).toContain('data-fresh-tomato-bake-state="charred"');

    const { raw, warming, roasted, charred } = FRESH_TOMATO_PALETTE;
    expect(raw.heatShrink).toBe(1);
    expect(warming.heatShrink).toBeLessThan(raw.heatShrink);
    expect(roasted.heatShrink).toBeLessThan(warming.heatShrink);
    expect(charred.heatShrink).toBeLessThan(roasted.heatShrink);

    expect(roasted.glossOpacity).toBeGreaterThan(raw.glossOpacity);
    expect(roasted.juiceHaloOpacity).toBeGreaterThan(raw.juiceHaloOpacity);
    expect(hexLuminance(roasted.flesh.front)).toBeLessThan(hexLuminance(raw.flesh.front));
    expect(hexLuminance(charred.flesh.front)).toBeLessThan(hexLuminance(roasted.flesh.front));
  });

  it("uses true ripe ruby-red flesh and darker ruby locules (never yellow-orange citrus chambers) that pop cleanly on green pesto and white mozzarella", () => {
    for (const state of ["raw", "warming", "roasted"] as const) {
      const palette = FRESH_TOMATO_PALETTE[state];
      const [fr, fg, fb] = rgbChannels(palette.flesh.front);
      const [lr, lg, lb] = rgbChannels(palette.locule.front);
      // True red tomato flesh: strong red dominance over green and blue.
      expect(fr).toBeGreaterThan(fg * 2.2);
      expect(fr).toBeGreaterThan(fb * 2.5);
      // Dark ruby translucent locules (darker than pericarp flesh, never bright yellow).
      expect(hexLuminance(palette.locule.front)).toBeLessThan(hexLuminance(palette.flesh.front));
      expect(lr).toBeGreaterThan(lg * 3);
      expect(lr).toBeGreaterThan(lb * 3);
    }
  });

  it("scales generously to match real fresh tomato slices (larger than cherry-tomato's 0.24) and disperses pesto-caprese placements across +/-180 deg", () => {
    expect(FRESH_TOMATO_GLYPH_DIAMETER_RATIO).toBeGreaterThanOrEqual(0.26);
    expect(FRESH_TOMATO_GLYPH_DIAMETER_RATIO).toBeLessThanOrEqual(0.32);
    expect(FRESH_TOMATO_ROTATION_RANGE_DEGREES).toBe(180);

    const a = freshTomatoPlacementRotation(76, 63);
    const b = freshTomatoPlacementRotation(58, 79);
    const c = freshTomatoPlacementRotation(38, 79);
    for (const deg of [a, b, c]) {
      expect(deg).toBeGreaterThanOrEqual(-180);
      expect(deg).toBeLessThanOrEqual(180);
    }
    expect(circularAngleDiffDeg(a, b)).toBeGreaterThan(35);
    expect(circularAngleDiffDeg(b, c)).toBeGreaterThan(35);
    expect(circularAngleDiffDeg(a, c)).toBeGreaterThan(35);
    // Deterministic across calls
    expect(freshTomatoPlacementRotation(76, 63)).toBe(a);
  });
});
