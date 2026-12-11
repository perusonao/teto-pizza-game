import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { CreamCheeseDollops } from "./CreamCheeseDollops";
import {
  CREAM_CHEESE_DOLLOPS,
  CREAM_CHEESE_GLYPH_DIAMETER_RATIO,
  CREAM_CHEESE_PALETTE,
  CREAM_CHEESE_ROTATION_RANGE_DEGREES,
  creamCheeseBakeState,
  creamCheesePlacementRotation,
} from "./creamCheeseDollopsData";

describe("CreamCheeseDollops (Topping Visuals 2.0, Cycle 25 spinach-artichoke-pizza)", () => {
  it("renders a Style Lock V2 64x64 SVG without ids, defs or gradients", () => {
    const html = renderToStaticMarkup(<CreamCheeseDollops />);
    expect(html).toContain('viewBox="0 0 64 64"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('class="ingredient-glyph ingredient-glyph--cream-cheese-dollops"');
    expect(html).toContain('data-ingredient-visual="cream-cheese-block"');
    expect(html).toContain('data-cream-cheese-placed="true"');
    expect(html).toContain('data-cream-cheese-bake-state="raw"');
    expect(html).not.toMatch(/<defs|linearGradient|radialGradient|url\(#|\sid=/);
  });

  it("is soft dollops, never the foil-wrapped block of the selection icon", () => {
    const html = renderToStaticMarkup(<CreamCheeseDollops />);
    expect(CREAM_CHEESE_DOLLOPS).toHaveLength(3);
    expect((html.match(/data-cream-cheese-part="body"/g) ?? []).length).toBe(3);
    expect((html.match(/data-cream-cheese-part="peak"/g) ?? []).length).toBe(3);
    // the block icon's foil is a grey (#d3d9df / #6b7380) zigzag band: none of that may appear
    expect(html).not.toMatch(/#d3d9df|#6b7380|#f1f4f7/i);
    // no floor-shadow oval of the icon
    expect(html).not.toContain("<ellipse");
    for (const state of ["raw", "warming", "roasted", "charred"] as const) {
      const body = CREAM_CHEESE_PALETTE[state].body.replace("#", "");
      const [r, g, b] = [0, 2, 4].map((i) => parseInt(body.slice(i, i + 2), 16));
      expect(r).toBeGreaterThan(200); // stays a pale cheese in every state
      expect(b).toBeLessThan(r);
      expect(g).toBeGreaterThan(b);
    }
  });

  it("toasts golden spots only from roasted on, and maps bake heat to four ordered states", () => {
    expect(creamCheeseBakeState(0)).toBe("raw");
    expect(creamCheeseBakeState(0.4)).toBe("warming");
    expect(creamCheeseBakeState(0.9)).toBe("roasted");
    expect(creamCheeseBakeState(1.5)).toBe("charred");
    expect(renderToStaticMarkup(<CreamCheeseDollops bakeHeat={0.4} />)).not.toContain("toast-spot");
    expect((renderToStaticMarkup(<CreamCheeseDollops bakeHeat={0.9} />).match(/toast-spot/g) ?? []).length).toBe(3);
  });

  it("keeps every dollop inside the 64x64 box and sizes the piece at 24% of the dough", () => {
    expect(CREAM_CHEESE_GLYPH_DIAMETER_RATIO).toBeCloseTo(0.24, 5);
    for (const d of CREAM_CHEESE_DOLLOPS) {
      const nums = (d.bodyD.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
      for (let i = 0; i < nums.length; i += 1) {
        expect(nums[i]).toBeGreaterThanOrEqual(2);
        expect(nums[i]).toBeLessThanOrEqual(62);
      }
    }
  });

  it("disperses rotation deterministically over +/-180 degrees (the single reference slot included)", () => {
    expect(creamCheesePlacementRotation(73, 36)).toBe(creamCheesePlacementRotation(73, 36));
    expect(creamCheesePlacementRotation(73, 36)).not.toBe(creamCheesePlacementRotation(74, 36));
    for (const [x, y] of [[73, 36], [20, 20], [50, 80], [80, 55]]) {
      expect(Math.abs(creamCheesePlacementRotation(x, y))).toBeLessThanOrEqual(CREAM_CHEESE_ROTATION_RANGE_DEGREES);
    }
  });
});
