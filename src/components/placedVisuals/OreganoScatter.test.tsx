import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { OreganoScatter } from "./OreganoScatter";
import {
  OREGANO_COLORS,
  OREGANO_FLAKES,
  OREGANO_GLYPH_DIAMETER_RATIO,
} from "./oreganoScatterData";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 8 marinara): pins the structural and scatter contract of the
 * placed oregano flakes -- an airy spread of fine crushed Mediterranean dried herb shreds and flecks
 * inside a 64x64 viewBox, replacing the compact triangular OreganoPile mound on the pizza surface.
 */
afterEach(() => {
  cleanup();
});

describe("OreganoScatter (placed-only drawing)", () => {
  it("is a self-contained 64x64, 1em, aria-hidden svg with no ids, defs, or gradients", () => {
    const { container } = render(<OreganoScatter />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("data-ingredient-visual", "oregano-scatter");
    expect(svg).toHaveAttribute("viewBox", "0 0 64 64");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveAttribute("focusable", "false");
    expect(svg).toHaveAttribute("width", "1em");
    expect(svg).toHaveAttribute("height", "1em");
    expect(container.innerHTML).not.toMatch(/\sid=|url\(#|<defs|Gradient/);
    // No ground shadow ellipse (unlike the selection mound OreganoPile).
    expect(container.querySelector("ellipse")).toBeNull();
  });

  it("renders a varied organic sprinkle of dried herb flakes spread across the 64x64 field", () => {
    const { container } = render(<OreganoScatter />);
    const flakes = container.querySelectorAll("path[data-oregano-flake]");
    expect(flakes).toHaveLength(OREGANO_FLAKES.length);
    expect(flakes.length).toBeGreaterThanOrEqual(20);

    const xs = OREGANO_FLAKES.map((f) => f.cx);
    const ys = OREGANO_FLAKES.map((f) => f.cy);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThanOrEqual(40);
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThanOrEqual(40);
    for (const flake of OREGANO_FLAKES) {
      expect(flake.cx).toBeGreaterThanOrEqual(5);
      expect(flake.cx).toBeLessThanOrEqual(59);
      expect(flake.cy).toBeGreaterThanOrEqual(5);
      expect(flake.cy).toBeLessThanOrEqual(59);
      expect(OREGANO_COLORS[flake.tone]).toMatch(/^#[0-9a-f]{6}$/i);
    }
    expect(new Set(OREGANO_FLAKES.map((f) => f.tone)).size).toBeGreaterThanOrEqual(4);
    expect(new Set(OREGANO_FLAKES.map((f) => f.shape)).size).toBeGreaterThanOrEqual(4);
  });

  it("uses a dough-scaled ratio wide enough to feel sprinkled without spilling past the rim", () => {
    expect(OREGANO_GLYPH_DIAMETER_RATIO).toBeGreaterThanOrEqual(0.28);
    expect(OREGANO_GLYPH_DIAMETER_RATIO).toBeLessThanOrEqual(0.38);
  });
});
