import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { GorgonzolaChunks } from "./GorgonzolaChunks";
import {
  GORGONZOLA_BAKE_PALETTE,
  GORGONZOLA_GLYPH_DIAMETER_RATIO,
  GORGONZOLA_RAW_CHUNKS,
  GORGONZOLA_ROTATION_RANGE_DEGREES,
  gorgonzolaBakeState,
  gorgonzolaPlacementRotation,
} from "./gorgonzolaChunksData";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 23 quattro-formaggi): pins the structural, 4-stage bake melt,
 * rotation dispersion, and blue-green vein contrast contract of placed gorgonzola chunks/melts.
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

function angularDeltaDeg(a: number, b: number): number {
  return Math.abs((((a - b) % 360) + 540) % 360 - 180);
}

describe("GorgonzolaChunks (placed-only drawing)", () => {
  it("is a self-contained 64x64, 1em, aria-hidden svg with rotation hook and no ids, defs, or gradients", () => {
    const { container } = render(<GorgonzolaChunks />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("data-ingredient-visual", "gorgonzola-chunks");
    expect(svg).toHaveAttribute("data-gorgonzola-bake-state", "raw");
    expect(svg).toHaveAttribute("viewBox", "0 0 64 64");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveAttribute("focusable", "false");
    expect(svg).toHaveAttribute("width", "1em");
    expect(svg).toHaveAttribute("height", "1em");
    expect(svg?.style.transform).toContain("var(--gorgonzola-rotation");
    expect(container.innerHTML).not.toMatch(/\sid=|url\(#|<defs|Gradient/);
    expect(container.innerHTML).not.toContain("\u{1F9C0}");
  });

  it("renders three irregular hand-crumbled blue-veined chunks in raw state", () => {
    const { container } = render(<GorgonzolaChunks bakeHeat={0} />);
    const chunks = container.querySelectorAll("g[data-gorgonzola-chunk]");
    expect(chunks).toHaveLength(GORGONZOLA_RAW_CHUNKS.length);
    expect(chunks).toHaveLength(3);
    for (const chunk of chunks) {
      expect(chunk.querySelector('[data-gorgonzola-part="contact-shadow"]')).not.toBeNull();
      expect(chunk.querySelector('[data-gorgonzola-part="chunk-body"]')).not.toBeNull();
      expect(chunk.querySelector('[data-gorgonzola-part="veins"]')).not.toBeNull();
      expect(chunk.querySelector('[data-gorgonzola-part="vein-pockets"]')).not.toBeNull();
    }
    expect(container.querySelector('[data-gorgonzola-pool]')).toBeNull();
    for (const path of container.querySelectorAll("path")) {
      expect(path.getAttribute("d")).not.toMatch(/NaN|undefined/);
    }
  });

  it.each([
    [0, "raw", false, false],
    [0.5, "warming", false, false],
    [1.0, "melted", true, true],
    [1.65, "charred", true, true],
  ] as const)(
    "maps bakeHeat %s to %s state (fusedPool=%s, blisters=%s)",
    (heat, expectedState, hasPool, hasBlisters) => {
      expect(gorgonzolaBakeState(heat)).toBe(expectedState);
      const { container } = render(<GorgonzolaChunks bakeHeat={heat} />);
      expect(container.querySelector("svg")).toHaveAttribute("data-gorgonzola-bake-state", expectedState);
      expect(Boolean(container.querySelector("[data-gorgonzola-pool]"))).toBe(hasPool);
      expect(Boolean(container.querySelector('[data-gorgonzola-part="toast-blisters"]'))).toBe(hasBlisters);
    },
  );

  it("preserves recognizable cool blue-green Penicillium vein tones across raw and melted states", () => {
    for (const state of ["raw", "warming", "melted"] as const) {
      const [r, g, b] = rgb(GORGONZOLA_BAKE_PALETTE[state].veinDeep);
      // Cool slate-teal blue cheese veins: blue/green channels clearly dominate red.
      expect(b).toBeGreaterThan(r + 30);
      expect(g).toBeGreaterThan(r + 20);
      expect(relativeLuminance(GORGONZOLA_BAKE_PALETTE[state].paste.front)).toBeGreaterThan(
        relativeLuminance(GORGONZOLA_BAKE_PALETTE[state].veinDeep) * 4,
      );
    }
    expect(relativeLuminance(GORGONZOLA_BAKE_PALETTE.charred.meltBody)).toBeLessThan(
      relativeLuminance(GORGONZOLA_BAKE_PALETTE.melted.meltBody),
    );
  });

  it("keeps realistic m-class proportion and disperses Quattro Formaggi (33, 47) / (67, 53) placements", () => {
    expect(GORGONZOLA_GLYPH_DIAMETER_RATIO).toBeGreaterThanOrEqual(0.2);
    expect(GORGONZOLA_GLYPH_DIAMETER_RATIO).toBeLessThanOrEqual(0.26);
    expect(GORGONZOLA_ROTATION_RANGE_DEGREES).toBe(180);

    const a = gorgonzolaPlacementRotation(33, 47);
    const b = gorgonzolaPlacementRotation(67, 53);
    expect(a).toBe(gorgonzolaPlacementRotation(33, 47));
    expect(a).toBeGreaterThanOrEqual(-180);
    expect(a).toBeLessThanOrEqual(180);
    expect(b).toBeGreaterThanOrEqual(-180);
    expect(b).toBeLessThanOrEqual(180);
    expect(angularDeltaDeg(a, b)).toBeGreaterThan(45);
  });
});
