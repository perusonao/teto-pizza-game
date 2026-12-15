import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { GoatCheeseCrumbles } from "./GoatCheeseCrumbles";
import {
  GOAT_CHEESE_GLYPH_DIAMETER_RATIO,
  GOAT_CHEESE_PALETTE,
  GOAT_CHEESE_ROTATION_RANGE_DEGREES,
  GOAT_CRUMBLES,
  GOAT_FINE_CRUMBS,
  goatCheeseBakeState,
  goatCheesePlacementRotation,
} from "./goatCheeseCrumblesData";

describe("GoatCheeseCrumbles (Topping Visuals 2.0, Cycle 55 california-style-pizza)", () => {
  it("renders a Style Lock V2 64x64 SVG without ids, defs or gradients", () => {
    const html = renderToStaticMarkup(<GoatCheeseCrumbles />);
    expect(html).toContain('viewBox="0 0 64 64"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('class="ingredient-glyph ingredient-glyph--goat-cheese-crumbles"');
    expect(html).toContain('data-ingredient-visual="goat-cheese-crumbles"');
    expect(html).toContain('data-goat-cheese-placed="true"');
    expect(html).toContain('data-goat-cheese-bake-state="raw"');
    expect(html).not.toMatch(/<defs|linearGradient|radialGradient|url\(#|\sid=/);
  });

  it("is a crumbled pile of lumps and fine crumbs, not a single disc or a melt pool", () => {
    const html = renderToStaticMarkup(<GoatCheeseCrumbles />);
    expect((html.match(/data-goat-part="crumble"/g) ?? []).length).toBe(GOAT_CRUMBLES.length);
    expect((html.match(/data-goat-part="fine-crumb"/g) ?? []).length).toBe(GOAT_FINE_CRUMBS.length);
    expect(GOAT_CRUMBLES.length).toBeGreaterThanOrEqual(5);
    expect(html).not.toContain("melt");
    for (const state of ["raw", "warming", "roasted", "charred"] as const) {
      const body = GOAT_CHEESE_PALETTE[state].body.replace("#", "");
      const [r, g, b] = [0, 2, 4].map((i) => parseInt(body.slice(i, i + 2), 16));
      expect(r).toBeGreaterThan(220); // stays a pale cheese in every state
      expect(g).toBeGreaterThan(200);
      expect(b).toBeLessThanOrEqual(r);
    }
  });

  it("toasts golden spots only from roasted on, and maps bake heat to four ordered states", () => {
    expect(goatCheeseBakeState(0)).toBe("raw");
    expect(goatCheeseBakeState(0.4)).toBe("warming");
    expect(goatCheeseBakeState(0.9)).toBe("roasted");
    expect(goatCheeseBakeState(1.5)).toBe("charred");
    expect(renderToStaticMarkup(<GoatCheeseCrumbles bakeHeat={0.4} />)).not.toContain("toast-spot");
    expect((renderToStaticMarkup(<GoatCheeseCrumbles bakeHeat={0.9} />).match(/toast-spot/g) ?? []).length).toBe(4);
    expect(renderToStaticMarkup(<GoatCheeseCrumbles bakeHeat={1.5} />)).toContain('data-goat-cheese-bake-state="charred"');
  });

  it("keeps every crumble inside the 64x64 box and sizes the piece at 24% of the dough", () => {
    expect(GOAT_CHEESE_GLYPH_DIAMETER_RATIO).toBeCloseTo(0.24, 5);
    for (const d of [...GOAT_CRUMBLES.flatMap((c) => [c.d, c.shadeD]), ...GOAT_FINE_CRUMBS.map((c) => c.d)]) {
      const nums = (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
      expect(nums.length).toBeGreaterThan(10);
      for (const n of nums) {
        expect(n).toBeGreaterThanOrEqual(2);
        expect(n).toBeLessThanOrEqual(62);
      }
    }
  });

  it("disperses rotation deterministically over +/-180 degrees (the two reference slots included)", () => {
    expect(goatCheesePlacementRotation(50, 24)).toBe(goatCheesePlacementRotation(50, 24));
    expect(goatCheesePlacementRotation(50, 24)).not.toBe(goatCheesePlacementRotation(38, 79));
    for (const [x, y] of [[50, 24], [38, 79], [20, 20], [80, 55]]) {
      expect(Math.abs(goatCheesePlacementRotation(x, y))).toBeLessThanOrEqual(GOAT_CHEESE_ROTATION_RANGE_DEGREES);
    }
  });
});
