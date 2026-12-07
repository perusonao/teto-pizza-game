import "@testing-library/jest-dom/vitest";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SausagePlaced } from "./SausagePlaced";
import {
  SAUSAGE_BAKE_PALETTE,
  SAUSAGE_FAT_CHUNKS,
  SAUSAGE_GLYPH_DIAMETER_RATIO,
  SAUSAGE_ROTATION_RANGE_DEGREES,
  SAUSAGE_SLICE_LOCAL_RADIUS,
  SAUSAGE_SLICES,
  SAUSAGE_SPICE_SPECKS,
  sausageBakeState,
} from "./sausagePlacedData";
import { PEPPERONI_PALETTE } from "./pepperoniSlicesData";

afterEach(cleanup);

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  return [
    Number.parseInt(clean.slice(0, 2), 16),
    Number.parseInt(clean.slice(2, 4), 16),
    Number.parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbDistance(a: string, b: string): number {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  return Math.hypot(ar - br, ag - bg, ab - bb);
}

function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

describe("SausagePlaced — Style Lock V2 placed sausage drawing (#824 Cycle 20)", () => {
  it("renders a self-contained 64x64 aria-hidden SVG without defs, ids, gradients, or detached icon floor shadow", () => {
    const { container } = render(<SausagePlaced />);
    const svg = container.querySelector('svg[data-ingredient-visual="sausage-slices"]');
    expect(svg).not.toBeNull();
    expect(svg).toHaveAttribute("viewBox", "0 0 64 64");
    expect(svg).toHaveAttribute("width", "1em");
    expect(svg).toHaveAttribute("height", "1em");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveAttribute("focusable", "false");
    expect(svg).toHaveAttribute("data-sausage-bake-state", "raw");
    expect(svg?.querySelector("defs, linearGradient, radialGradient, filter, [id]")).toBeNull();
    // No detached tray-icon shelf floor-shadow ellipse at y=57.
    expect(svg?.querySelector('ellipse[cy="57"]')).toBeNull();
    expect(svg?.querySelectorAll("[data-sausage-slice]")).toHaveLength(2);
    expect(svg?.querySelectorAll('[data-sausage-part="contact-shadow"]')).toHaveLength(2);
    expect(svg?.querySelectorAll('[data-sausage-part="casing-collar"]')).toHaveLength(2);
    expect(svg?.querySelectorAll('[data-sausage-part="meat-face"]')).toHaveLength(2);
    expect(svg?.querySelectorAll('[data-sausage-part="fat-marbling"] ellipse')).toHaveLength(
      SAUSAGE_FAT_CHUNKS.length * 2,
    );
    expect(svg?.querySelectorAll('[data-sausage-part="spice-specks"] circle')).toHaveLength(
      SAUSAGE_SPICE_SPECKS.length * 2,
    );
  });

  it("keeps both diagonal-cut medallions strictly inside the 64x64 viewBox bounds", () => {
    for (const slice of SAUSAGE_SLICES) {
      const reach = SAUSAGE_SLICE_LOCAL_RADIUS * slice.scale;
      expect(slice.cx - reach).toBeGreaterThanOrEqual(2);
      expect(slice.cx + reach).toBeLessThanOrEqual(62);
      expect(slice.cy - reach).toBeGreaterThanOrEqual(2);
      expect(slice.cy + reach).toBeLessThanOrEqual(62);
    }
    expect(SAUSAGE_GLYPH_DIAMETER_RATIO).toBe(0.27);
    expect(SAUSAGE_ROTATION_RANGE_DEGREES).toBe(180);
  });

  it("transitions cleanly across raw -> warming -> roasted -> charred bake states", () => {
    expect(sausageBakeState(0)).toBe("raw");
    expect(sausageBakeState(0.55)).toBe("warming");
    expect(sausageBakeState(1.0)).toBe("roasted");
    expect(sausageBakeState(1.65)).toBe("charred");

    const { container, rerender } = render(<SausagePlaced bakeHeat={0} />);
    const svg = () => container.querySelector('svg[data-ingredient-visual="sausage-slices"]')!;
    expect(svg()).toHaveAttribute("data-sausage-bake-state", "raw");
    expect(svg().querySelectorAll('[data-sausage-part="roast-edge"]')).toHaveLength(0);

    rerender(<SausagePlaced bakeHeat={0.55} />);
    expect(svg()).toHaveAttribute("data-sausage-bake-state", "warming");
    expect(svg().querySelectorAll('[data-sausage-part="roast-edge"]')).toHaveLength(2);

    rerender(<SausagePlaced bakeHeat={1.0} />);
    expect(svg()).toHaveAttribute("data-sausage-bake-state", "roasted");
    expect(svg().querySelectorAll('[data-sausage-part="roast-edge"]')).toHaveLength(2);
    expect(svg().querySelectorAll('[data-sausage-part="rendered-gloss"]')).toHaveLength(2);

    rerender(<SausagePlaced bakeHeat={1.65} />);
    expect(svg()).toHaveAttribute("data-sausage-bake-state", "charred");

    // Meat and casing progressively darken with oven heat while shrinking slightly.
    expect(luminance(SAUSAGE_BAKE_PALETTE.raw.meat.front)).toBeGreaterThan(
      luminance(SAUSAGE_BAKE_PALETTE.roasted.meat.front),
    );
    expect(luminance(SAUSAGE_BAKE_PALETTE.roasted.meat.front)).toBeGreaterThan(
      luminance(SAUSAGE_BAKE_PALETTE.charred.meat.front),
    );
    expect(SAUSAGE_BAKE_PALETTE.raw.heatShrink).toBeGreaterThan(SAUSAGE_BAKE_PALETTE.roasted.heatShrink);
  });

  it("maintains clear visual separation from bright tomato sauce and paprika-red pepperoni", () => {
    const tomatoSauce = "#c73b2e";
    expect(rgbDistance(SAUSAGE_BAKE_PALETTE.raw.meat.front, tomatoSauce)).toBeGreaterThan(40);
    expect(rgbDistance(SAUSAGE_BAKE_PALETTE.roasted.meat.front, tomatoSauce)).toBeGreaterThan(40);
    expect(rgbDistance(SAUSAGE_BAKE_PALETTE.raw.casingWall.front, tomatoSauce)).toBeGreaterThan(75);
    expect(rgbDistance(SAUSAGE_BAKE_PALETTE.raw.meat.front, PEPPERONI_PALETTE.raw.meat.front)).toBeGreaterThan(45);
    expect(rgbDistance(SAUSAGE_BAKE_PALETTE.roasted.meat.front, PEPPERONI_PALETTE.cupped.meat.front)).toBeGreaterThan(
      35,
    );
  });

  it("keeps exactly two paths per slice (casing=1, meat=2 with #b95e47) plus raw fat/spice groups for CSS recolouring", () => {
    const { container } = render(<SausagePlaced bakeHeat={0} />);
    const svg = container.querySelector('svg[data-ingredient-visual="sausage-slices"]')!;
    const slices = Array.from(svg.querySelectorAll("[data-sausage-slice]"));
    expect(slices).toHaveLength(2);
    for (const slice of slices) {
      const paths = Array.from(slice.querySelectorAll("path"));
      expect(paths).toHaveLength(2);
      expect(paths[0]).toHaveAttribute("data-sausage-part", "casing-collar");
      expect(paths[1]).toHaveAttribute("data-sausage-part", "meat-face");
    }
    expect(svg.querySelector("path:nth-of-type(2)")).toHaveAttribute("fill", "#b95e47");
    expect(svg.querySelectorAll('g[fill="#f5dcc6"]')).toHaveLength(2);
    expect(svg.querySelectorAll('g[fill="#6e2a1e"]')).toHaveLength(2);
  });
});
