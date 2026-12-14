import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { getIngredient } from "../../data/ingredients";
import { IngredientPieceVisual } from "../IngredientPieceVisual";
import { WalnutPieces } from "./WalnutPieces";
import {
  WALNUT_GLYPH_DIAMETER_RATIO,
  WALNUT_PALETTE,
  WALNUT_PIECE_GEOMETRIES,
  WALNUT_PIECE_PLACEMENTS,
  WALNUT_ROTATION_RANGE_DEGREES,
  walnutBakeState,
} from "./walnutPiecesData";

function hexLuminance(hex: string): number {
  const v = hex.replace("#", "");
  return 0.299 * parseInt(v.slice(0, 2), 16) + 0.587 * parseInt(v.slice(2, 4), 16) + 0.114 * parseInt(v.slice(4, 6), 16);
}
const count = (html: string, part: string) => (html.match(new RegExp(`data-walnut-part="${part}"`, "g")) ?? []).length;

describe("WalnutPieces (Topping Visuals 2.0, Cycle 52 pesto-noci-pizza)", () => {
  it("renders a Style Lock V2 64x64 SVG without ids, defs or gradients and keeps the walnut-kernel visual key", () => {
    const html = renderToStaticMarkup(<WalnutPieces />);
    expect(html).toContain('viewBox="0 0 64 64"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('class="ingredient-glyph ingredient-glyph--walnut-pieces"');
    expect(html).toContain('data-ingredient-visual="walnut-kernel"');
    expect(html).toContain('data-walnut-placed="true"');
    expect(html).toContain('data-walnut-bake-state="raw"');
    expect(html).not.toMatch(/<defs|linearGradient|radialGradient|url\(#|\sid=/);
  });

  it("draws a half, a quarter and a chunk at real walnut proportions, all inside the 64x64 box", () => {
    const html = renderToStaticMarkup(<WalnutPieces />);
    expect(new Set(WALNUT_PIECE_PLACEMENTS.map((p) => p.variant))).toEqual(new Set(["half", "quarter", "chunk"]));
    for (const part of ["contact-shadow", "body", "highlight", "folds"]) expect(count(html, part)).toBe(3);
    expect(count(html, "toast")).toBe(0);
    const mmPerUnit = (300 * WALNUT_GLYPH_DIAMETER_RATIO) / 64;
    for (const p of WALNUT_PIECE_PLACEMENTS) {
      const reach = (WALNUT_PIECE_GEOMETRIES[p.variant].majorAxisUnits * p.scale) / 2;
      for (const c of [p.cx, p.cy]) {
        expect(c - reach).toBeGreaterThanOrEqual(2);
        expect(c + reach).toBeLessThanOrEqual(62);
      }
    }
    const half = WALNUT_PIECE_GEOMETRIES.half.majorAxisUnits * mmPerUnit;
    expect(half).toBeGreaterThanOrEqual(26);
    expect(half).toBeLessThanOrEqual(36);
    expect(WALNUT_PIECE_GEOMETRIES.chunk.majorAxisUnits).toBeLessThan(WALNUT_PIECE_GEOMETRIES.quarter.majorAxisUnits);
    expect(WALNUT_PIECE_GEOMETRIES.quarter.majorAxisUnits).toBeLessThan(WALNUT_PIECE_GEOMETRIES.half.majorAxisUnits);
  });

  it("maps bakeHeat to four states and toasts progressively darker", () => {
    expect([0, 0.3, 1, 1.4].map(walnutBakeState)).toEqual(["raw", "warming", "roasted", "charred"]);
    expect(walnutBakeState()).toBe("raw");
    const order = (["raw", "warming", "roasted", "charred"] as const).map((s) => hexLuminance(WALNUT_PALETTE[s].flesh));
    expect(order[0]).toBeGreaterThan(order[1]);
    expect(order[1]).toBeGreaterThan(order[2]);
    expect(order[2]).toBeGreaterThan(order[3]);
    expect(WALNUT_PALETTE.raw.heatShrink).toBe(1);
    expect(WALNUT_PALETTE.charred.heatShrink).toBeLessThan(WALNUT_PALETTE.roasted.heatShrink);
    expect(count(renderToStaticMarkup(<WalnutPieces bakeHeat={1} />), "toast")).toBe(3);
    expect(renderToStaticMarkup(<WalnutPieces bakeHeat={1.5} />)).toContain('data-walnut-bake-state="charred"');
  });

  it("keeps a toasted walnut distinct from baked cheese (hue / darkness) and uses the +/-180 rotation range", () => {
    expect(hexLuminance(WALNUT_PALETTE.roasted.flesh)).toBeLessThan(170);
    expect(WALNUT_ROTATION_RANGE_DEGREES).toBe(180);
    expect(WALNUT_GLYPH_DIAMETER_RATIO).toBe(0.28);
  });

  it("is used on the placed surface only; the selection surface keeps the walnut-kernel icon", () => {
    const walnut = getIngredient("walnut")!;
    const placed = renderToStaticMarkup(<IngredientPieceVisual ingredient={walnut} surface="placed" bakeHeat={0} />);
    expect(placed).toContain('data-walnut-placed="true"');
    const selection = renderToStaticMarkup(<IngredientPieceVisual ingredient={walnut} surface="selection" />);
    expect(selection).not.toContain("data-walnut-placed");
    expect(selection).toContain('data-ingredient-visual="walnut-kernel"');
  });
});
