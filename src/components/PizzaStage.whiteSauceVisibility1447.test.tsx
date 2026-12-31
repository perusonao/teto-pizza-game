import "@testing-library/jest-dom/vitest";
import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { isLightSauceColor, isLightSauceId } from "../logic/sauceDisplay";
import { SauceRemainingGauge } from "./SauceRemainingGauge";
import { getIngredient } from "../data/ingredients";
import { DOUGH_CENTER } from "../logic/pizzaCoordinates";
import { DOUGH_SHAPE_MIN_RADIUS, DOUGH_SHAPE_TECHNICAL_MAX_RADIUS, isValidDoughShape } from "../logic/doughShape";
import { applyStroke, computeMetrics, createBall, deriveDoughShape, displayOutline, type Point } from "../logic/dough2/doughModel";

afterEach(cleanup);

describe("Issue #1447 (1): white / pale sauce visibility on dough & gauge", () => {
  it("classifies white / pale cream sauces without altering catalog hex colors", () => {
    expect(isLightSauceId("fromage-blanc-sauce")).toBe(true);
    expect(isLightSauceId("yogurt-sauce")).toBe(true);
    expect(isLightSauceId("sour-cream")).toBe(true);
    expect(isLightSauceId("tomato-sauce")).toBe(false);
    expect(isLightSauceId("pesto")).toBe(false);
    expect(isLightSauceId("olive-oil")).toBe(false);

    expect(isLightSauceColor(getIngredient("fromage-blanc-sauce")?.color)).toBe(true);
    expect(isLightSauceColor(getIngredient("sour-cream")?.color)).toBe(true);
    expect(isLightSauceColor("#f7f3e8")).toBe(true);
    expect(isLightSauceColor(getIngredient("tomato-sauce")?.color)).toBe(false);
    expect(isLightSauceColor(getIngredient("pesto")?.color)).toBe(false);
  });

  it("marks SauceRemainingGauge with data-light-sauce for pale/white sauces so the fill stays visible", () => {
    const { rerender } = render(
      <SauceRemainingGauge committedTotal={0.2} pendingTotal={0} color={getIngredient("fromage-blanc-sauce")?.color} />,
    );
    expect(screen.getByRole("meter")).toHaveAttribute("data-light-sauce", "true");

    rerender(<SauceRemainingGauge committedTotal={0.2} pendingTotal={0} color={getIngredient("tomato-sauce")?.color} />);
    expect(screen.getByRole("meter")).not.toHaveAttribute("data-light-sauce");
  });

  it("defines contour drop-shadow and gauge contrast rules for light sauces in App.css", () => {
    const css = fs.readFileSync(path.resolve(__dirname, "../App.css"), "utf8");
    const lightRule = css.match(/\.pizza-sauce-heatmap--light\s*\{[^}]*\}/);
    expect(lightRule).not.toBeNull();
    expect(lightRule?.[0]).toContain("drop-shadow");
    expect(css).toContain('.sauce-remaining-gauge[data-light-sauce="true"] .sauce-remaining-gauge__fill');
  });
});

describe("Issue #1447 (5): dough deformation recurrence verification", () => {
  it("balanced outward strokes stretch into a clean round dough without spikes or box-flat clipping", () => {
    const d = createBall("round");
    for (let i = 0; i < 8; i += 1) {
      const angle = (i * Math.PI) / 4;
      const from: Point = { x: DOUGH_CENTER, y: DOUGH_CENTER };
      const to: Point = { x: DOUGH_CENTER + Math.cos(angle) * 44, y: DOUGH_CENTER + Math.sin(angle) * 44 };
      let prev = from;
      for (let s = 1; s <= 12; s += 1) {
        const next: Point = { x: from.x + ((to.x - from.x) * s) / 12, y: from.y + ((to.y - from.y) * s) / 12 };
        applyStroke(d, "spread", prev, next, from);
        prev = next;
      }
    }
    const m = computeMetrics(d);
    expect(m.size).toBeGreaterThanOrEqual(0.85);
    expect(m.roundness).toBeGreaterThanOrEqual(0.9);
    expect(m.holeCells).toBe(0);

    const shape = deriveDoughShape(m.outline);
    expect(isValidDoughShape(shape)).toBe(true);
    for (const r of shape.radii) {
      expect(r).toBeGreaterThanOrEqual(DOUGH_SHAPE_MIN_RADIUS);
      expect(r).toBeLessThanOrEqual(DOUGH_SHAPE_TECHNICAL_MAX_RADIUS);
    }

    const shown = displayOutline(m.outline, "round");
    for (const r of shown) expect(r).toBeLessThanOrEqual(50);
  });
});
