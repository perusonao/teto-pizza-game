import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { BurrataTorn } from "./BurrataTorn";
import {
  BURRATA_GLYPH_DIAMETER_RATIO,
  BURRATA_PALETTE,
  BURRATA_POOL_D,
  BURRATA_ROTATION_RANGE_DEGREES,
  BURRATA_SHELL_D,
  BURRATA_STRANDS,
  burrataBakeState,
  burrataPlacementRotation,
} from "./burrataTornData";

describe("BurrataTorn (Topping Visuals 2.0, Cycle 51 pesto-burrata-pizza)", () => {
  it("renders a Style Lock V2 64x64 SVG without ids, defs or gradients", () => {
    const html = renderToStaticMarkup(<BurrataTorn />);
    expect(html).toContain('viewBox="0 0 64 64"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('class="ingredient-glyph ingredient-glyph--burrata-torn"');
    expect(html).toContain('data-ingredient-visual="burrata-torn-ball"');
    expect(html).toContain('data-burrata-placed="true"');
    expect(html).toContain('data-burrata-bake-state="raw"');
    expect(html).not.toMatch(/<defs|linearGradient|radialGradient|url\(#|\sid=/);
  });

  it("is a torn, slumped burrata with spilled cream, never the upright knotted ball of the selection icon", () => {
    const html = renderToStaticMarkup(<BurrataTorn />);
    for (const part of ["shell", "pool", "tear", "highlight"]) expect(html).toContain(`data-burrata-part="${part}"`);
    expect((html.match(/data-burrata-part="strand"/g) ?? []).length).toBe(BURRATA_STRANDS.length);
    // the icon's warm brown outline (#85694a) and its floor-shadow oval must not come back
    expect(html).not.toMatch(/#85694a/i);
    expect(html).not.toContain("<ellipse");
    for (const state of ["raw", "warming", "roasted", "charred"] as const) {
      const shell = BURRATA_PALETTE[state].shell.replace("#", "");
      const [r, g, b] = [0, 2, 4].map((i) => parseInt(shell.slice(i, i + 2), 16));
      expect(r).toBeGreaterThan(200); // stays a pale cheese in every state
      expect(b).toBeLessThan(r);
      expect(g).toBeGreaterThan(b);
    }
  });

  it("toasts golden spots only from roasted on, and maps bake heat to four ordered states", () => {
    expect(burrataBakeState(0)).toBe("raw");
    expect(burrataBakeState(0.4)).toBe("warming");
    expect(burrataBakeState(0.9)).toBe("roasted");
    expect(burrataBakeState(1.5)).toBe("charred");
    expect(renderToStaticMarkup(<BurrataTorn bakeHeat={0.4} />)).not.toContain("toast-spot");
    expect((renderToStaticMarkup(<BurrataTorn bakeHeat={0.9} />).match(/toast-spot/g) ?? []).length).toBe(3);
    expect(renderToStaticMarkup(<BurrataTorn bakeHeat={1.5} />)).toContain('data-burrata-bake-state="charred"');
  });

  it("keeps the shell and the cream pool inside the 64x64 box and sizes the piece at 28% of the dough", () => {
    expect(BURRATA_GLYPH_DIAMETER_RATIO).toBeCloseTo(0.28, 5);
    for (const d of [BURRATA_SHELL_D, BURRATA_POOL_D]) {
      const nums = (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
      expect(nums.length).toBeGreaterThan(20);
      for (const n of nums) {
        expect(n).toBeGreaterThanOrEqual(2);
        expect(n).toBeLessThanOrEqual(62);
      }
    }
  });

  it("disperses rotation deterministically over +/-180 degrees (the two reference slots included)", () => {
    expect(burrataPlacementRotation(50, 24)).toBe(burrataPlacementRotation(50, 24));
    expect(burrataPlacementRotation(50, 24)).not.toBe(burrataPlacementRotation(58, 79));
    for (const [x, y] of [[50, 24], [58, 79], [20, 20], [80, 55]]) {
      expect(Math.abs(burrataPlacementRotation(x, y))).toBeLessThanOrEqual(BURRATA_ROTATION_RANGE_DEGREES);
    }
  });
});
