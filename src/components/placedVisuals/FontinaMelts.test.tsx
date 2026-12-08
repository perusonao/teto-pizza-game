import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { FontinaMelts } from "./FontinaMelts";
import {
  FONTINA_BAKE_PALETTE,
  FONTINA_GLYPH_DIAMETER_RATIO,
  FONTINA_RAW_SLICES,
  FONTINA_ROTATION_RANGE_DEGREES,
  fontinaBakeState,
  fontinaPlacementRotation,
} from "./fontinaMeltsData";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 23 quattro-formaggi): pins the structural, 4-stage bake melt,
 * rotation dispersion, and warm butter-gold palette contract of placed fontina slices/melts.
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

describe("FontinaMelts (placed-only drawing)", () => {
  it("is a self-contained 64x64, 1em, aria-hidden svg with rotation hook and no ids, defs, or gradients", () => {
    const { container } = render(<FontinaMelts />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("data-ingredient-visual", "fontina-melts");
    expect(svg).toHaveAttribute("data-fontina-bake-state", "raw");
    expect(svg).toHaveAttribute("viewBox", "0 0 64 64");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveAttribute("focusable", "false");
    expect(svg).toHaveAttribute("width", "1em");
    expect(svg).toHaveAttribute("height", "1em");
    expect(svg?.style.transform).toContain("var(--fontina-rotation");
    expect(container.innerHTML).not.toMatch(/\sid=|url\(#|<defs|Gradient/);
    expect(container.innerHTML).not.toContain("\u{1F9C0}");
  });

  it("renders two overlapping irregular hand-cut Fontina slices with pin-eyes in raw state", () => {
    const { container } = render(<FontinaMelts bakeHeat={0} />);
    const slices = container.querySelectorAll("g[data-fontina-slice]");
    expect(slices).toHaveLength(FONTINA_RAW_SLICES.length);
    expect(slices).toHaveLength(2);
    for (const slice of slices) {
      expect(slice.querySelector('[data-fontina-part="contact-shadow"]')).not.toBeNull();
      expect(slice.querySelector('[data-fontina-part="slice-body"]')).not.toBeNull();
      expect(slice.querySelector('[data-fontina-part="pin-eyes"]')).not.toBeNull();
      expect(slice.querySelector('[data-fontina-part="highlight"]')).not.toBeNull();
    }
    expect(container.querySelector("[data-fontina-pool]")).toBeNull();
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
      expect(fontinaBakeState(heat)).toBe(expectedState);
      const { container } = render(<FontinaMelts bakeHeat={heat} />);
      expect(container.querySelector("svg")).toHaveAttribute("data-fontina-bake-state", expectedState);
      expect(Boolean(container.querySelector("[data-fontina-pool]"))).toBe(hasPool);
      expect(Boolean(container.querySelector('[data-fontina-part="toast-blisters"]'))).toBe(hasBlisters);
    },
  );

  it("uses warm butter-gold cheese tones (not dark orange yolk) and caramelizes clearly when melted/charred", () => {
    const [r, g, b] = rgb(FONTINA_BAKE_PALETTE.raw.paste.front);
    // Butter-gold cheese: high red and high green (bright yellow-gold), much lower blue.
    expect(r).toBeGreaterThan(230);
    expect(g).toBeGreaterThan(190);
    expect(g - b).toBeGreaterThan(95);
    expect(relativeLuminance(FONTINA_BAKE_PALETTE.melted.blisterFill)).toBeLessThan(
      relativeLuminance(FONTINA_BAKE_PALETTE.melted.meltBody),
    );
    expect(relativeLuminance(FONTINA_BAKE_PALETTE.charred.meltBody)).toBeLessThan(
      relativeLuminance(FONTINA_BAKE_PALETTE.melted.meltBody),
    );
  });

  it("keeps realistic l-class proportion and disperses Quattro Formaggi (35, 28) / (65, 72) placements", () => {
    expect(FONTINA_GLYPH_DIAMETER_RATIO).toBeGreaterThanOrEqual(0.22);
    expect(FONTINA_GLYPH_DIAMETER_RATIO).toBeLessThanOrEqual(0.28);
    expect(FONTINA_ROTATION_RANGE_DEGREES).toBe(180);

    const a = fontinaPlacementRotation(35, 28);
    const b = fontinaPlacementRotation(65, 72);
    expect(a).toBe(fontinaPlacementRotation(35, 28));
    expect(a).toBeGreaterThanOrEqual(-180);
    expect(a).toBeLessThanOrEqual(180);
    expect(b).toBeGreaterThanOrEqual(-180);
    expect(b).toBeLessThanOrEqual(180);
    expect(angularDeltaDeg(a, b)).toBeGreaterThan(45);
  });
});
