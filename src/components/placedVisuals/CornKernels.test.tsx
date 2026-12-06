import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { CornKernels } from "./CornKernels";
import {
  CORN_GLYPH_DIAMETER_RATIO,
  CORN_KERNELS,
  CORN_PALETTE,
  cornBakeState,
} from "./cornKernelsData";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 11 bambino): pins the structural, bake-state, and colour
 * contract of the placed sweetcorn kernel cluster -- nine plump golden-yellow rounded-wedge kernels
 * with pale cob-end base tips, glossy crown highlights, and roasted tip spots during BAKE -> RESULT
 * inside a 64x64 viewBox, replacing the whole husk-on 🌽 cob emoji.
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

describe("CornKernels (placed-only drawing)", () => {
  it("is a self-contained 64x64, 1em, aria-hidden svg with no ids, defs, or gradients", () => {
    const { container } = render(<CornKernels />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("data-ingredient-visual", "corn-kernels");
    expect(svg).toHaveAttribute("data-corn-bake-state", "raw");
    expect(svg).toHaveAttribute("viewBox", "0 0 64 64");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveAttribute("focusable", "false");
    expect(svg).toHaveAttribute("width", "1em");
    expect(svg).toHaveAttribute("height", "1em");
    expect(container.innerHTML).not.toMatch(/\sid=|url\(#|<defs|Gradient/);
    expect(container.innerHTML).not.toContain("\u{1F33D}");
  });

  it("draws nine scattered plump kernels with body, pale base tip, highlight, and roasted tip spots on exposed kernels", () => {
    const { container } = render(<CornKernels bakeHeat={1} />);
    const kernels = container.querySelectorAll("g[data-corn-kernel]");
    expect(kernels).toHaveLength(CORN_KERNELS.length);
    expect(kernels).toHaveLength(9);

    for (const kernel of kernels) {
      expect(kernel.querySelector('[data-corn-part="shadow"]')).not.toBeNull();
      expect(kernel.querySelector('[data-corn-part="body"]')).not.toBeNull();
      expect(kernel.querySelector('[data-corn-part="base-tip"]')).not.toBeNull();
      expect(kernel.querySelector('[data-corn-part="highlight"]')).not.toBeNull();
    }
    const roastableCount = CORN_KERNELS.filter((k) => k.roastable).length;
    expect(container.querySelectorAll('[data-corn-part="roast-spot"]')).toHaveLength(roastableCount);
    expect(roastableCount).toBeGreaterThanOrEqual(4);

    for (const path of container.querySelectorAll("path")) {
      expect(path.getAttribute("d")).not.toMatch(/NaN|undefined/);
    }
  });

  it.each([
    [0, "raw", false],
    [0.45, "warmed", true],
    [1.0, "roasted", true],
    [1.6, "charred", true],
  ] as const)("maps bakeHeat %s to %s state (roast spots visible=%s)", (heat, expectedState, hasRoast) => {
    expect(cornBakeState(heat)).toBe(expectedState);
    const { container } = render(<CornKernels bakeHeat={heat} />);
    expect(container.querySelector("svg")).toHaveAttribute("data-corn-bake-state", expectedState);
    expect(container.querySelectorAll('[data-corn-part="roast-spot"]').length > 0).toBe(hasRoast);
  });

  it("keeps bright golden contrast against tomato sauce (#c73b2e) and deepens honey-gold roast when baked", () => {
    expect(relativeLuminance(CORN_PALETTE.roasted.body.golden)).toBeLessThan(
      relativeLuminance(CORN_PALETTE.raw.body.golden),
    );
    expect(CORN_PALETTE.roasted.roastSpotOpacity).toBeGreaterThan(CORN_PALETTE.warmed.roastSpotOpacity);
    expect(contrastRatio(CORN_PALETTE.raw.body.bright, "#c73b2e")).toBeGreaterThan(3.5);
    expect(contrastRatio(CORN_PALETTE.roasted.body.bright, "#c73b2e")).toBeGreaterThan(2.8);
  });

  it("keeps all nine kernel centers comfortably inside the 64x64 viewBox and within real proportion ratio", () => {
    for (const kernel of CORN_KERNELS) {
      expect(kernel.cx).toBeGreaterThanOrEqual(10);
      expect(kernel.cx).toBeLessThanOrEqual(54);
      expect(kernel.cy).toBeGreaterThanOrEqual(10);
      expect(kernel.cy).toBeLessThanOrEqual(54);
    }
    expect(CORN_GLYPH_DIAMETER_RATIO).toBeGreaterThanOrEqual(0.22);
    expect(CORN_GLYPH_DIAMETER_RATIO).toBeLessThanOrEqual(0.32);
  });
});
