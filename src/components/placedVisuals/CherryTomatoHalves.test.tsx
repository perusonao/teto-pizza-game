import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { CherryTomatoHalves } from "./CherryTomatoHalves";
import {
  CHERRY_TOMATO_GLYPH_DIAMETER_RATIO,
  CHERRY_TOMATO_HALVES,
  CHERRY_TOMATO_PALETTE,
  CHERRY_TOMATO_ROTATION_RANGE_DEGREES,
  cherryTomatoBakeState,
} from "./cherryTomatoHalvesData";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 15 genovese): pins the structural, bake-state, and
 * colour contract of the placed cherry tomato halves -- a stemless pair (cut-face-up twin-locule
 * half + tilted glossy-dome half) with golden-cream seeds, wet juice glints, and oven-roasted
 * skin wrinkles + caramelized rims when baked, replacing the whole stem-on 🍅 emoji.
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

describe("CherryTomatoHalves (placed-only drawing)", () => {
  it("is a self-contained 64x64, 1em, aria-hidden svg with no ids, defs, or gradients", () => {
    const { container } = render(<CherryTomatoHalves />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("data-ingredient-visual", "cherry-tomato-halves");
    expect(svg).toHaveAttribute("data-cherry-tomato-bake-state", "raw");
    expect(svg).toHaveAttribute("viewBox", "0 0 64 64");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveAttribute("focusable", "false");
    expect(svg).toHaveAttribute("width", "1em");
    expect(svg).toHaveAttribute("height", "1em");
    expect(container.innerHTML).not.toMatch(/\sid=|url\(#|<defs|Gradient/);
    expect(container.innerHTML).not.toContain("\u{1F345}");
  });

  it("draws two distinct stemless halves (cutFace + tiltedHalf) with skin, flesh, twin locules, septum, seeds, gloss, wrinkles, and roast edges", () => {
    const { container } = render(<CherryTomatoHalves bakeHeat={1} />);
    const halves = container.querySelectorAll("g[data-cherry-tomato-half]");
    expect(halves).toHaveLength(CHERRY_TOMATO_HALVES.length);
    expect(halves).toHaveLength(2);
    expect(new Set(CHERRY_TOMATO_HALVES.map((h) => h.variant)).size).toBe(2);

    for (const half of halves) {
      expect(half.querySelector('[data-cherry-tomato-part="juice-halo"]')).not.toBeNull();
      expect(half.querySelector('[data-cherry-tomato-part="contact-shadow"]')).not.toBeNull();
      expect(half.querySelector('[data-cherry-tomato-part="skin"]')).not.toBeNull();
      expect(half.querySelector('[data-cherry-tomato-part="flesh"]')).not.toBeNull();
      expect(half.querySelectorAll('[data-cherry-tomato-part="locule"]')).toHaveLength(2);
      expect(half.querySelector('[data-cherry-tomato-part="septum"]')).not.toBeNull();
      expect(half.querySelectorAll('[data-cherry-tomato-part="seed"]').length).toBeGreaterThanOrEqual(3);
      expect(half.querySelector('[data-cherry-tomato-part="gloss"]')).not.toBeNull();
      expect(half.querySelector('[data-cherry-tomato-part="skin-wrinkle"]')).not.toBeNull();
      expect(half.querySelector('[data-cherry-tomato-part="roast-edge"]')).not.toBeNull();
    }
    expect(container.querySelectorAll('[data-cherry-tomato-part="dome-highlight"]')).toHaveLength(1);

    for (const path of container.querySelectorAll("path")) {
      expect(path.getAttribute("d")).not.toMatch(/NaN|undefined/);
    }
  });

  it.each([
    [0, "raw", false],
    [0.45, "warming", true],
    [1.0, "roasted", true],
    [1.6, "charred", true],
  ] as const)("maps bakeHeat %s to %s state (wrinkles & roast edge visible=%s)", (heat, expectedState, hasBakeDetails) => {
    expect(cherryTomatoBakeState(heat)).toBe(expectedState);
    const { container } = render(<CherryTomatoHalves bakeHeat={heat} />);
    expect(container.querySelector("svg")).toHaveAttribute("data-cherry-tomato-bake-state", expectedState);
    expect(container.querySelectorAll('[data-cherry-tomato-part="skin-wrinkle"]').length > 0).toBe(hasBakeDetails);
    expect(container.querySelectorAll('[data-cherry-tomato-part="roast-edge"]').length > 0).toBe(hasBakeDetails);
  });

  it("concentrates color, shrinks gently, and increases gloss when baked while standing out sharply on pesto (#7a9445) and mozzarella (#fdf6e3)", () => {
    expect(CHERRY_TOMATO_PALETTE.roasted.heatShrink).toBeLessThan(CHERRY_TOMATO_PALETTE.raw.heatShrink);
    expect(CHERRY_TOMATO_PALETTE.roasted.glossOpacity).toBeGreaterThan(CHERRY_TOMATO_PALETTE.raw.glossOpacity);
    expect(CHERRY_TOMATO_PALETTE.roasted.wrinkleOpacity).toBeGreaterThan(CHERRY_TOMATO_PALETTE.raw.wrinkleOpacity);
    expect(relativeLuminance(CHERRY_TOMATO_PALETTE.roasted.skin.front)).toBeLessThan(
      relativeLuminance(CHERRY_TOMATO_PALETTE.raw.skin.front),
    );
    // Vivid red skin stands out cleanly on creamy mozzarella and dark-red outline separates cleanly from pesto green.
    expect(contrastRatio(CHERRY_TOMATO_PALETTE.raw.skin.front, "#fdf6e3")).toBeGreaterThan(4.0);
    expect(contrastRatio(CHERRY_TOMATO_PALETTE.raw.outline.front, "#7a9445")).toBeGreaterThan(2.2);
  });

  it("keeps both half centers comfortably inside the 64x64 viewBox and within real cherry-tomato proportion ratio", () => {
    for (const half of CHERRY_TOMATO_HALVES) {
      expect(half.cx).toBeGreaterThanOrEqual(18);
      expect(half.cx).toBeLessThanOrEqual(46);
      expect(half.cy).toBeGreaterThanOrEqual(18);
      expect(half.cy).toBeLessThanOrEqual(46);
    }
    expect(CHERRY_TOMATO_GLYPH_DIAMETER_RATIO).toBeGreaterThanOrEqual(0.2);
    expect(CHERRY_TOMATO_GLYPH_DIAMETER_RATIO).toBeLessThanOrEqual(0.28);
    expect(CHERRY_TOMATO_ROTATION_RANGE_DEGREES).toBeGreaterThanOrEqual(45);
  });
});
