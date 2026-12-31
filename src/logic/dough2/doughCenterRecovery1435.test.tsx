import "@testing-library/jest-dom/vitest";
import fs from "node:fs";
import path from "node:path";
import { createRef } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { DOUGH_CENTER } from "../pizzaCoordinates";
import { applyStroke, computeMetrics, createBall, radialCos, type Point } from "./doughModel";
import { Dough2Layer } from "../../components/dough2/Dough2Layer";
import type { Dough2Marks } from "../../components/dough2/useDough2Shaping";

afterEach(cleanup);

function runStroke(d: ReturnType<typeof createBall>, from: Point, to: Point, mode: "spread" | "gather" = "spread"): void {
  const steps = 12;
  let prev = from;
  for (let i = 1; i <= steps; i++) {
    const next = {
      x: from.x + ((to.x - from.x) * i) / steps,
      y: from.y + ((to.y - from.y) * i) / steps,
    };
    applyStroke(d, mode, prev, next, from);
    prev = next;
  }
}

describe("Issue #1435 (3): pizza center alignment & off-center dough recovery", () => {
  it("accepts slightly off-center horizontal strokes (7 units vertically off center) as outward spread", () => {
    const slightlyAboveCenter: Point = { x: DOUGH_CENTER, y: DOUGH_CENTER - 7 };
    expect(radialCos(slightlyAboveCenter, 1, 0)).toBe(1);
    expect(radialCos(slightlyAboveCenter, -1, 0)).toBe(1);
  });

  it("recovers roundness of a vertical oval / teardrop dough via inward gather + horizontal spread strokes", () => {
    const d = createBall("round");
    // Create a vertical oval / teardrop by stretching strongly upward and downward
    for (let i = 0; i < 4; i++) {
      runStroke(d, { x: DOUGH_CENTER, y: DOUGH_CENTER - 4 }, { x: DOUGH_CENTER, y: DOUGH_CENTER - 44 }, "spread");
      runStroke(d, { x: DOUGH_CENTER, y: DOUGH_CENTER + 4 }, { x: DOUGH_CENTER, y: DOUGH_CENTER + 36 }, "spread");
    }
    const deformed = computeMetrics(d).roundness;
    expect(deformed).toBeLessThan(0.7);

    // Recover by gathering the protruding top bulge inward and spreading sideways from slightly off-center
    runStroke(d, { x: DOUGH_CENTER, y: DOUGH_CENTER - 45 }, { x: DOUGH_CENTER, y: DOUGH_CENTER - 16 }, "gather");
    runStroke(d, { x: DOUGH_CENTER, y: DOUGH_CENTER + 38 }, { x: DOUGH_CENTER, y: DOUGH_CENTER + 16 }, "gather");
    for (let i = 0; i < 2; i++) {
      runStroke(d, { x: DOUGH_CENTER, y: DOUGH_CENTER - 6 }, { x: DOUGH_CENTER + 42, y: DOUGH_CENTER - 6 }, "spread");
      runStroke(d, { x: DOUGH_CENTER, y: DOUGH_CENTER - 6 }, { x: DOUGH_CENTER - 42, y: DOUGH_CENTER - 6 }, "spread");
    }
    const recovered = computeMetrics(d).roundness;
    expect(recovered).toBeGreaterThan(deformed + 0.15);
  });

  it("renders the subtle board center guide mark in Dough2Layer", () => {
    const canvasRef = createRef<HTMLCanvasElement>();
    const marksRef = { current: { ring: null, dot: null, ripple: null, press: null, pulse: null } as Dough2Marks };
    const { getByTestId } = render(<Dough2Layer canvasRef={canvasRef} marksRef={marksRef} square={false} />);
    const mark = getByTestId("dough2-center-mark");
    expect(mark).toBeInTheDocument();
    expect(mark.querySelector("circle")?.getAttribute("cx")).toBe(String(DOUGH_CENTER));
    expect(mark.querySelector("circle")?.getAttribute("cy")).toBe(String(DOUGH_CENTER));
  });

  it("defines safe-area-aware --dock-mode-floor for standard-height viewports (>= 701px) in App.css without shrinking pizza below cap", () => {
    const css = fs.readFileSync(path.resolve(__dirname, "../../App.css"), "utf8");
    expect(css).toContain("var(--dock-mode-floor, 0px)");
    expect(css).toMatch(/@media\s*\(min-height:\s*701px\)\s*\{\s*\.prepare-dock:not\(\.prepare-dock--finish\)\s*\{\s*--dock-mode-floor:\s*clamp\(/);
    expect(css).toContain("env(safe-area-inset-top, 0px)");
    expect(css).toContain("env(safe-area-inset-bottom, 0px)");
    expect(css).toContain("var(--pizza-cap-compact, 290px)");
  });
});
