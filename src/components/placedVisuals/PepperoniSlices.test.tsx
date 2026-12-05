import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { PepperoniSlices } from "./PepperoniSlices";
import {
  PEPPERONI_GLYPH_DIAMETER_RATIO,
  PEPPERONI_PALETTE,
  PEPPERONI_SLICES,
  SLICE_LOCAL_RADIUS,
  pepperoniBakeState,
} from "./pepperoniSlicesData";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 7 pepperoni): pins the structural, cup-and-char bake state,
 * and colour contract of the placed pepperoni slices -- two overlapping paprika-red cured slices with
 * fine fat marbling and bake-driven edge curl / char inside a 64x64 viewBox, never the 🔴 emoji.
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

describe("PepperoniSlices (placed-only drawing)", () => {
  it("is a self-contained 64x64, 1em, aria-hidden svg with no ids, defs, or gradients", () => {
    const { container } = render(<PepperoniSlices />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("data-ingredient-visual", "pepperoni-slices");
    expect(svg).toHaveAttribute("data-pepperoni-bake-state", "raw");
    expect(svg).toHaveAttribute("viewBox", "0 0 64 64");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveAttribute("focusable", "false");
    expect(svg).toHaveAttribute("width", "1em");
    expect(svg).toHaveAttribute("height", "1em");
    expect(container.innerHTML).not.toMatch(/\sid=|url\(#|<defs|Gradient/);
    expect(container.innerHTML).not.toContain("\u{1F534}");
  });

  it("draws two overlapping slices, each with curled rim, meat face, cup shadow, marbling, spice specks, oil sheen, and rim highlight", () => {
    const { container } = render(<PepperoniSlices bakeHeat={1} />);
    const slices = container.querySelectorAll("g[data-pepperoni-slice]");
    expect(slices).toHaveLength(PEPPERONI_SLICES.length);
    expect(slices).toHaveLength(2);
    for (const slice of slices) {
      expect(slice.querySelector('[data-pepperoni-part="curled-rim"]')).not.toBeNull();
      expect(slice.querySelector('[data-pepperoni-part="meat-face"]')).not.toBeNull();
      expect(slice.querySelector('[data-pepperoni-part="cup-shadow"]')).not.toBeNull();
      expect(slice.querySelectorAll('[data-pepperoni-part="fat-marbling"] ellipse').length).toBeGreaterThanOrEqual(8);
      expect(slice.querySelectorAll('[data-pepperoni-part="spice-specks"] circle').length).toBeGreaterThanOrEqual(5);
      expect(slice.querySelector('[data-pepperoni-part="oil-pool"]')).not.toBeNull();
      expect(slice.querySelector('[data-pepperoni-part="oil-glint"]')).not.toBeNull();
      expect(slice.querySelector('[data-pepperoni-part="rim-highlight"]')).not.toBeNull();
      expect(slice.querySelector('[data-pepperoni-part="char-edge"]')).not.toBeNull();
    }
    for (const path of container.querySelectorAll("path")) {
      expect(path.getAttribute("d")).not.toMatch(/NaN|undefined/);
    }
  });

  it.each([
    [0, "raw", false],
    [0.55, "cupping", true],
    [1.0, "cupped", true],
    [1.8, "charred", true],
  ] as const)("maps bakeHeat %s to %s state (char edge visible=%s)", (heat, expectedState, hasChar) => {
    expect(pepperoniBakeState(heat)).toBe(expectedState);
    const { container } = render(<PepperoniSlices bakeHeat={heat} />);
    expect(container.querySelector("svg")).toHaveAttribute("data-pepperoni-bake-state", expectedState);
    const charEdges = container.querySelectorAll('[data-pepperoni-part="char-edge"]');
    expect(charEdges.length > 0).toBe(hasChar);
  });

  it("deepens edge curl, cup shadow, and rendered oil sheen when baked to ideal cupped state", () => {
    expect(PEPPERONI_PALETTE.cupped.curlAmount).toBeGreaterThan(PEPPERONI_PALETTE.raw.curlAmount);
    expect(PEPPERONI_PALETTE.cupped.cupShadowOpacity).toBeGreaterThan(PEPPERONI_PALETTE.raw.cupShadowOpacity);
    expect(PEPPERONI_PALETTE.cupped.oilOpacity).toBeGreaterThan(PEPPERONI_PALETTE.raw.oilOpacity);
    expect(PEPPERONI_PALETTE.cupped.rimHighlightOpacity).toBeGreaterThan(PEPPERONI_PALETTE.raw.rimHighlightOpacity);
    expect(relativeLuminance(PEPPERONI_PALETTE.cupped.rimOuter.front)).toBeLessThan(
      relativeLuminance(PEPPERONI_PALETTE.raw.rimOuter.front),
    );
  });

  it("places two staggered slices that overlap slightly and stay cleanly inside the 64x64 viewBox", () => {
    const [back, front] = PEPPERONI_SLICES;
    const dist = Math.hypot(back.cx - front.cx, back.cy - front.cy);
    expect(dist).toBeGreaterThanOrEqual(20);
    expect(dist).toBeLessThan((back.scale + front.scale) * SLICE_LOCAL_RADIUS);
    expect(Math.abs(back.angle - front.angle)).toBeGreaterThanOrEqual(20);
    expect(back.rufflePhase).not.toBe(front.rufflePhase);
    for (const s of PEPPERONI_SLICES) {
      const reach = s.scale * SLICE_LOCAL_RADIUS;
      expect(s.cx - reach).toBeGreaterThanOrEqual(0);
      expect(s.cx + reach).toBeLessThanOrEqual(64);
      expect(s.cy - reach).toBeGreaterThanOrEqual(0);
      expect(s.cy + reach).toBeLessThanOrEqual(64);
    }
    expect(PEPPERONI_GLYPH_DIAMETER_RATIO).toBeGreaterThanOrEqual(0.24);
    expect(PEPPERONI_GLYPH_DIAMETER_RATIO).toBeLessThanOrEqual(0.32);
  });

  it("keeps readable contrast between marbling flecks, cured meat face, and curled rim", () => {
    for (const state of ["raw", "cupped"] as const) {
      const p = PEPPERONI_PALETTE[state];
      expect(contrastRatio(p.fatCream, p.meat.front)).toBeGreaterThanOrEqual(2.5);
      expect(contrastRatio(p.fatCream, p.rimOuter.front)).toBeGreaterThanOrEqual(6);
      expect(relativeLuminance(p.fatCream)).toBeGreaterThan(relativeLuminance(p.meat.front));
      expect(relativeLuminance(p.meat.front)).toBeGreaterThan(relativeLuminance(p.curledWall.front));
      expect(relativeLuminance(p.curledWall.front)).toBeGreaterThan(relativeLuminance(p.rimOuter.front));
    }
  });
});
