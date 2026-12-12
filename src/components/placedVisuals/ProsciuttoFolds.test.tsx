import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { render } from "@testing-library/react";
import { getIngredient } from "../../data/ingredients";
import { IngredientPieceVisual } from "../IngredientPieceVisual";
import { ProsciuttoFolds } from "./ProsciuttoFolds";
import {
  PROSCIUTTO_FOLDS,
  PROSCIUTTO_GLYPH_DIAMETER_RATIO,
  PROSCIUTTO_ROTATION_RANGE_DEGREES,
  PROSCIUTTO_SHRINK,
  prosciuttoBakeState,
  prosciuttoMaxRuffle,
} from "./prosciuttoFoldsData";

const count = (html: string, part: string) => (html.match(new RegExp(`data-prosciutto-part="${part}"`, "g")) ?? []).length;

/** Every point of a fold's ruffled outline, in the 64x64 box (fold frame -> rotate -> translate). */
function reach(fold: (typeof PROSCIUTTO_FOLDS)[number]) {
  const k = prosciuttoMaxRuffle(fold.phase);
  const a = (fold.angle * Math.PI) / 180;
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i < 360; i += 1) {
    const t = (2 * Math.PI * i) / 360;
    const u = fold.rx * k * Math.cos(t);
    const v = fold.ry * k * Math.sin(t);
    xs.push(fold.cx + u * Math.cos(a) - v * Math.sin(a));
    ys.push(fold.cy + u * Math.sin(a) + v * Math.cos(a));
  }
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
}

describe("ProsciuttoFolds (Topping Visuals 2.0, Cycle 35 prosciutto-funghi)", () => {
  it("renders a Style Lock V2 64x64 SVG without ids, defs or gradients, with its own visual key", () => {
    const html = renderToStaticMarkup(<ProsciuttoFolds />);
    expect(html).toContain('viewBox="0 0 64 64"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('class="ingredient-glyph ingredient-glyph--prosciutto-folds"');
    expect(html).toContain('data-ingredient-visual="prosciutto-folds"');
    expect(html).toContain('data-prosciutto-placed="true"');
    expect(html).toContain('data-prosciutto-bake-state="raw"');
    expect(html).not.toMatch(/<defs|linearGradient|radialGradient|url\(#|\sid=/);
    expect(html).not.toContain("\u{1F365}");
  });

  it("is one slice in three folds, each with lean, a translucent edge, a fat ribbon, marbling, seams, pleats and a crease", () => {
    const html = renderToStaticMarkup(<ProsciuttoFolds />);
    expect(PROSCIUTTO_FOLDS.map((f) => f.id)).toEqual(["back", "mid", "front"]);
    for (const part of ["contact-shadow", "lean", "translucent-edge", "fat", "fat-edge", "marbling", "seams", "pleats", "crease", "gloss"]) {
      expect(count(html, part)).toBe(3);
    }
    // folds are longer than wide (a thin draped slice, not a round cutlet), and the fat ribbon alternates sides like an accordion fold
    for (const f of PROSCIUTTO_FOLDS) expect(f.rx / f.ry).toBeGreaterThan(1.5);
    expect(PROSCIUTTO_FOLDS.map((f) => f.fatSide)).toEqual([1, -1, 1]);
  });

  it("keeps the slice inside the 64x64 box and about 8.5 x 5 cm on a 30 cm pizza", () => {
    const boxes = PROSCIUTTO_FOLDS.map(reach);
    const minX = Math.min(...boxes.map((b) => b.minX));
    const maxX = Math.max(...boxes.map((b) => b.maxX));
    const minY = Math.min(...boxes.map((b) => b.minY));
    const maxY = Math.max(...boxes.map((b) => b.maxY));
    expect(minX).toBeGreaterThanOrEqual(0);
    expect(maxX).toBeLessThanOrEqual(64);
    expect(minY).toBeGreaterThanOrEqual(0);
    expect(maxY).toBeLessThanOrEqual(64);
    const cmPerUnit = (30 * PROSCIUTTO_GLYPH_DIAMETER_RATIO) / 64;
    expect((maxX - minX) * cmPerUnit).toBeGreaterThan(7.5);
    expect((maxX - minX) * cmPerUnit).toBeLessThan(9.6);
    expect((maxY - minY) * cmPerUnit).toBeGreaterThan(3.5);
    expect((maxY - minY) * cmPerUnit).toBeLessThan(6.5);
  });

  it("goes through four ordered bake states: glossy fat from warming, crisp browned edges from roasted, shrinking as it bakes", () => {
    expect(prosciuttoBakeState(0)).toBe("raw");
    expect(prosciuttoBakeState(0.4)).toBe("warming");
    expect(prosciuttoBakeState(0.9)).toBe("roasted");
    expect(prosciuttoBakeState(1.5)).toBe("charred");
    const raw = renderToStaticMarkup(<ProsciuttoFolds />);
    expect(count(raw, "crisp-edge")).toBe(0);
    expect(count(raw, "browned-spots")).toBe(0);
    expect(raw).not.toContain("scale(");
    const roasted = renderToStaticMarkup(<ProsciuttoFolds bakeHeat={0.9} />);
    expect(roasted).toContain('data-prosciutto-bake-state="roasted"');
    expect(count(roasted, "crisp-edge")).toBe(3);
    expect(count(roasted, "curled-edges")).toBe(3);
    expect(count(roasted, "browned-spots")).toBe(3);
    expect(renderToStaticMarkup(<ProsciuttoFolds bakeHeat={1.5} />)).toContain('data-prosciutto-bake-state="charred"');
    expect(PROSCIUTTO_SHRINK.raw).toBe(1);
    expect(PROSCIUTTO_SHRINK.warming).toBeLessThan(PROSCIUTTO_SHRINK.raw);
    expect(PROSCIUTTO_SHRINK.roasted).toBeLessThan(PROSCIUTTO_SHRINK.warming);
    expect(PROSCIUTTO_SHRINK.charred).toBeLessThan(PROSCIUTTO_SHRINK.roasted);
  });

  it("is sized at 32% of the dough and allows +/-180 degrees of rotation", () => {
    expect(PROSCIUTTO_GLYPH_DIAMETER_RATIO).toBeCloseTo(0.32, 5);
    expect(PROSCIUTTO_ROTATION_RANGE_DEGREES).toBe(180);
  });

  it("is the placed art for prosciutto-crudo; the selection surface keeps the emoji and the catalogue gets no pieceVisual", () => {
    const ingredient = getIngredient("prosciutto-crudo")!;
    const placed = render(<IngredientPieceVisual ingredient={ingredient} bakeHeat={0.9} />);
    const svg = placed.container.querySelector('svg[data-prosciutto-placed="true"]');
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute("data-prosciutto-bake-state")).toBe("roasted");
    expect(placed.container.textContent).not.toContain("\u{1F365}");
    placed.unmount();
    const selection = render(<IngredientPieceVisual ingredient={ingredient} surface="selection" />);
    expect(selection.container.querySelector('svg[data-prosciutto-placed="true"]')).toBeNull();
    expect(selection.container.textContent).toContain("\u{1F365}");
    expect(ingredient.pieceVisual).toBeUndefined();
  });
});
