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
 * Topping Visuals 2.0 (Issue #824, Cycle 12 hawaiian): pins the structural, bake-state, and colour
 * contract of the placed ham slices -- three varied flat knife-cut rosy-pink ham pieces in a natural
 * triangular cluster with thin fat-cap trim and caramelized baked edges inside a 64x64 viewBox,
 * replacing the cartoon bone-in meat chunk emoji (🍖).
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

  it("draws three varied knife-cut slices with contact shadow, meat face, shade, grain, marbling, and bake roast edges", () => {
    const { container } = render(<HamSlices bakeHeat={1} />);
    const slices = container.querySelectorAll("g[data-ham-slice]");
    expect(slices).toHaveLength(HAM_SLICES.length);
    expect(slices).toHaveLength(3);
    expect(new Set(HAM_SLICES.map((s) => s.variant)).size).toBe(3);

    for (const slice of slices) {
      expect(slice.querySelector('[data-ham-part="contact-shadow"]')).not.toBeNull();
      expect(slice.querySelector('[data-ham-part="meat-face"]')).not.toBeNull();
      expect(slice.querySelector('[data-ham-part="fold-shade"]')).not.toBeNull();
      expect(slice.querySelector('[data-ham-part="muscle-grain"]')).not.toBeNull();
      expect(slice.querySelector('[data-ham-part="marbling"]')).not.toBeNull();
      expect(slice.querySelector('[data-ham-part="roast-edge"]')).not.toBeNull();
    }
    expect(container.querySelectorAll('[data-ham-part="fat-cap"]').length).toBeGreaterThanOrEqual(2);
    for (const path of container.querySelectorAll("path")) {
      expect(path.getAttribute("d")).not.toMatch(/NaN|undefined/);
    }
  });

  it.each([
    [0, "raw", false],
    [0.45, "warming", true],
    [1.0, "roasted", true],
    [1.6, "charred", true],
  ] as const)("maps bakeHeat %s to %s state (roast edge visible=%s)", (heat, expectedState, hasRoastEdge) => {
    expect(hamBakeState(heat)).toBe(expectedState);
    const { container } = render(<HamSlices bakeHeat={heat} />);
    expect(container.querySelector("svg")).toHaveAttribute("data-ham-bake-state", expectedState);
    expect(container.querySelectorAll('[data-ham-part="roast-edge"]').length > 0).toBe(hasRoastEdge);
  });

  it("darkens and caramelizes baked ham while keeping rosy ham separation from tomato sauce (#c73b2e) and pepperoni (#c63324)", () => {
    expect(relativeLuminance(HAM_PALETTE.roasted.meat.front)).toBeLessThan(
      relativeLuminance(HAM_PALETTE.raw.meat.front),
    );
    expect(HAM_PALETTE.roasted.roastEdgeOpacity).toBeGreaterThan(HAM_PALETTE.warming.roastEdgeOpacity);
    expect(contrastRatio(HAM_PALETTE.raw.meat.front, "#c73b2e")).toBeGreaterThan(2.0);
    expect(contrastRatio(HAM_PALETTE.raw.meat.front, "#c63324")).toBeGreaterThan(2.0);
  });

  it("keeps all three slice centers comfortably inside the 64x64 viewBox and within real proportion ratio", () => {
    for (const slice of HAM_SLICES) {
      expect(slice.cx).toBeGreaterThanOrEqual(16);
      expect(slice.cx).toBeLessThanOrEqual(48);
      expect(slice.cy).toBeGreaterThanOrEqual(16);
      expect(slice.cy).toBeLessThanOrEqual(48);
    }
    expect(HAM_GLYPH_DIAMETER_RATIO).toBeGreaterThanOrEqual(0.24);
    expect(HAM_GLYPH_DIAMETER_RATIO).toBeLessThanOrEqual(0.32);
  });
});
