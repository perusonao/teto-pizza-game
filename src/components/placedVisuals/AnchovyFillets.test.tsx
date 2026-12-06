import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { AnchovyFillets } from "./AnchovyFillets";
import {
  ANCHOVY_FILLETS,
  ANCHOVY_GLYPH_DIAMETER_RATIO,
  ANCHOVY_PALETTE,
  ANCHOVY_ROTATION_RANGE_DEGREES,
  anchovyBakeState,
} from "./anchovyFilletsData";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 13 napoletana): pins the structural, bake-state, and
 * colour contract of the placed anchovy fillets -- two slender, gently curved oil-cured fillets
 * with reddish-umber flesh, metallic silvery-slate skin strip, chevron striations, and heightened
 * oil glaze + tightening when baked, replacing the whole blue fish emoji (🐟).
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

describe("AnchovyFillets (placed-only drawing)", () => {
  it("is a self-contained 64x64, 1em, aria-hidden svg with no ids, defs, or gradients", () => {
    const { container } = render(<AnchovyFillets />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("data-ingredient-visual", "anchovy-fillets");
    expect(svg).toHaveAttribute("data-anchovy-bake-state", "raw");
    expect(svg).toHaveAttribute("viewBox", "0 0 64 64");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveAttribute("focusable", "false");
    expect(svg).toHaveAttribute("width", "1em");
    expect(svg).toHaveAttribute("height", "1em");
    expect(container.innerHTML).not.toMatch(/\sid=|url\(#|<defs|Gradient/);
    expect(container.innerHTML).not.toContain("\u{1F41F}");
  });

  it("draws two distinct cured fillets with oil halo, shadow, flesh, silver skin, sheen, spine, striations, oil glaze, and roast edges", () => {
    const { container } = render(<AnchovyFillets bakeHeat={1} />);
    const fillets = container.querySelectorAll("g[data-anchovy-fillet]");
    expect(fillets).toHaveLength(ANCHOVY_FILLETS.length);
    expect(fillets).toHaveLength(2);
    expect(new Set(ANCHOVY_FILLETS.map((f) => f.variant)).size).toBe(2);

    for (const fillet of fillets) {
      expect(fillet.querySelector('[data-anchovy-part="oil-halo"]')).not.toBeNull();
      expect(fillet.querySelector('[data-anchovy-part="contact-shadow"]')).not.toBeNull();
      expect(fillet.querySelector('[data-anchovy-part="flesh"]')).not.toBeNull();
      expect(fillet.querySelector('[data-anchovy-part="skin-band"]')).not.toBeNull();
      expect(fillet.querySelector('[data-anchovy-part="silver-sheen"]')).not.toBeNull();
      expect(fillet.querySelector('[data-anchovy-part="spine-line"]')).not.toBeNull();
      expect(fillet.querySelector('[data-anchovy-part="striations"]')).not.toBeNull();
      expect(fillet.querySelector('[data-anchovy-part="oil-glaze"]')).not.toBeNull();
      expect(fillet.querySelector('[data-anchovy-part="roast-edge"]')).not.toBeNull();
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
  ] as const)("maps bakeHeat %s to %s state (roast edge visible=%s)", (heat, expectedState, hasRoastEdge) => {
    expect(anchovyBakeState(heat)).toBe(expectedState);
    const { container } = render(<AnchovyFillets bakeHeat={heat} />);
    expect(container.querySelector("svg")).toHaveAttribute("data-anchovy-bake-state", expectedState);
    expect(container.querySelectorAll('[data-anchovy-part="roast-edge"]').length > 0).toBe(hasRoastEdge);
  });

  it("tightens and increases oil glaze when baked while maintaining separation from tomato sauce (#c73b2e) and mozzarella (#fdf6e3)", () => {
    expect(ANCHOVY_PALETTE.roasted.heatShrink).toBeLessThan(ANCHOVY_PALETTE.raw.heatShrink);
    expect(ANCHOVY_PALETTE.roasted.oilGlazeOpacity).toBeGreaterThan(ANCHOVY_PALETTE.raw.oilGlazeOpacity);
    expect(relativeLuminance(ANCHOVY_PALETTE.roasted.flesh.front)).toBeLessThan(
      relativeLuminance(ANCHOVY_PALETTE.raw.flesh.front),
    );
    // Silver skin stands out cleanly on tomato sauce; cured flesh stands out cleanly on mozzarella.
    expect(contrastRatio(ANCHOVY_PALETTE.raw.skin.front, "#c73b2e")).toBeGreaterThan(2.0);
    expect(contrastRatio(ANCHOVY_PALETTE.raw.flesh.front, "#fdf6e3")).toBeGreaterThan(3.5);
  });

  it("keeps both fillet centers comfortably inside the 64x64 viewBox and within real proportion ratio", () => {
    for (const fillet of ANCHOVY_FILLETS) {
      expect(fillet.cx).toBeGreaterThanOrEqual(20);
      expect(fillet.cx).toBeLessThanOrEqual(44);
      expect(fillet.cy).toBeGreaterThanOrEqual(16);
      expect(fillet.cy).toBeLessThanOrEqual(48);
    }
    expect(ANCHOVY_GLYPH_DIAMETER_RATIO).toBeGreaterThanOrEqual(0.24);
    expect(ANCHOVY_GLYPH_DIAMETER_RATIO).toBeLessThanOrEqual(0.32);
    expect(ANCHOVY_ROTATION_RANGE_DEGREES).toBeGreaterThanOrEqual(45);
  });
});
