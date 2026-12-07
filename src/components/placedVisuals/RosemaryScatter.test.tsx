import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RosemaryScatter } from "./RosemaryScatter";
import {
  ROSEMARY_GLYPH_DIAMETER_RATIO,
  ROSEMARY_LOOSE_NEEDLES,
  ROSEMARY_PALETTE,
  ROSEMARY_ROTATION_RANGE_DEGREES,
  ROSEMARY_SPRIGS,
  rosemaryBakeState,
  rosemaryPlacementRotation,
  sprigPointAndAngle,
} from "./rosemaryScatterData";

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

describe("RosemaryScatter placed visual (Issue #824 Cycle 22 pizza-bianca)", () => {
  it("renders a Style Lock V2 self-contained SVG with 2 sprigs, 11 loose needles, and zero floating floor-shadow ellipses", () => {
    const { container } = render(<RosemaryScatter />);
    const svg = container.querySelector("svg");
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute("viewBox")).toBe("0 0 64 64");
    expect(svg?.getAttribute("width")).toBe("1em");
    expect(svg?.getAttribute("height")).toBe("1em");
    expect(svg?.getAttribute("aria-hidden")).toBe("true");
    expect(svg?.getAttribute("data-ingredient-visual")).toBe("rosemary-scatter");
    expect(svg?.getAttribute("data-rosemary-bake-state")).toBe("raw");
    expect(svg?.querySelector("defs, linearGradient, radialGradient, ellipse")).toBeNull();
    expect(container.querySelectorAll("g[data-rosemary-sprig]")).toHaveLength(2);
    expect(container.querySelectorAll("g[data-rosemary-needle]")).toHaveLength(11);
    expect(container.querySelectorAll('[data-rosemary-part="toast-tip"]')).toHaveLength(0);
  });

  it("keeps all sprigs and loose needles comfortably inside the 64x64 viewBox without clipping", () => {
    for (const n of ROSEMARY_LOOSE_NEEDLES) {
      const r = n.length / 2 + 1.5;
      expect(n.cx - r).toBeGreaterThanOrEqual(2);
      expect(n.cx + r).toBeLessThanOrEqual(62);
      expect(n.cy - r).toBeGreaterThanOrEqual(2);
      expect(n.cy + r).toBeLessThanOrEqual(62);
    }
    for (const sprig of ROSEMARY_SPRIGS) {
      for (const n of sprig.needles) {
        const anchor = sprigPointAndAngle(sprig, n.t);
        const rad = ((anchor.angleDeg + n.splayDeg) * Math.PI) / 180;
        const tipX = anchor.x + Math.cos(rad) * (n.length + 1);
        const tipY = anchor.y + Math.sin(rad) * (n.length + 1);
        expect(tipX).toBeGreaterThanOrEqual(2);
        expect(tipX).toBeLessThanOrEqual(62);
        expect(tipY).toBeGreaterThanOrEqual(2);
        expect(tipY).toBeLessThanOrEqual(62);
      }
    }
  });

  it("uses herb-scatter dough-diameter proportion matching real rosemary needles (~34% cluster box)", () => {
    expect(ROSEMARY_GLYPH_DIAMETER_RATIO).toBeGreaterThanOrEqual(0.28);
    expect(ROSEMARY_GLYPH_DIAMETER_RATIO).toBeLessThanOrEqual(0.38);
    expect(ROSEMARY_ROTATION_RANGE_DEGREES).toBe(180);
  });

  it("transitions across raw -> warming -> roasted -> charred while retaining green herb identity (bakeRoastResistant)", () => {
    expect(rosemaryBakeState(0)).toBe("raw");
    expect(rosemaryBakeState(0.45)).toBe("warming");
    expect(rosemaryBakeState(1.0)).toBe("roasted");
    expect(rosemaryBakeState(1.6)).toBe("charred");

    // Roasted needles deepen in luminance from raw while strictly keeping green > red and green > blue.
    expect(luminance(ROSEMARY_PALETTE.roasted.needle.mid)).toBeLessThan(luminance(ROSEMARY_PALETTE.raw.needle.mid));
    for (const state of ["raw", "warming", "roasted", "charred"] as const) {
      for (const tone of ["dark", "mid", "light"] as const) {
        const [r, g, b] = hexToRgb(ROSEMARY_PALETTE[state].needle[tone]);
        expect(g, `${state}.${tone} must stay unmistakably green`).toBeGreaterThan(r);
        expect(g, `${state}.${tone} must stay unmistakably green`).toBeGreaterThan(b);
      }
    }

    const { container: roasted } = render(<RosemaryScatter bakeHeat={1.0} />);
    expect(roasted.querySelector("svg")?.getAttribute("data-rosemary-bake-state")).toBe("roasted");
    expect(roasted.querySelectorAll('[data-rosemary-part="toast-tip"]').length).toBeGreaterThanOrEqual(8);

    const { container: charred } = render(<RosemaryScatter bakeHeat={1.6} />);
    expect(charred.querySelector("svg")?.getAttribute("data-rosemary-bake-state")).toBe("charred");
  });

  it("disperses rotation angles widely across Pizza Bianca's symmetric coordinates", () => {
    const top = rosemaryPlacementRotation(50, 28);
    const left = rosemaryPlacementRotation(30, 62);
    const right = rosemaryPlacementRotation(70, 62);

    expect(top).toBe(rosemaryPlacementRotation(50, 28));
    expect(Math.abs(top)).toBeLessThanOrEqual(180);
    expect(Math.abs(left)).toBeLessThanOrEqual(180);
    expect(Math.abs(right)).toBeLessThanOrEqual(180);

    const angDiff = (a: number, b: number) => Math.abs(((a - b + 180) % 360 + 360) % 360 - 180);
    expect(angDiff(top, left)).toBeGreaterThan(40);
    expect(angDiff(top, right)).toBeGreaterThan(40);
    expect(angDiff(left, right)).toBeGreaterThan(40);
  });
});
