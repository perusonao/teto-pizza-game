import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ArtichokeQuarters } from "./ArtichokeQuarters";
import {
  ARTICHOKE_GLYPH_DIAMETER_RATIO,
  ARTICHOKE_QUARTERS,
  ARTICHOKE_ROTATION_RANGE_DEGREES,
  artichokeBakeState,
  artichokePlacementRotation,
} from "./artichokeQuartersData";

describe("ArtichokeQuarters (Topping Visuals 2.0, Cycle 25 spinach-artichoke-pizza)", () => {
  it("renders a Style Lock V2 64x64 SVG without ids, defs or gradients", () => {
    const html = renderToStaticMarkup(<ArtichokeQuarters />);
    expect(html).toContain('viewBox="0 0 64 64"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('class="ingredient-glyph ingredient-glyph--artichoke-quarters"');
    expect(html).toContain('data-ingredient-visual="artichoke-quarter"');
    expect(html).toContain('data-artichoke-placed="true"');
    expect(html).toContain('data-artichoke-bake-state="raw"');
    expect(html).not.toMatch(/<defs|linearGradient|radialGradient|url\(#|\sid=/);
  });

  it("is two overlapping quartered hearts, each with a back, petal rows, a cut face and a choke", () => {
    const html = renderToStaticMarkup(<ArtichokeQuarters />);
    expect(ARTICHOKE_QUARTERS).toHaveLength(2);
    expect(html).toContain('data-artichoke-quarter="rear"');
    expect(html).toContain('data-artichoke-quarter="front"');
    for (const part of ["back", "petal-rows", "cut-face", "face-lines", "choke", "highlight"]) {
      expect((html.match(new RegExp(`data-artichoke-part="${part}"`, "g")) ?? []).length).toBe(2);
    }
    // the two quarters sit in different orientations
    expect(new Set(ARTICHOKE_QUARTERS.map((q) => q.angle)).size).toBe(2);
  });

  it("keeps both quarters inside the 64x64 box", () => {
    for (const q of ARTICHOKE_QUARTERS) {
      const reach = 17.6 * q.scale; // the quarter's furthest point from its centre in its own frame
      expect(q.cx - reach).toBeGreaterThanOrEqual(-2);
      expect(q.cx + reach).toBeLessThanOrEqual(66);
      expect(q.cy - reach).toBeGreaterThanOrEqual(-2);
      expect(q.cy + reach).toBeLessThanOrEqual(66);
    }
  });

  it("browns the petal tips only from roasted on, across four ordered bake states", () => {
    expect(artichokeBakeState(0)).toBe("raw");
    expect(artichokeBakeState(0.4)).toBe("warming");
    expect(artichokeBakeState(0.9)).toBe("roasted");
    expect(artichokeBakeState(1.5)).toBe("charred");
    expect(renderToStaticMarkup(<ArtichokeQuarters bakeHeat={0.4} />)).not.toContain("tip-toast");
    expect((renderToStaticMarkup(<ArtichokeQuarters bakeHeat={0.9} />).match(/tip-toast/g) ?? []).length).toBe(2);
  });

  it("is sized at 25% of the dough and disperses rotation deterministically over +/-180 degrees", () => {
    expect(ARTICHOKE_GLYPH_DIAMETER_RATIO).toBeCloseTo(0.25, 5);
    const a = artichokePlacementRotation(38, 79);
    const b = artichokePlacementRotation(50, 52);
    expect(a).toBe(artichokePlacementRotation(38, 79));
    expect(a).not.toBe(b);
    expect(Math.abs(a)).toBeLessThanOrEqual(ARTICHOKE_ROTATION_RANGE_DEGREES);
    expect(Math.abs(b)).toBeLessThanOrEqual(ARTICHOKE_ROTATION_RANGE_DEGREES);
  });
});
