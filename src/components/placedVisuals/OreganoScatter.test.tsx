import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { OreganoScatter } from "./OreganoScatter";
import {
  OREGANO_FLAKES,
  OREGANO_GLYPH_DIAMETER_RATIO,
  OREGANO_PALETTE,
  OREGANO_ROTATION_RANGE_DEGREES,
  OREGANO_SHAPE_REACH,
  oreganoBakeState,
} from "./oreganoScatterData";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 8 marinara; refreshed in Cycle 31 chilean-napolitana): pins the placed
 * oregano -- a pinch of crumbled dried oregano at near-real flake size inside a 64x64 viewBox, turning per placement
 * and following the bake, instead of the compact triangular OreganoPile mound on the pizza surface.
 */
afterEach(() => {
  cleanup();
});

const UNIT_MM = (OREGANO_GLYPH_DIAMETER_RATIO / 64) * 300; // one viewBox unit on a 30 cm pizza

describe("OreganoScatter (placed-only drawing)", () => {
  it("is a self-contained 64x64, 1em, aria-hidden svg with no ids, defs, or gradients", () => {
    const { container } = render(<OreganoScatter />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("data-ingredient-visual", "oregano-scatter");
    expect(svg).toHaveAttribute("data-oregano-placed", "true");
    expect(svg).toHaveAttribute("viewBox", "0 0 64 64");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveAttribute("focusable", "false");
    expect(svg).toHaveAttribute("width", "1em");
    expect(svg).toHaveAttribute("height", "1em");
    expect(container.innerHTML).not.toMatch(/\sid=|url\(#|<defs|Gradient/);
    // No ground shadow ellipse (unlike the selection mound OreganoPile).
    expect(container.querySelector("ellipse")).toBeNull();
  });

  it("turns by the per-placement --oregano-rotation and keeps the dough-scaled width variable", () => {
    const { container } = render(<OreganoScatter />);
    const style = container.querySelector("svg")!.getAttribute("style") ?? "";
    expect(style).toContain("var(--oregano-rotation, 0deg)");
    expect(style).toContain("var(--oregano-glyph-width, 1em)");
    expect(OREGANO_ROTATION_RANGE_DEGREES).toBe(180);
  });

  it("is a varied pinch of crumbs, curls, flecks, stalks and specks, denser in the middle and clear of the box edge", () => {
    const { container } = render(<OreganoScatter />);
    expect(container.querySelectorAll("g[data-oregano-flake]")).toHaveLength(OREGANO_FLAKES.length);
    expect(OREGANO_FLAKES.length).toBeGreaterThanOrEqual(40);
    expect(new Set(OREGANO_FLAKES.map((f) => f.shape))).toEqual(new Set(["crumb", "curl", "fleck", "stalk", "speck"]));
    expect(new Set(OREGANO_FLAKES.map((f) => f.tone)).size).toBeGreaterThanOrEqual(4);
    for (const flake of OREGANO_FLAKES) {
      const reach = OREGANO_SHAPE_REACH * flake.scale;
      expect(flake.cx - reach).toBeGreaterThanOrEqual(2);
      expect(flake.cx + reach).toBeLessThanOrEqual(62);
      expect(flake.cy - reach).toBeGreaterThanOrEqual(2);
      expect(flake.cy + reach).toBeLessThanOrEqual(62);
    }
    const dist = OREGANO_FLAKES.map((f) => Math.hypot(f.cx - 32, f.cy - 32));
    const inner = dist.filter((d) => d < 13).length; // inner quarter of the pinch area
    const outer = dist.filter((d) => d >= 19.5).length; // outer ring of comparable area
    expect(inner).toBeGreaterThan(outer * 0.7);
    // The spread still reaches across most of the box, so the pinch is not a clump.
    expect(Math.max(...OREGANO_FLAKES.map((f) => f.cx)) - Math.min(...OREGANO_FLAKES.map((f) => f.cx))).toBeGreaterThanOrEqual(40);
    expect(Math.max(...OREGANO_FLAKES.map((f) => f.cy)) - Math.min(...OREGANO_FLAKES.map((f) => f.cy))).toBeGreaterThanOrEqual(40);
  });

  it("keeps the flakes near real crumbled dried oregano size (crumbs at most ~6.5 mm, specks about 2 mm on a 30 cm pizza)", () => {
    const span = (f: (typeof OREGANO_FLAKES)[number]) =>
      ({ crumb: 3.3, curl: 3.4, fleck: 1.8, stalk: 3.25, speck: 1.1 })[f.shape] * f.scale;
    for (const flake of OREGANO_FLAKES) {
      expect(span(flake) * UNIT_MM).toBeLessThanOrEqual(6.5);
    }
    const specks = OREGANO_FLAKES.filter((f) => f.shape === "speck");
    for (const s of specks) expect(span(s) * UNIT_MM).toBeLessThanOrEqual(2.2);
  });

  it("uses a dough-scaled ratio wide enough to feel sprinkled without spilling past the rim", () => {
    expect(OREGANO_GLYPH_DIAMETER_RATIO).toBe(0.34);
  });

  it("maps bake heat to raw -> warmed -> toasted -> charred", () => {
    expect(oreganoBakeState(0)).toBe("raw");
    expect(oreganoBakeState(0.4)).toBe("warmed");
    expect(oreganoBakeState(1)).toBe("toasted");
    expect(oreganoBakeState(1.8)).toBe("charred");
    const { container, rerender } = render(<OreganoScatter />);
    expect(container.querySelector("svg")).toHaveAttribute("data-oregano-state", "raw");
    expect(container.querySelector('[data-oregano-part="toast"]')).toBeNull();
    expect(container.querySelector('[data-oregano-part="sheen"]')).toBeNull();
    rerender(<OreganoScatter bakeHeat={0.45} />);
    expect(container.querySelector("svg")).toHaveAttribute("data-oregano-state", "warmed");
    expect(container.querySelector('[data-oregano-part="sheen"]')).not.toBeNull();
    rerender(<OreganoScatter bakeHeat={1} />);
    expect(container.querySelector("svg")).toHaveAttribute("data-oregano-state", "toasted");
    expect(container.querySelectorAll('[data-oregano-part="toast"]').length).toBe(OREGANO_FLAKES.filter((f) => f.toastEdge).length);
    rerender(<OreganoScatter bakeHeat={1.9} />);
    expect(container.querySelector("svg")).toHaveAttribute("data-oregano-state", "charred");
  });

  it("stays green until burnt and darkens step by step", () => {
    const lum = (hex: string) => {
      const n = parseInt(hex.slice(1), 16);
      return 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255);
    };
    const isGreen = (hex: string) => {
      const n = parseInt(hex.slice(1), 16);
      return ((n >> 8) & 255) > ((n >> 16) & 255) && ((n >> 8) & 255) > (n & 255);
    };
    for (const state of ["raw", "warmed", "toasted"] as const) {
      for (const tone of ["deep", "olive", "sage", "dusty"] as const) expect(isGreen(OREGANO_PALETTE[state].tones[tone])).toBe(true);
    }
    const order = ["raw", "warmed", "toasted", "charred"] as const;
    for (let i = 1; i < order.length; i += 1) {
      expect(lum(OREGANO_PALETTE[order[i]].tones.olive)).toBeLessThan(lum(OREGANO_PALETTE[order[i - 1]].tones.olive));
    }
    // Readable on the white mozzarella of a no-sauce pizza (#fdf6e3): the mid tone is far darker than the cheese.
    expect(lum("#fdf6e3") - lum(OREGANO_PALETTE.raw.tones.sage)).toBeGreaterThan(100);
  });
});
