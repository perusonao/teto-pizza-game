import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { TunaFlakes } from "./TunaFlakes";
import {
  TUNA_CHUNKS,
  TUNA_CRUMBS,
  TUNA_GLYPH_DIAMETER_RATIO,
  TUNA_PALETTE,
  TUNA_ROTATION_RANGE_DEGREES,
  tunaBakeState,
} from "./tunaFlakesData";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 14 tonno-e-cipolla): pins the structural, bake-state,
 * and colour contract of the placed flaked tuna chunks -- organic clusters of ragged oil-packed
 * tuna morsels with striated muscle grain, layered shreds, loose crumbs, and toasted fiber tips
 * when baked, replacing the tropical angelfish emoji (🐠).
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

describe("TunaFlakes (placed-only drawing)", () => {
  it("is a self-contained 64x64, 1em, aria-hidden svg with no ids, defs, or gradients", () => {
    const { container } = render(<TunaFlakes />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("data-ingredient-visual", "tuna-flakes");
    expect(svg).toHaveAttribute("data-tuna-bake-state", "raw");
    expect(svg).toHaveAttribute("viewBox", "0 0 64 64");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveAttribute("focusable", "false");
    expect(svg).toHaveAttribute("width", "1em");
    expect(svg).toHaveAttribute("height", "1em");
    expect(container.innerHTML).not.toMatch(/\sid=|url\(#|<defs|Gradient/);
    expect(container.innerHTML).not.toContain("\u{1F420}");
  });

  it("draws four distinct flaked chunks plus loose crumbs with oil halo, shadow, body, flake layer, striations, highlights, oil sheen, and roast tips", () => {
    const { container } = render(<TunaFlakes bakeHeat={1} />);
    const chunks = container.querySelectorAll("g[data-tuna-chunk]");
    const crumbs = container.querySelectorAll("path[data-tuna-crumb]");
    expect(chunks).toHaveLength(TUNA_CHUNKS.length);
    expect(chunks).toHaveLength(4);
    expect(crumbs).toHaveLength(TUNA_CRUMBS.length);
    expect(crumbs).toHaveLength(4);
    expect(new Set(TUNA_CHUNKS.map((c) => c.variant)).size).toBe(4);

    for (const chunk of chunks) {
      expect(chunk.querySelector('[data-tuna-part="oil-halo"]')).not.toBeNull();
      expect(chunk.querySelector('[data-tuna-part="contact-shadow"]')).not.toBeNull();
      expect(chunk.querySelector('[data-tuna-part="body"]')).not.toBeNull();
      expect(chunk.querySelector('[data-tuna-part="flake-layer"]')).not.toBeNull();
      expect(chunk.querySelector('[data-tuna-part="crevice-shadow"]')).not.toBeNull();
      expect(chunk.querySelector('[data-tuna-part="fiber-grooves"]')).not.toBeNull();
      expect(chunk.querySelector('[data-tuna-part="fiber-highlights"]')).not.toBeNull();
      expect(chunk.querySelector('[data-tuna-part="oil-sheen"]')).not.toBeNull();
      expect(chunk.querySelector('[data-tuna-part="roast-tips"]')).not.toBeNull();
    }
    for (const path of container.querySelectorAll("path")) {
      expect(path.getAttribute("d")).not.toMatch(/NaN|undefined/);
    }
  });

  it.each([
    [0, "raw", false],
    [0.45, "warming", true],
    [1.0, "roasted", true],
    [1.6, "charred", true],
  ] as const)("maps bakeHeat %s to %s state (roast tips visible=%s)", (heat, expectedState, hasRoastTips) => {
    expect(tunaBakeState(heat)).toBe(expectedState);
    const { container } = render(<TunaFlakes bakeHeat={heat} />);
    expect(container.querySelector("svg")).toHaveAttribute("data-tuna-bake-state", expectedState);
    expect(container.querySelectorAll('[data-tuna-part="roast-tips"]').length > 0).toBe(hasRoastTips);
  });

  it("deepens colour, tightens slightly, and increases oil sheen when baked while maintaining separation from tomato sauce (#c73b2e) and mozzarella (#fdf6e3)", () => {
    expect(TUNA_PALETTE.roasted.heatShrink).toBeLessThan(TUNA_PALETTE.raw.heatShrink);
    expect(TUNA_PALETTE.roasted.oilSheenOpacity).toBeGreaterThan(TUNA_PALETTE.raw.oilSheenOpacity);
    expect(relativeLuminance(TUNA_PALETTE.roasted.body.front)).toBeLessThan(
      relativeLuminance(TUNA_PALETTE.raw.body.front),
    );
    // Warm rosy-tan flesh stands out cleanly on red tomato sauce; outline + grooves separate cleanly on mozzarella.
    expect(contrastRatio(TUNA_PALETTE.raw.body.front, "#c73b2e")).toBeGreaterThan(2.2);
    expect(contrastRatio(TUNA_PALETTE.raw.outline.front, "#fdf6e3")).toBeGreaterThan(3.5);
    expect(contrastRatio(TUNA_PALETTE.roasted.outline.front, "#fdf6e3")).toBeGreaterThan(5.0);
  });

  it("keeps all chunk centers comfortably inside the 64x64 viewBox and within real proportion ratio", () => {
    for (const chunk of TUNA_CHUNKS) {
      expect(chunk.cx).toBeGreaterThanOrEqual(16);
      expect(chunk.cx).toBeLessThanOrEqual(48);
      expect(chunk.cy).toBeGreaterThanOrEqual(16);
      expect(chunk.cy).toBeLessThanOrEqual(48);
    }
    expect(TUNA_GLYPH_DIAMETER_RATIO).toBeGreaterThanOrEqual(0.24);
    expect(TUNA_GLYPH_DIAMETER_RATIO).toBeLessThanOrEqual(0.32);
    expect(TUNA_ROTATION_RANGE_DEGREES).toBeGreaterThanOrEqual(45);
  });
});
