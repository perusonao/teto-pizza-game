import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { SwissCheeseSlices } from "./SwissCheeseSlices";
import {
  SWISS_CHEESE_GLYPH_DIAMETER_RATIO,
  SWISS_CHEESE_PALETTE,
  SWISS_CHEESE_ROTATION_RANGE_DEGREES,
  SWISS_SLICES,
  swissCheeseBakeState,
  swissCheesePlacementRotation,
} from "./swissCheeseSlicesData";

describe("SwissCheeseSlices (Topping Visuals 2.0, Cycle 57 cuban-pizza)", () => {
  it("renders a Style Lock V2 64x64 SVG without ids, defs or gradients", () => {
    const html = renderToStaticMarkup(<SwissCheeseSlices />);
    expect(html).toContain('viewBox="0 0 64 64"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('class="ingredient-glyph ingredient-glyph--swiss-cheese-slices"');
    expect(html).toContain('data-ingredient-visual="swiss-cheese-slices"');
    expect(html).toContain('data-swiss-cheese-placed="true"');
    expect(html).toContain('data-swiss-cheese-bake-state="raw"');
    expect(html).not.toMatch(/<defs|linearGradient|radialGradient|url\(#|\sid=/);
  });

  it("is two slices with holes, not a single disc or a melt pool", () => {
    const html = renderToStaticMarkup(<SwissCheeseSlices />);
    expect((html.match(/data-swiss-part="slice"/g) ?? []).length).toBe(2);
    expect((html.match(/data-swiss-part="hole"/g) ?? []).length).toBe(SWISS_SLICES.reduce((n, s) => n + s.holes.length, 0));
    expect(html).not.toContain("melt");
    for (const state of ["raw", "warming", "roasted", "charred"] as const) {
      const body = SWISS_CHEESE_PALETTE[state].body.replace("#", "");
      const [r, g, b] = [0, 2, 4].map((i) => parseInt(body.slice(i, i + 2), 16));
      expect(r).toBeGreaterThan(200); // stays a yellow cheese in every state
      expect(g).toBeGreaterThan(160);
      expect(b).toBeLessThan(g);
    }
  });

  it("toasts golden spots only from roasted on, and maps bake heat to four ordered states", () => {
    expect(swissCheeseBakeState(0)).toBe("raw");
    expect(swissCheeseBakeState(0.4)).toBe("warming");
    expect(swissCheeseBakeState(0.9)).toBe("roasted");
    expect(swissCheeseBakeState(1.5)).toBe("charred");
    expect(renderToStaticMarkup(<SwissCheeseSlices bakeHeat={0.4} />)).not.toContain("toast-spot");
    expect((renderToStaticMarkup(<SwissCheeseSlices bakeHeat={0.9} />).match(/toast-spot/g) ?? []).length).toBe(4);
    expect(renderToStaticMarkup(<SwissCheeseSlices bakeHeat={1.5} />)).toContain('data-swiss-cheese-bake-state="charred"');
  });

  it("keeps every slice and hole inside the 64x64 box and sizes the piece at 30% of the dough", () => {
    expect(SWISS_CHEESE_GLYPH_DIAMETER_RATIO).toBeCloseTo(0.3, 5);
    for (const s of SWISS_SLICES) {
      for (const d of [s.d, s.edgeD]) {
        const nums = (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
        expect(nums.length).toBeGreaterThan(10);
        for (const n of nums) {
          expect(n).toBeGreaterThanOrEqual(2);
          expect(n).toBeLessThanOrEqual(62);
        }
      }
      for (const h of s.holes) {
        expect(h.cx - h.rx).toBeGreaterThan(2);
        expect(h.cx + h.rx).toBeLessThan(62);
        expect(h.cy - h.ry).toBeGreaterThan(2);
        expect(h.cy + h.ry).toBeLessThan(62);
      }
    }
  });

  it("disperses rotation deterministically over +/-180 degrees", () => {
    expect(swissCheesePlacementRotation(50, 24)).toBe(swissCheesePlacementRotation(50, 24));
    expect(swissCheesePlacementRotation(50, 24)).not.toBe(swissCheesePlacementRotation(38, 79));
    for (const [x, y] of [[50, 24], [38, 79], [20, 20], [80, 55]]) {
      expect(Math.abs(swissCheesePlacementRotation(x, y))).toBeLessThanOrEqual(SWISS_CHEESE_ROTATION_RANGE_DEGREES);
    }
  });
});
