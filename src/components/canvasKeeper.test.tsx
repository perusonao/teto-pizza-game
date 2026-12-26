import "@testing-library/jest-dom/vitest";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createIdealDoughShape } from "../logic/doughShape";
import { SauceHeatmapCanvas } from "./SauceHeatmapCanvas";
import { CANVAS_VERIFY_DELAY_MS } from "./canvasKeeper";
import { CheesePoolCanvas, resetCanvas2dProbe } from "./CheesePoolCanvas";
import { CHEESE_POOL_GRID_SMALL } from "../logic/cheesePool";

/**
 * #951 (Android: some cut pieces' sauce / cheese canvases drawn blank). The canvas keeper's three promises, on the real canvas components:
 * (1) an unmounted canvas gives its backing store back at once, (2) a restored context is drawn again, (3) a draw that should show something is
 * checked a moment later -- blank once means one more draw, blank again means the existing fallback (the sauce as dots) instead of an invisible layer.
 *
 * The fake 2D context models a browser that may silently drop a canvas's pixels: `losing` canvases draw nothing (their read-back stays empty).
 */
let losing = false;
let draws = 0;
const painted = new WeakMap<HTMLCanvasElement, boolean>();

function fakeCtx(canvas: HTMLCanvasElement) {
  return {
    canvas,
    imageSmoothingEnabled: true,
    imageSmoothingQuality: "high",
    createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
    putImageData: () => {},
    clearRect: () => painted.set(canvas, false),
    drawImage: () => {
      draws += 1;
      if (!losing) painted.set(canvas, true);
    },
    getImageData: (_x: number, _y: number, w: number, h: number) => {
      const data = new Uint8ClampedArray(Math.max(1, w * h) * 4);
      if (painted.get(canvas)) data[3] = 255;
      return { data };
    },
    save: () => {},
    restore: () => {},
    beginPath: () => {},
    arc: () => {},
    fill: () => {},
  };
}

const deposits = [
  { x: 50, y: 50, amount: 1, radius: 8 },
  { x: 40, y: 45, amount: 1, radius: 8 },
];

beforeEach(() => {
  losing = false;
  draws = 0;
  vi.useFakeTimers();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (this: HTMLCanvasElement) {
    return fakeCtx(this) as unknown as CanvasRenderingContext2D;
  } as unknown as typeof HTMLCanvasElement.prototype.getContext);
  resetCanvas2dProbe(); // the module-load probe ran without a 2D context; probe again with the fake one
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  resetCanvas2dProbe();
});

const sauce = () => <SauceHeatmapCanvas deposits={deposits} doughShape={createIdealDoughShape()} color="#c73b2e" className="probe-sauce" />;

describe("#951 canvas keeper", () => {
  it("(1) an unmounted sauce canvas gives its backing store back at once (0 x 0)", () => {
    const { container, unmount } = render(sauce());
    const canvas = container.querySelector("canvas")!;
    expect(canvas.width).toBe(200);
    unmount();
    expect(canvas.width).toBe(0);
    expect(canvas.height).toBe(0);
  });

  it("(3) a draw that holds its pixels is left alone: the canvas stays, drawn once", () => {
    const { container } = render(sauce());
    expect(draws).toBe(1);
    act(() => void vi.advanceTimersByTime(CANVAS_VERIFY_DELAY_MS * 3));
    expect(container.querySelector("canvas.probe-sauce")).not.toBeNull();
    expect(draws).toBe(1);
  });

  it("(3) a canvas that comes out blank is drawn once more; when it is still blank the sauce shows as dots instead of nothing", () => {
    losing = true;
    const { container } = render(sauce());
    expect(draws).toBe(1);
    act(() => void vi.advanceTimersByTime(CANVAS_VERIFY_DELAY_MS + 1));
    expect(draws).toBe(2); // the one retry
    expect(container.querySelector("canvas.probe-sauce")).not.toBeNull();
    act(() => void vi.advanceTimersByTime(CANVAS_VERIFY_DELAY_MS + 1));
    expect(container.querySelector("canvas.probe-sauce")).toBeNull();
    expect(container.querySelector(".probe-sauce")).not.toBeNull(); // the existing dots fallback, same class
  });

  it("(3) a blank first draw that the retry fixes keeps the canvas", () => {
    losing = true;
    const { container } = render(sauce());
    losing = false;
    act(() => void vi.advanceTimersByTime(CANVAS_VERIFY_DELAY_MS + 1));
    act(() => void vi.advanceTimersByTime(CANVAS_VERIFY_DELAY_MS + 1));
    expect(draws).toBe(2);
    expect(container.querySelector("canvas.probe-sauce")).not.toBeNull();
  });

  it("(2) a restored context is drawn again; so is a page coming back into view", () => {
    const { container } = render(sauce());
    const canvas = container.querySelector("canvas")!;
    expect(draws).toBe(1);
    act(() => void canvas.dispatchEvent(new Event("contextrestored")));
    expect(draws).toBe(2);
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    expect(draws).toBe(3);
  });

  it("(1)(2) the cheese canvas: given back on unmount, drawn again on a restored context", () => {
    const { container, unmount } = render(
      <CheesePoolCanvas seed="c1" melt={0} toast={0} char={0} grid={CHEESE_POOL_GRID_SMALL} sizePx={70} fallback={<span className="m1" />} />,
    );
    const canvas = container.querySelector("canvas")!;
    expect(canvas).not.toBeNull();
    const before = draws;
    act(() => void canvas.dispatchEvent(new Event("contextrestored")));
    expect(draws).toBeGreaterThan(before);
    unmount();
    expect(canvas.width).toBe(0);
  });

  it("(#467) clearing the canvas resets the retry flag so a later stroke still gets its retry instead of falling back immediately", () => {
    losing = true;
    const { container, rerender } = render(sauce());
    expect(draws).toBe(1);
    // First blank check triggers the 1-time retry (retriedRef becomes true).
    act(() => void vi.advanceTimersByTime(CANVAS_VERIFY_DELAY_MS + 1));
    expect(draws).toBe(2);

    // Canvas is cleared (afterDraw(false)) before the retry verification fires.
    rerender(<SauceHeatmapCanvas deposits={[]} doughShape={createIdealDoughShape()} color="#c73b2e" className="probe-sauce" />);
    act(() => void vi.advanceTimersByTime(CANVAS_VERIFY_DELAY_MS + 1));
    expect(container.querySelector("canvas.probe-sauce")).not.toBeNull();

    // A new stroke is drawn while transiently blank, then recovers before its retry.
    rerender(sauce());
    expect(draws).toBe(3);
    losing = false;
    act(() => void vi.advanceTimersByTime(CANVAS_VERIFY_DELAY_MS + 1));
    expect(draws).toBe(4);
    expect(container.querySelector("canvas.probe-sauce")).not.toBeNull();
    act(() => void vi.advanceTimersByTime(CANVAS_VERIFY_DELAY_MS + 1));
    expect(container.querySelector("canvas.probe-sauce")).not.toBeNull();
  });

  it("(#467) contextrestored resets the retry budget so a restored canvas gets a fresh retry", () => {
    losing = true;
    const { container } = render(sauce());
    const canvas = container.querySelector("canvas")!;
    expect(draws).toBe(1);
    // First blank check consumes the retry flag.
    act(() => void vi.advanceTimersByTime(CANVAS_VERIFY_DELAY_MS + 1));
    expect(draws).toBe(2);

    // Browser fires contextrestored while still transiently losing; then recovers before retry.
    act(() => void canvas.dispatchEvent(new Event("contextrestored")));
    expect(draws).toBe(3);
    losing = false;
    act(() => void vi.advanceTimersByTime(CANVAS_VERIFY_DELAY_MS + 1));
    expect(draws).toBe(4);
    expect(container.querySelector("canvas.probe-sauce")).not.toBeNull();
  });
});
