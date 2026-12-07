import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { GarlicSlices } from "./GarlicSlices";
import {
  GARLIC_GLYPH_DIAMETER_RATIO,
  GARLIC_PALETTE,
  GARLIC_ROTATION_RANGE_DEGREES,
  GARLIC_SLICES,
  garlicBakeState,
  garlicPlacementRotation,
} from "./garlicSlicesData";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 8 marinara -> Cycle 21 grandma-pizza): pins the
 * structural, bake-state, rotation dispersion, and colour contract of the placed garlic slices --
 * four slim papery-translucent shaved slices with delicate open germ-vein lines, 180-degree
 * deterministic rotation dispersion (`--garlic-rotation`), and selective amber-brown toasted tips
 * during BAKE -> RESULT inside a 64x64 viewBox, replacing the whole unpeeled 🧄 bulb emoji.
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

function angularDeltaDeg(a: number, b: number): number {
  const diff = Math.abs((((a - b) % 360) + 540) % 360 - 180);
  return diff;
}

describe("GarlicSlices (placed-only drawing)", () => {
  it("is a self-contained 64x64, 1em, aria-hidden svg with rotation hook and no ids, defs, or gradients", () => {
    const { container } = render(<GarlicSlices />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("data-ingredient-visual", "garlic-slices");
    expect(svg).toHaveAttribute("data-garlic-bake-state", "raw");
    expect(svg).toHaveAttribute("viewBox", "0 0 64 64");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveAttribute("focusable", "false");
    expect(svg).toHaveAttribute("width", "1em");
    expect(svg).toHaveAttribute("height", "1em");
    expect(svg?.style.transform).toContain("var(--garlic-rotation");
    expect(container.innerHTML).not.toMatch(/\sid=|url\(#|<defs|Gradient/);
    expect(container.innerHTML).not.toContain("\u{1F9C4}");
  });

  it("draws four varied slim slices with shadow, outer rim, flesh, open germ vein, highlight, and selective bake toast tips", () => {
    const { container } = render(<GarlicSlices bakeHeat={1} />);
    const slices = container.querySelectorAll("g[data-garlic-slice]");
    expect(slices).toHaveLength(GARLIC_SLICES.length);
    expect(slices).toHaveLength(4);
    expect(new Set(GARLIC_SLICES.map((s) => s.variant)).size).toBe(4);

    for (const slice of slices) {
      expect(slice.querySelector('[data-garlic-part="shadow"]')).not.toBeNull();
      expect(slice.querySelector('[data-garlic-part="outer-rim"]')).not.toBeNull();
      expect(slice.querySelector('[data-garlic-part="flesh"]')).not.toBeNull();
      const germ = slice.querySelector('[data-garlic-part="germ-core"]');
      expect(germ).not.toBeNull();
      // Open fine germ-vein stroke rather than a filled closed bean-eye oval.
      expect(germ).toHaveAttribute("fill", "none");
      expect(slice.querySelector('[data-garlic-part="highlight"]')).not.toBeNull();
      expect(slice.querySelector('[data-garlic-part="toast-edge"]')).not.toBeNull();
    }
    for (const path of container.querySelectorAll("path")) {
      expect(path.getAttribute("d")).not.toMatch(/NaN|undefined/);
    }
  });

  it.each([
    [0, "raw", false],
    [0.45, "warming", true],
    [1.0, "toasted", true],
    [1.6, "charred", true],
  ] as const)("maps bakeHeat %s to %s state (toast edge visible=%s)", (heat, expectedState, hasToast) => {
    expect(garlicBakeState(heat)).toBe(expectedState);
    const { container } = render(<GarlicSlices bakeHeat={heat} />);
    expect(container.querySelector("svg")).toHaveAttribute("data-garlic-bake-state", expectedState);
    expect(container.querySelectorAll('[data-garlic-part="toast-edge"]').length > 0).toBe(hasToast);
  });

  it("toasts the outer rim darker while keeping creamy ivory contrast against tomato sauce (#c73b2e)", () => {
    expect(relativeLuminance(GARLIC_PALETTE.toasted.rim.front)).toBeLessThan(
      relativeLuminance(GARLIC_PALETTE.raw.rim.front),
    );
    expect(GARLIC_PALETTE.toasted.toastArcOpacity).toBeGreaterThan(GARLIC_PALETTE.warming.toastArcOpacity);
    expect(GARLIC_PALETTE.toasted.outlineWidth).toBeLessThan(1.0);
    expect(contrastRatio(GARLIC_PALETTE.raw.flesh.front, "#c73b2e")).toBeGreaterThan(3.5);
    expect(contrastRatio(GARLIC_PALETTE.toasted.flesh.front, "#c73b2e")).toBeGreaterThan(3.0);
  });

  it("keeps all four slice centers comfortably inside the 64x64 viewBox and within real proportion ratio", () => {
    for (const slice of GARLIC_SLICES) {
      expect(slice.cx).toBeGreaterThanOrEqual(15);
      expect(slice.cx).toBeLessThanOrEqual(49);
      expect(slice.cy).toBeGreaterThanOrEqual(15);
      expect(slice.cy).toBeLessThanOrEqual(49);
    }
    expect(GARLIC_GLYPH_DIAMETER_RATIO).toBeGreaterThanOrEqual(0.2);
    expect(GARLIC_GLYPH_DIAMETER_RATIO).toBeLessThanOrEqual(0.26);
  });

  it("disperses symmetric Grandma Pizza (38, 70) / (62, 70) and Marinara placements deterministically within +/-180 deg", () => {
    expect(GARLIC_ROTATION_RANGE_DEGREES).toBe(180);
    const gLeft = garlicPlacementRotation(38, 70);
    const gRight = garlicPlacementRotation(62, 70);
    expect(gLeft).toBe(garlicPlacementRotation(38, 70));
    expect(gLeft).toBeGreaterThanOrEqual(-180);
    expect(gLeft).toBeLessThanOrEqual(180);
    expect(gRight).toBeGreaterThanOrEqual(-180);
    expect(gRight).toBeLessThanOrEqual(180);
    expect(angularDeltaDeg(gLeft, gRight)).toBeGreaterThan(35);

    const m1 = garlicPlacementRotation(33, 41);
    const m2 = garlicPlacementRotation(69, 43);
    const m3 = garlicPlacementRotation(50, 68);
    expect(angularDeltaDeg(m1, m2)).toBeGreaterThan(25);
    expect(angularDeltaDeg(m2, m3)).toBeGreaterThan(25);
    expect(angularDeltaDeg(m1, m3)).toBeGreaterThan(25);
  });
});
