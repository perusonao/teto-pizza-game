import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { AppleSlices } from "./AppleSlices";
import {
  APPLE_GLYPH_DIAMETER_RATIO,
  APPLE_PALETTE,
  APPLE_ROTATION_RANGE_DEGREES,
  APPLE_SLICES,
  appleBakeState,
} from "./appleSlicesData";

describe("AppleSlices (Topping Visuals 2.0, Cycle 53 apple-cinnamon-dessert)", () => {
  it("renders a Style Lock V2 64x64 SVG without ids, defs or gradients", () => {
    const html = renderToStaticMarkup(<AppleSlices />);
    expect(html).toContain('viewBox="0 0 64 64"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('class="ingredient-glyph ingredient-glyph--apple-slices"');
    expect(html).toContain('data-ingredient-visual="apple-dessert"');
    expect(html).toContain('data-apple-placed="true"');
    expect(html).toContain('data-apple-bake-state="raw"');
    expect(html).not.toMatch(/<defs|linearGradient|radialGradient|url\(#|\sid=/);
  });

  it("draws two crescent slices with skin, flesh, fibres and a core notch (no seed), each with a contact shadow", () => {
    const html = renderToStaticMarkup(<AppleSlices />);
    expect((html.match(/data-apple-slice=/g) ?? []).length).toBe(2);
    for (const part of ["contact-shadow", "skin", "flesh", "core"]) {
      expect((html.match(new RegExp(`data-apple-part="${part}"`, "g")) ?? []).length).toBe(2);
    }
    expect(html).toContain('data-apple-part="fibre"');
    expect(html).not.toContain("seed");
  });

  it("toasts browned spots only from roasted on, and maps bake heat to four ordered states", () => {
    expect(appleBakeState(0)).toBe("raw");
    expect(appleBakeState(0.4)).toBe("warming");
    expect(appleBakeState(0.9)).toBe("roasted");
    expect(appleBakeState(1.5)).toBe("charred");
    expect(renderToStaticMarkup(<AppleSlices bakeHeat={0.4} />)).not.toContain("toast-spot");
    expect((renderToStaticMarkup(<AppleSlices bakeHeat={0.9} />).match(/toast-spot/g) ?? []).length).toBe(6);
    expect(renderToStaticMarkup(<AppleSlices bakeHeat={1.5} />)).toContain('data-apple-bake-state="charred"');
    // the flesh deepens from cream to caramel
    const lum = (hex: string) => parseInt(hex.slice(1, 3), 16) + parseInt(hex.slice(3, 5), 16) + parseInt(hex.slice(5, 7), 16);
    expect(lum(APPLE_PALETTE.charred.flesh.light)).toBeLessThan(lum(APPLE_PALETTE.roasted.flesh.light));
    expect(lum(APPLE_PALETTE.roasted.flesh.light)).toBeLessThan(lum(APPLE_PALETTE.raw.flesh.light));
  });

  it("keeps both slices inside the 64x64 box, sizes the piece at 30% of the dough and uses a +/-180 degree rotation range", () => {
    expect(APPLE_GLYPH_DIAMETER_RATIO).toBeCloseTo(0.3, 5);
    expect(APPLE_ROTATION_RANGE_DEGREES).toBe(180);
    for (const s of APPLE_SLICES) {
      // radius 15 + a 1.6 px shadow offset
      expect(s.cx - 17).toBeGreaterThanOrEqual(0);
      expect(s.cx + 17).toBeLessThanOrEqual(64);
      expect(s.cy - 17).toBeGreaterThanOrEqual(0);
      expect(s.cy + 17).toBeLessThanOrEqual(64);
    }
  });
});
