import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { SpinachPlaced } from "./SpinachLeaves";
import {
  SPINACH_GLYPH_DIAMETER_RATIO,
  SPINACH_LEAVES,
  SPINACH_PALETTE,
  SPINACH_ROTATION_RANGE_DEGREES,
  spinachBakeState,
  spinachPlacementRotation,
} from "./spinachLeavesData";

function channels(hex: string): [number, number, number] {
  const v = hex.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16)) as [number, number, number];
}

describe("SpinachPlaced (Topping Visuals 2.0, Cycle 25 spinach-artichoke-pizza)", () => {
  it("renders a Style Lock V2 64x64 SVG without ids, defs or gradients", () => {
    const html = renderToStaticMarkup(<SpinachPlaced />);
    expect(html).toContain('viewBox="0 0 64 64"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('class="ingredient-glyph ingredient-glyph--spinach-placed"');
    expect(html).toContain('data-ingredient-visual="spinach-leaves"');
    expect(html).toContain('data-spinach-placed="true"');
    expect(html).toContain('data-spinach-bake-state="raw"');
    expect(html).not.toMatch(/<defs|linearGradient|radialGradient|url\(#|\sid=/);
  });

  it("is a clump of six leaves with a midrib, side veins and a glint each (no stem, unlike the selection icon)", () => {
    const html = renderToStaticMarkup(<SpinachPlaced />);
    expect(SPINACH_LEAVES).toHaveLength(6);
    for (const part of ["leaf-body", "midrib", "veins", "glint"]) {
      expect((html.match(new RegExp(`data-spinach-part="${part}"`, "g")) ?? []).length).toBe(6);
    }
    expect(html).not.toContain("#2c5a2a"); // the icon's stem colour
  });

  it("stays a deep green in every bake state and darkens as it bakes", () => {
    let previous = Infinity;
    for (const state of ["raw", "warming", "roasted", "charred"] as const) {
      const [r, g, b] = channels(SPINACH_PALETTE[state].leaf.mid);
      expect(g).toBeGreaterThan(r);
      expect(g).toBeGreaterThan(b);
      expect(g).toBeLessThan(140); // deep, not the icon's bright leaf green
      expect(g).toBeLessThanOrEqual(previous);
      previous = g;
    }
    expect(spinachBakeState(0.4)).toBe("warming");
    expect(spinachBakeState(0.9)).toBe("roasted");
    expect(spinachBakeState(1.5)).toBe("charred");
    expect(renderToStaticMarkup(<SpinachPlaced bakeHeat={0.4} />)).not.toContain("edge-toast");
    expect((renderToStaticMarkup(<SpinachPlaced bakeHeat={0.9} />).match(/edge-toast/g) ?? []).length).toBe(6);
  });

  it("is sized at 27% of the dough and disperses rotation deterministically over +/-180 degrees", () => {
    expect(SPINACH_GLYPH_DIAMETER_RATIO).toBeCloseTo(0.27, 5);
    const a = spinachPlacementRotation(58, 79);
    const b = spinachPlacementRotation(25, 36);
    expect(a).toBe(spinachPlacementRotation(58, 79));
    expect(a).not.toBe(b);
    expect(Math.abs(a)).toBeLessThanOrEqual(SPINACH_ROTATION_RANGE_DEGREES);
    expect(Math.abs(b)).toBeLessThanOrEqual(SPINACH_ROTATION_RANGE_DEGREES);
  });
});
