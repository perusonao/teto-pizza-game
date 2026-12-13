import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { render } from "@testing-library/react";
import { getIngredient } from "../../data/ingredients";
import { IngredientPieceVisual } from "../IngredientPieceVisual";
import { CaperBuds } from "./CaperBuds";
import {
  CAPERS_GLYPH_DIAMETER_RATIO,
  CAPERS_PALETTE,
  CAPERS_ROTATION_RANGE_DEGREES,
  CAPER_BUD_GEOMETRIES,
  CAPER_BUD_PLACEMENTS,
  capersBakeState,
  capersPlacementRotation,
} from "./caperBudsData";

function hexLuminance(hex: string): number {
  const value = hex.replace("#", "");
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function circularAngleDiffDeg(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

const count = (html: string, part: string) =>
  (html.match(new RegExp(`data-capers-part="${part}"`, "g")) ?? []).length;

describe("CaperBuds (Topping Visuals 2.0, Cycle 29 puttanesca-pizza)", () => {
  it("renders a Style Lock V2 64x64 SVG without ids, defs, or gradients and preserves the caper-cluster visual key", () => {
    const html = renderToStaticMarkup(<CaperBuds />);
    expect(html).toContain('viewBox="0 0 64 64"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('class="ingredient-glyph ingredient-glyph--caper-buds"');
    expect(html).toContain('data-ingredient-visual="caper-cluster"');
    expect(html).toContain('data-capers-placed="true"');
    expect(html).toContain('data-capers-bake-state="raw"');
    expect(html).not.toMatch(/<defs|linearGradient|radialGradient|url\(#|\sid=/);
  });

  it("scatters 7 organic buds across all 3 silhouettes (teardrop, plump, splitTip) cleanly inside 64x64 at real pickled-caper proportions", () => {
    const html = renderToStaticMarkup(<CaperBuds />);
    expect(CAPER_BUD_PLACEMENTS).toHaveLength(7);
    expect(new Set(CAPER_BUD_PLACEMENTS.map((b) => b.variant))).toEqual(
      new Set(["teardrop", "plump", "splitTip"]),
    );
    expect(count(html, "contact-shadow")).toBe(7);
    expect(count(html, "body")).toBe(7);
    expect(count(html, "highlight")).toBe(7);
    expect(count(html, "speckles")).toBe(7);
    expect(count(html, "gloss")).toBe(7);
    expect(count(html, "fold")).toBe(14);
    expect(count(html, "cleft")).toBe(
      CAPER_BUD_PLACEMENTS.filter((b) => b.variant === "splitTip").length,
    );

    const mmPerUnit = (300 * CAPERS_GLYPH_DIAMETER_RATIO) / 64;
    for (const bud of CAPER_BUD_PLACEMENTS) {
      const halfReach = (CAPER_BUD_GEOMETRIES[bud.variant].majorAxisUnits * bud.scale) / 2;
      expect(bud.cx - halfReach).toBeGreaterThanOrEqual(4);
      expect(bud.cx + halfReach).toBeLessThanOrEqual(60);
      expect(bud.cy - halfReach).toBeGreaterThanOrEqual(4);
      expect(bud.cy + halfReach).toBeLessThanOrEqual(60);
      // Individual buds span ~10-13 mm on a 30 cm pizza (~3.5-4.3% of dough diameter).
      const budMm = CAPER_BUD_GEOMETRIES[bud.variant].majorAxisUnits * bud.scale * mmPerUnit;
      expect(budMm).toBeGreaterThanOrEqual(10);
      expect(budMm).toBeLessThanOrEqual(13);
    }

    // Scattered naturally with clean breathing room between buds (no tight shamrock clump).
    for (let i = 0; i < CAPER_BUD_PLACEMENTS.length; i += 1) {
      for (let j = i + 1; j < CAPER_BUD_PLACEMENTS.length; j += 1) {
        const a = CAPER_BUD_PLACEMENTS[i];
        const b = CAPER_BUD_PLACEMENTS[j];
        expect(Math.hypot(a.cx - b.cx, a.cy - b.cy)).toBeGreaterThan(14);
      }
    }
  });

  it("transitions across all 4 bakeHeat stages with deeper olive-brown roast, crisped tips, gloss curve, and gentle shrinkage", () => {
    expect(capersBakeState(0)).toBe("raw");
    expect(capersBakeState(0.4)).toBe("warming");
    expect(capersBakeState(1.0)).toBe("roasted");
    expect(capersBakeState(1.5)).toBe("charred");

    const rawHtml = renderToStaticMarkup(<CaperBuds bakeHeat={0} />);
    const roastedHtml = renderToStaticMarkup(<CaperBuds bakeHeat={1.0} />);
    const charredHtml = renderToStaticMarkup(<CaperBuds bakeHeat={1.5} />);

    expect(count(rawHtml, "roast-tip")).toBe(0);
    expect(rawHtml).toContain('<g data-capers-part="scatter">');
    expect(roastedHtml).toContain('data-capers-bake-state="roasted"');
    expect(roastedHtml).toContain(`data-capers-part="scatter" transform="translate(32 32) scale(${CAPERS_PALETTE.roasted.heatShrink}) translate(-32 -32)"`);
    expect(count(roastedHtml, "roast-tip")).toBe(7);
    expect(charredHtml).toContain('data-capers-bake-state="charred"');
    expect(count(charredHtml, "roast-tip")).toBe(7);

    const { raw, warming, roasted, charred } = CAPERS_PALETTE;
    expect(raw.heatShrink).toBe(1);
    expect(warming.heatShrink).toBeLessThan(raw.heatShrink);
    expect(roasted.heatShrink).toBeLessThan(warming.heatShrink);
    expect(charred.heatShrink).toBeLessThan(roasted.heatShrink);
    expect(warming.glossOpacity).toBeGreaterThan(raw.glossOpacity);
    expect(hexLuminance(roasted.body.olive)).toBeLessThan(hexLuminance(raw.body.olive));
    expect(hexLuminance(charred.body.olive)).toBeLessThan(hexLuminance(roasted.body.olive));
  });

  it("uses 24% dough ratio and disperses puttanesca-pizza placements deterministically across +/-180 degrees", () => {
    expect(CAPERS_GLYPH_DIAMETER_RATIO).toBeCloseTo(0.24, 5);
    expect(CAPERS_ROTATION_RANGE_DEGREES).toBe(180);

    const right = capersPlacementRotation(78, 50);
    const left = capersPlacementRotation(22, 50);
    for (const deg of [right, left]) {
      expect(deg).toBeGreaterThanOrEqual(-180);
      expect(deg).toBeLessThanOrEqual(180);
    }
    expect(circularAngleDiffDeg(right, left)).toBeGreaterThan(35);
    expect(capersPlacementRotation(78, 50)).toBe(right);
    expect(capersPlacementRotation(22, 50)).toBe(left);
  });

  it("is the placed art for capers while the selection surface keeps the 32x32 caper-cluster icon and catalogue is unchanged", () => {
    const ingredient = getIngredient("capers")!;
    const placed = render(<IngredientPieceVisual ingredient={ingredient} bakeHeat={1.0} />);
    const svg = placed.container.querySelector('svg[data-capers-placed="true"]');
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute("data-ingredient-visual")).toBe("caper-cluster");
    expect(svg?.getAttribute("data-capers-bake-state")).toBe("roasted");
    expect(placed.container.querySelector(".ingredient-glyph--caper-cluster")).toBeNull();
    placed.unmount();

    const selection = render(<IngredientPieceVisual ingredient={ingredient} surface="selection" />);
    expect(selection.container.querySelector('svg[data-capers-placed="true"]')).toBeNull();
    const selSvg = selection.container.querySelector(".ingredient-glyph--caper-cluster");
    expect(selSvg).not.toBeNull();
    expect(selSvg?.getAttribute("viewBox")).toBe("0 0 32 32");
    expect(ingredient.pieceVisual).toBe("caper-cluster");
  });
});
