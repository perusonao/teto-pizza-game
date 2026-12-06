import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { BaconStrips } from "./BaconStrips";
import {
  BACON_BAKE_PALETTE,
  BACON_GLYPH_DIAMETER_RATIO,
  BACON_PALETTE,
  BACON_ROTATION_RANGE_DEGREES,
  BACON_STRIPS,
  STRIP_LOCAL_HALF_HEIGHT,
  STRIP_LOCAL_HALF_WIDTH,
  baconBakeState,
} from "./baconStripsData";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 4 breakfast-pizza / Cycle 17 meat-lovers): pins the structural,
 * dough-relative proportion, bake-heat transition, and colour contract of the placed cut bacon strips --
 * two staggered wavy-curled tanzaku strips, each with cured lean layers, muscle grain, cream-to-golden
 * fat marbling, a darker smoked thickness edge, contact shadow, and oven-crisped roast rims inside a
 * 64x64 viewBox, harmonized with `bacon-rashers` and never the emoji.
 */
afterEach(() => {
  cleanup();
});

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function relativeLuminance(hex: string): number {
  const channel = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = rgb(hex);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("BaconStrips (placed-only drawing)", () => {
  it("is a self-contained 64x64, 1em, aria-hidden svg with no ids, defs, or gradients", () => {
    const { container } = render(<BaconStrips />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("data-ingredient-visual", "bacon-strips");
    expect(svg).toHaveAttribute("data-bacon-bake-state", "raw");
    expect(svg).toHaveAttribute("viewBox", "0 0 64 64");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveAttribute("focusable", "false");
    expect(svg).toHaveAttribute("width", "1em");
    expect(svg).toHaveAttribute("height", "1em");
    expect(container.innerHTML).not.toMatch(/\sid=|url\(#|<defs|Gradient/);
  });

  it("draws two staggered wavy cut strips, each with lean bands, cream fat marbling, thickness edge, contact shadow, and outline", () => {
    const { container } = render(<BaconStrips bakeHeat={1} />);
    const strips = container.querySelectorAll("g[data-bacon-strip]");
    expect(strips).toHaveLength(BACON_STRIPS.length);
    expect(strips).toHaveLength(2);
    for (const strip of strips) {
      expect(strip.querySelector('[data-bacon-part="contact-shadow"]')).not.toBeNull();
      expect(strip.querySelector('[data-bacon-part="lean"]')).not.toBeNull();
      expect(strip.querySelector('[data-bacon-part="lean-deep"]')).not.toBeNull();
      expect(strip.querySelector('[data-bacon-part="muscle-grain"]')).not.toBeNull();
      expect(strip.querySelector('[data-bacon-part="thickness-edge"]')).not.toBeNull();
      expect(strip.querySelector('[data-bacon-part="fat-transition"]')).not.toBeNull();
      expect(strip.querySelector('[data-bacon-part="fat-cream"]')).not.toBeNull();
      expect(strip.querySelector('[data-bacon-part="fat-secondary"]')).not.toBeNull();
      expect(strip.querySelector('[data-bacon-part="fat-highlight"]')).not.toBeNull();
      expect(strip.querySelector('[data-bacon-part="rendered-gloss"]')).not.toBeNull();
      expect(strip.querySelector('[data-bacon-part="outline"]')).not.toBeNull();
      expect(strip.querySelector('[data-bacon-part="roast-edge"]')).not.toBeNull();
    }
    for (const path of container.querySelectorAll("path")) {
      expect(path.getAttribute("d")).not.toMatch(/NaN|undefined/);
    }
  });

  it.each([
    [0, "raw", false],
    [0.35, "raw", false],
    [0.55, "warming", true],
    [1.0, "roasted", true],
    [1.8, "charred", true],
  ] as const)("maps bakeHeat %s to %s state (roast edge & rendered gloss visible=%s)", (heat, expectedState, hasBakeDetails) => {
    expect(baconBakeState(heat)).toBe(expectedState);
    const { container } = render(<BaconStrips bakeHeat={heat} />);
    expect(container.querySelector("svg")).toHaveAttribute("data-bacon-bake-state", expectedState);
    expect(container.querySelectorAll('[data-bacon-part="roast-edge"]').length > 0).toBe(hasBakeDetails);
    expect(container.querySelectorAll('[data-bacon-part="rendered-gloss"]').length > 0).toBe(hasBakeDetails);
  });

  it("deepens lean meat and warms rendered fat monotonically from raw -> roasted -> charred", () => {
    expect(relativeLuminance(BACON_BAKE_PALETTE.raw.lean.front)).toBeGreaterThan(
      relativeLuminance(BACON_BAKE_PALETTE.roasted.lean.front),
    );
    expect(relativeLuminance(BACON_BAKE_PALETTE.roasted.lean.front)).toBeGreaterThan(
      relativeLuminance(BACON_BAKE_PALETTE.charred.lean.front),
    );
    expect(relativeLuminance(BACON_BAKE_PALETTE.raw.fatCream.front)).toBeGreaterThan(
      relativeLuminance(BACON_BAKE_PALETTE.roasted.fatCream.front),
    );
    expect(BACON_BAKE_PALETTE.roasted.heatShrink).toBeLessThan(BACON_BAKE_PALETTE.raw.heatShrink);
    expect(BACON_BAKE_PALETTE.charred.heatShrink).toBeLessThan(BACON_BAKE_PALETTE.roasted.heatShrink);
  });

  it("strips are staggered with distinct angles/phases, fit inside the 64x64 viewBox, and match real-world dough ratio", () => {
    expect(BACON_GLYPH_DIAMETER_RATIO).toBeGreaterThanOrEqual(0.24);
    expect(BACON_GLYPH_DIAMETER_RATIO).toBeLessThanOrEqual(0.3);
    expect(BACON_ROTATION_RANGE_DEGREES).toBe(180);
    const [back, front] = BACON_STRIPS;
    expect(Math.hypot(back.cx - front.cx, back.cy - front.cy)).toBeGreaterThanOrEqual(20);
    expect(Math.abs(back.angle - front.angle)).toBeGreaterThanOrEqual(10);
    expect(Boolean(back.flipX)).not.toBe(Boolean(front.flipX));
    for (const s of BACON_STRIPS) {
      const rad = (s.angle * Math.PI) / 180;
      const xReach =
        s.scale * (STRIP_LOCAL_HALF_WIDTH * Math.abs(Math.cos(rad)) + STRIP_LOCAL_HALF_HEIGHT * Math.abs(Math.sin(rad)));
      const yReach =
        s.scale * (STRIP_LOCAL_HALF_WIDTH * Math.abs(Math.sin(rad)) + STRIP_LOCAL_HALF_HEIGHT * Math.abs(Math.cos(rad)));
      expect(s.cx - xReach).toBeGreaterThanOrEqual(0);
      expect(s.cx + xReach).toBeLessThanOrEqual(64);
      expect(s.cy - yReach).toBeGreaterThanOrEqual(0);
      expect(s.cy + yReach).toBeLessThanOrEqual(64);
    }
  });

  it("keeps strong visual separation between cream fat, rosy lean meat, and smoked thickness edge (harmonized with bacon-rashers)", () => {
    expect(contrastRatio(BACON_PALETTE.fatCream.front, BACON_PALETTE.lean.front)).toBeGreaterThanOrEqual(3.5);
    expect(contrastRatio(BACON_PALETTE.fatCream.back, BACON_PALETTE.lean.back)).toBeGreaterThanOrEqual(3.5);
    expect(contrastRatio(BACON_PALETTE.fatCream.front, BACON_PALETTE.outline.front)).toBeGreaterThanOrEqual(9);
    expect(contrastRatio(BACON_BAKE_PALETTE.roasted.fatCream.front, BACON_BAKE_PALETTE.roasted.lean.front)).toBeGreaterThanOrEqual(3.5);
    expect(relativeLuminance(BACON_PALETTE.fatCream.front)).toBeGreaterThan(relativeLuminance(BACON_PALETTE.fatTransition.front));
    expect(relativeLuminance(BACON_PALETTE.fatTransition.front)).toBeGreaterThan(relativeLuminance(BACON_PALETTE.lean.front));
    expect(relativeLuminance(BACON_PALETTE.lean.front)).toBeGreaterThan(relativeLuminance(BACON_PALETTE.thicknessEdge.front));
    expect(relativeLuminance(BACON_PALETTE.thicknessEdge.front)).toBeGreaterThan(relativeLuminance(BACON_PALETTE.outline.front));

    // Harmonized with bacon-rashers contour (#5b1a1c) and never outputs the emoji.
    expect(BACON_PALETTE.outline.front).toBe("#5b1a1c");
    const { container } = render(<BaconStrips />);
    expect(container.innerHTML).not.toContain("\u{1F953}");
  });
});
