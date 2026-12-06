import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { HamSlices } from "./HamSlices";
import {
  HAM_GLYPH_DIAMETER_RATIO,
  HAM_PALETTE,
  HAM_SLICES,
  hamBakeState,
} from "./hamSlicesData";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 11 bambino): pins the structural, bake-state, and colour
 * contract of the placed cooked-ham slices -- two softly overlapping rosy-pink thin slices with
 * outer fat border, fine marbling veins, and oven-toasted edge curl during BAKE -> RESULT inside a
 * 64x64 viewBox, replacing the bone-in 🍖 meat emoji.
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

describe("HamSlices (placed-only drawing)", () => {
  it("is a self-contained 64x64, 1em, aria-hidden svg with no ids, defs, or gradients", () => {
    const { container } = render(<HamSlices />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("data-ingredient-visual", "ham-slices");
    expect(svg).toHaveAttribute("data-ham-bake-state", "raw");
    expect(svg).toHaveAttribute("viewBox", "0 0 64 64");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveAttribute("focusable", "false");
    expect(svg).toHaveAttribute("width", "1em");
    expect(svg).toHaveAttribute("height", "1em");
    expect(container.innerHTML).not.toMatch(/\sid=|url\(#|<defs|Gradient/);
    expect(container.innerHTML).not.toContain("\u{1F356}");
  });

  it("draws two overlapping slices with meat body, fat rim, marbling, fold shading, outline, and bake toast edge", () => {
    const { container } = render(<HamSlices bakeHeat={1} />);
    const slices = container.querySelectorAll("g[data-ham-slice]");
    expect(slices).toHaveLength(HAM_SLICES.length);
    expect(slices).toHaveLength(2);

    for (const slice of slices) {
      expect(slice.querySelector('[data-ham-part="contact-shadow"]')).not.toBeNull();
      expect(slice.querySelector('[data-ham-part="meat-body"]')).not.toBeNull();
      expect(slice.querySelector('[data-ham-part="fat-rim"]')).not.toBeNull();
      expect(slice.querySelector('[data-ham-part="marbling"]')).not.toBeNull();
      expect(slice.querySelector('[data-ham-part="fold-shade"]')).not.toBeNull();
      expect(slice.querySelector('[data-ham-part="outline"]')).not.toBeNull();
      expect(slice.querySelector('[data-ham-part="toast-edge"]')).not.toBeNull();
    }
    for (const path of container.querySelectorAll("path")) {
      expect(path.getAttribute("d")).not.toMatch(/NaN|undefined/);
    }
  });

  it.each([
    [0, "raw", false],
    [0.45, "warmed", true],
    [1.0, "roasted", true],
    [1.6, "charred", true],
  ] as const)("maps bakeHeat %s to %s state (toast edge visible=%s)", (heat, expectedState, hasToast) => {
    expect(hamBakeState(heat)).toBe(expectedState);
    const { container } = render(<HamSlices bakeHeat={heat} />);
    expect(container.querySelector("svg")).toHaveAttribute("data-ham-bake-state", expectedState);
    expect(container.querySelectorAll('[data-ham-part="toast-edge"]').length > 0).toBe(hasToast);
  });

  it("keeps rosy-pink ham distinct from red tomato sauce (#c73b2e) and deepens edge toasting when roasted", () => {
    expect(relativeLuminance(HAM_PALETTE.roasted.meat.front)).toBeLessThan(
      relativeLuminance(HAM_PALETTE.raw.meat.front),
    );
    expect(HAM_PALETTE.roasted.toastEdgeOpacity).toBeGreaterThan(HAM_PALETTE.warmed.toastEdgeOpacity);
    expect(contrastRatio(HAM_PALETTE.raw.meat.front, "#c73b2e")).toBeGreaterThan(2.0);
    expect(contrastRatio(HAM_PALETTE.raw.fatRim.front, "#c73b2e")).toBeGreaterThan(3.5);
  });

  it("keeps slice centers comfortably inside the 64x64 viewBox and within real proportion ratio", () => {
    for (const slice of HAM_SLICES) {
      expect(slice.cx).toBeGreaterThanOrEqual(20);
      expect(slice.cx).toBeLessThanOrEqual(44);
      expect(slice.cy).toBeGreaterThanOrEqual(20);
      expect(slice.cy).toBeLessThanOrEqual(44);
    }
    expect(HAM_GLYPH_DIAMETER_RATIO).toBeGreaterThanOrEqual(0.24);
    expect(HAM_GLYPH_DIAMETER_RATIO).toBeLessThanOrEqual(0.32);
  });
});
