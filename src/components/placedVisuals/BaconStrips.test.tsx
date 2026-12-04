import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { BaconStrips } from "./BaconStrips";
import {
  BACON_PALETTE,
  BACON_STRIPS,
  STRIP_LOCAL_HALF_HEIGHT,
  STRIP_LOCAL_HALF_WIDTH,
} from "./baconStripsData";

/**
 * Topping Visuals 2.0 (Issue #824, breakfast-pizza / bacon): pins the structural and colour contract of the
 * placed cut bacon strips -- two staggered wavy-curled tanzaku strips, each with rosy cured lean layers,
 * cream-ivory fat marbling, and a darker smoked thickness edge inside a 64x64 viewBox, harmonized with
 * `bacon-rashers` and never the emoji.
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
    expect(svg).toHaveAttribute("viewBox", "0 0 64 64");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveAttribute("focusable", "false");
    expect(svg).toHaveAttribute("width", "1em");
    expect(svg).toHaveAttribute("height", "1em");
    expect(container.innerHTML).not.toMatch(/\sid=|url\(#|<defs|Gradient/);
  });

  it("draws two staggered wavy cut strips, each with lean bands, cream fat marbling, thickness edge, and outline", () => {
    const { container } = render(<BaconStrips />);
    const strips = container.querySelectorAll("g[data-bacon-strip]");
    expect(strips).toHaveLength(BACON_STRIPS.length);
    expect(strips).toHaveLength(2);
    for (const strip of strips) {
      expect(strip.querySelector('[data-bacon-part="lean"]')).not.toBeNull();
      expect(strip.querySelector('[data-bacon-part="lean-deep"]')).not.toBeNull();
      expect(strip.querySelector('[data-bacon-part="thickness-edge"]')).not.toBeNull();
      expect(strip.querySelector('[data-bacon-part="fat-transition"]')).not.toBeNull();
      expect(strip.querySelector('[data-bacon-part="fat-cream"]')).not.toBeNull();
      expect(strip.querySelector('[data-bacon-part="fat-secondary"]')).not.toBeNull();
      expect(strip.querySelector('[data-bacon-part="fat-highlight"]')).not.toBeNull();
      expect(strip.querySelector('[data-bacon-part="outline"]')).not.toBeNull();
    }
    for (const path of container.querySelectorAll("path")) {
      expect(path.getAttribute("d")).not.toMatch(/NaN|undefined/);
    }
  });

  it("strips are staggered with distinct angles/phases and fit inside the 64x64 viewBox", () => {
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
