import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { SwissCheeseSlice } from "./SwissCheeseSlice";
import {
  SWISS_CHEESE_GLYPH_DIAMETER_RATIO,
  SWISS_CHEESE_PALETTE,
  SWISS_CHEESE_ROTATION_RANGE_DEGREES,
  SWISS_EDGE_D,
  SWISS_EYES,
  SWISS_SLICE_D,
  swissCheeseBakeState,
  swissCheesePlacementRotation,
} from "./swissCheeseSliceData";

describe("SwissCheeseSlice (Topping Visuals 2.0, Cycle 59 cuban-pizza)", () => {
  it("renders a Style Lock V2 64x64 SVG without ids, defs or gradients", () => {
    const html = renderToStaticMarkup(<SwissCheeseSlice />);
    expect(html).toContain('viewBox="0 0 64 64"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('class="ingredient-glyph ingredient-glyph--swiss-cheese-slice"');
    expect(html).toContain('data-ingredient-visual="swiss-cheese-slice"');
    expect(html).toContain('data-swiss-cheese-placed="true"');
    expect(html).toContain('data-swiss-cheese-bake-state="raw"');
    expect(html).not.toMatch(/<defs|linearGradient|radialGradient|url\(#|\sid=/);
  });

  it("is one flat slice with a cut edge and several eyes, not a single disc or a melt pool", () => {
    const html = renderToStaticMarkup(<SwissCheeseSlice />);
    expect((html.match(/data-swiss-part="slice"/g) ?? []).length).toBe(1);
    expect((html.match(/data-swiss-part="cut-edge"/g) ?? []).length).toBe(1);
    expect((html.match(/data-swiss-part="eye"/g) ?? []).length).toBe(SWISS_EYES.length);
    expect(SWISS_EYES.length).toBeGreaterThanOrEqual(5);
    // the eyes differ in size (largest first)
    expect(SWISS_EYES[0].rx).toBeGreaterThan(SWISS_EYES[SWISS_EYES.length - 1].rx * 2);
    expect(html).not.toContain("melt");
    for (const state of ["raw", "warming", "roasted", "charred"] as const) {
      const body = SWISS_CHEESE_PALETTE[state].body.replace("#", "");
      const [r, g, b] = [0, 2, 4].map((i) => parseInt(body.slice(i, i + 2), 16));
      expect(r).toBeGreaterThan(200); // stays a yellow cheese in every state, never grey or black
      expect(g).toBeGreaterThan(160);
      expect(b).toBeLessThan(g);
    }
  });

  it("blisters golden only from roasted on, and maps bake heat to four ordered states", () => {
    expect(swissCheeseBakeState(0)).toBe("raw");
    expect(swissCheeseBakeState(0.4)).toBe("warming");
    expect(swissCheeseBakeState(0.9)).toBe("roasted");
    expect(swissCheeseBakeState(1.5)).toBe("charred");
    expect(renderToStaticMarkup(<SwissCheeseSlice bakeHeat={0.4} />)).not.toContain("toast-blister");
    expect((renderToStaticMarkup(<SwissCheeseSlice bakeHeat={0.9} />).match(/toast-blister/g) ?? []).length).toBe(4);
    expect(renderToStaticMarkup(<SwissCheeseSlice bakeHeat={1.5} />)).toContain('data-swiss-cheese-bake-state="charred"');
  });

  it("keeps the slice and every eye inside the 64x64 box and sizes the piece at 30% of the dough", () => {
    expect(SWISS_CHEESE_GLYPH_DIAMETER_RATIO).toBeCloseTo(0.3, 5);
    for (const d of [SWISS_SLICE_D, SWISS_EDGE_D]) {
      const nums = (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
      expect(nums.length).toBeGreaterThan(10);
      for (const n of nums) {
        expect(n).toBeGreaterThanOrEqual(2);
        expect(n).toBeLessThanOrEqual(62);
      }
    }
    for (const e of SWISS_EYES) {
      expect(e.cx - e.rx).toBeGreaterThan(12);
      expect(e.cx + e.rx).toBeLessThan(50);
      expect(e.cy - e.ry).toBeGreaterThan(14);
      expect(e.cy + e.ry).toBeLessThan(51);
    }
  });

  it("disperses rotation deterministically over +/-180 degrees (the two reference slots included)", () => {
    expect(swissCheesePlacementRotation(50, 24)).toBe(swissCheesePlacementRotation(50, 24));
    expect(swissCheesePlacementRotation(50, 24)).not.toBe(swissCheesePlacementRotation(38, 79));
    for (const [x, y] of [[50, 24], [38, 79], [20, 20], [80, 55]]) {
      expect(Math.abs(swissCheesePlacementRotation(x, y))).toBeLessThanOrEqual(SWISS_CHEESE_ROTATION_RANGE_DEGREES);
    }
  });
});
