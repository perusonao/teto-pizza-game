import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { getIngredient } from "../../data/ingredients";
import { IngredientPieceVisual } from "../IngredientPieceVisual";
import { ClamPlaced } from "./ClamPlaced";
import {
  CLAM_GLYPH_DIAMETER_RATIO,
  CLAM_PALETTE,
  CLAM_PLACEMENTS,
  CLAM_VALVE_D,
  CLAM_VALVE_REACH,
  clamBakeState,
} from "./clamPlacedData";
import { renderPlacedVisual } from "./registry";

/** Every end / control point in a path string made of M, C and Z commands. */
function pathPoints(d: string): [number, number][] {
  const nums = (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
  const points: [number, number][] = [];
  for (let i = 0; i + 1 < nums.length; i += 2) points.push([nums[i], nums[i + 1]]);
  return points;
}

describe("ClamPlaced (#824 Cycle 30)", () => {
  it("draws two asari in the half shell, self-contained and hidden from assistive tech", () => {
    const { container } = render(<ClamPlaced />);
    const svg = container.querySelector('svg[data-clam-placed="true"]')!;
    expect(svg.getAttribute("viewBox")).toBe("0 0 64 64");
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    // The catalogue pieceVisual name stays on the placed art so stage lookups by pieceVisual still match.
    expect(svg.getAttribute("data-ingredient-visual")).toBe("clam-valve");
    expect(svg.querySelectorAll("[data-clam]")).toHaveLength(2);
    for (const part of ["shell", "hinge", "nacre-stain", "nacre", "mantle", "fringe", "foot"]) {
      expect(svg.querySelectorAll(`[data-clam-part="${part}"]`)).toHaveLength(2);
    }
    expect(container.innerHTML).not.toMatch(/\sid=|url\(#|<defs|Gradient/);
  });

  it("keeps the valve inside its declared reach and every shell inside the viewBox", () => {
    for (const [x, y] of pathPoints(CLAM_VALVE_D)) expect(Math.hypot(x, y)).toBeLessThanOrEqual(CLAM_VALVE_REACH);
    for (const clam of CLAM_PLACEMENTS) {
      const reach = CLAM_VALVE_REACH * clam.scale;
      expect(Math.min(clam.cx, clam.cy) - reach).toBeGreaterThanOrEqual(0);
      expect(Math.max(clam.cx, clam.cy) + reach).toBeLessThanOrEqual(64);
    }
  });

  it("is about real size: two half shells in 28% of the dough, one shell about 13-14%", () => {
    expect(CLAM_GLYPH_DIAMETER_RATIO).toBe(0.28);
    const xs = pathPoints(CLAM_VALVE_D).map(([x]) => x);
    const shellRatio = ((Math.max(...xs) - Math.min(...xs)) / 64) * CLAM_GLYPH_DIAMETER_RATIO;
    expect(shellRatio).toBeGreaterThan(0.12);
    expect(shellRatio).toBeLessThan(0.15);
  });

  it.each([
    [0, "raw"],
    [0.24, "raw"],
    [0.25, "warmed"],
    [0.65, "cooked"],
    [1, "cooked"],
    [1.35, "charred"],
    [2, "charred"],
  ] as const)("bakeHeat %s -> %s", (heat, state) => {
    expect(clamBakeState(heat)).toBe(state);
    const { container } = render(<ClamPlaced bakeHeat={heat} />);
    expect(container.querySelector("svg")!.getAttribute("data-clam-state")).toBe(state);
    expect(container.querySelector('[data-clam-part="foot"]')!.getAttribute("fill")).toBe(CLAM_PALETTE[state].foot);
  });

  it("firms up and shrinks in the shell as it cooks, and browns only when over-baked", () => {
    expect(CLAM_PALETTE.raw.mantle).not.toBe(CLAM_PALETTE.cooked.mantle);
    expect(CLAM_PALETTE.cooked.meatScale).toBeLessThan(CLAM_PALETTE.raw.meatScale);
    expect(render(<ClamPlaced bakeHeat={1} />).container.querySelectorAll('[data-clam-part="singe"]')).toHaveLength(0);
    expect(render(<ClamPlaced bakeHeat={1.6} />).container.querySelectorAll('[data-clam-part="singe"]').length).toBeGreaterThan(0);
  });

  it("is used on the pizza surface with bake heat, while the selection surface keeps the closed clam-valve icon", () => {
    expect(renderPlacedVisual("clam", 1)?.props).toEqual({ bakeHeat: 1 });
    const ingredient = getIngredient("clam")!;
    expect(render(<IngredientPieceVisual ingredient={ingredient} />).container.querySelector('svg[data-clam-placed="true"]')).not.toBeNull();
    const selection = render(<IngredientPieceVisual ingredient={ingredient} surface="selection" />).container;
    expect(selection.querySelector('svg[data-clam-placed="true"]')).toBeNull();
    expect(selection.querySelector('svg[data-ingredient-visual="clam-valve"]')).not.toBeNull();
  });
});
