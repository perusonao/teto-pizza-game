import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { MushroomSlices } from "./MushroomSlices";
import { MUSHROOM_PALETTE, MUSHROOM_SLICES, SLICE_LOCAL_RADIUS } from "./mushroomSlicesData";

/**
 * Topping Visuals 2.0 (Issue #824, funghi / mushroom): pins the structural and colour contract of the placed
 * champignon slices -- two distinct angled slices, each with tan flesh, tan cap skin, and clearly darker
 * paired gill pockets inside a 64x64 viewBox, harmonized with `button-mushrooms` and never red toadstool.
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

describe("MushroomSlices (placed-only drawing)", () => {
  it("is a self-contained 64x64, 1em, aria-hidden svg with no ids, defs, or gradients", () => {
    const { container } = render(<MushroomSlices />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("data-ingredient-visual", "mushroom-slices");
    expect(svg).toHaveAttribute("viewBox", "0 0 64 64");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveAttribute("width", "1em");
    expect(svg).toHaveAttribute("height", "1em");
    expect(container.innerHTML).not.toMatch(/\sid=|url\(#|<defs|Gradient/);
  });

  it("draws two angled slices, each with tan flesh, cap skin rim, paired gills, and contour outline", () => {
    const { container } = render(<MushroomSlices />);
    const slices = container.querySelectorAll("g[data-mushroom-slice]");
    expect(slices).toHaveLength(MUSHROOM_SLICES.length);
    expect(slices).toHaveLength(2);
    for (const slice of slices) {
      expect(slice.querySelector('[data-mushroom-part="flesh"]')).not.toBeNull();
      expect(slice.querySelector('[data-mushroom-part="cut-edge"]')).not.toBeNull();
      expect(slice.querySelector('[data-mushroom-part="cap-skin"]')).not.toBeNull();
      expect(slice.querySelector('[data-mushroom-part="gill-left"]')).not.toBeNull();
      expect(slice.querySelector('[data-mushroom-part="gill-right"]')).not.toBeNull();
      expect(slice.querySelector('[data-mushroom-part="outline"]')).not.toBeNull();
    }
    for (const path of container.querySelectorAll("path")) {
      expect(path.getAttribute("d")).not.toMatch(/NaN|undefined/);
    }
  });

  it("slices sit at distinct positions and opposing angles inside the 64x64 viewBox", () => {
    const [back, front] = MUSHROOM_SLICES;
    expect(Math.hypot(back.cx - front.cx, back.cy - front.cy)).toBeGreaterThanOrEqual(18);
    expect(Math.abs(back.angle - front.angle)).toBeGreaterThanOrEqual(30);
    for (const s of MUSHROOM_SLICES) {
      const reach = SLICE_LOCAL_RADIUS * s.scale;
      expect(s.cx - reach).toBeGreaterThanOrEqual(2);
      expect(s.cx + reach).toBeLessThanOrEqual(62);
      expect(s.cy - reach).toBeGreaterThanOrEqual(2);
      expect(s.cy + reach).toBeLessThanOrEqual(62);
    }
  });

  it("keeps clear visual separation between tan flesh, tan cap skin, and darker beige-brown gills (and uses no toadstool red)", () => {
    expect(contrastRatio(MUSHROOM_PALETTE.flesh.front, MUSHROOM_PALETTE.gill.front)).toBeGreaterThanOrEqual(3.5);
    expect(contrastRatio(MUSHROOM_PALETTE.flesh.back, MUSHROOM_PALETTE.gill.back)).toBeGreaterThanOrEqual(3.5);
    expect(relativeLuminance(MUSHROOM_PALETTE.flesh.front)).toBeGreaterThan(relativeLuminance(MUSHROOM_PALETTE.capSkin.front));
    expect(relativeLuminance(MUSHROOM_PALETTE.capSkin.front)).toBeGreaterThan(relativeLuminance(MUSHROOM_PALETTE.gill.front));

    expect(relativeLuminance(MUSHROOM_PALETTE.flesh.front)).toBeGreaterThan(relativeLuminance(MUSHROOM_PALETTE.cutEdge.front));

    // Harmonized with button-mushrooms contour (#513a29) and never red toadstool.
    expect(MUSHROOM_PALETTE.outline.front).toBe("#513a29");
    const { container } = render(<MushroomSlices />);
    expect(container.innerHTML.toLowerCase()).not.toContain("#d8261b");
    expect(container.innerHTML).not.toContain("\u{1F344}");
  });
});
