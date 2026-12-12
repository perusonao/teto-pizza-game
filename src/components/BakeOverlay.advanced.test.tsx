import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { BakeOverlay } from "./BakeOverlay";
import { ADVANCED_BAKE_GUIDE_FADE_END_S, ADVANCED_BAKE_GUIDE_FADE_START_S } from "../state/advancedOrdersTuning";
import { BAKE_ADVANCED_MARK_JA } from "../state/advancedOrdersView";

/**
 * 上級注文 1.0 PR-4（設計書 §5.2.3）: 焼き上級のゾーンのフェード。焼きの時計（BakeOverlay の `elapsed`）で 0.6 秒から薄くなり 1.2 秒で消える。
 * 針は残り、時計が止まっている間（paused）はフェードも進まない。通常の注文はゾーン常時表示のまま。
 */
let rafCallback: FrameRequestCallback | null = null;
let now = 0;
function tick(ms: number) {
  now += ms;
  const cb = rafCallback;
  rafCallback = null;
  act(() => cb?.(now));
}
function advance(seconds: number, stepMs = 50) {
  for (let t = 0; t < seconds * 1000 - 1e-6; t += stepMs) tick(Math.min(stepMs, seconds * 1000 - t));
}
const zones = () => screen.getByTestId("bake-gauge-zones");
const opacity = () => parseFloat(zones().style.opacity);
const needleLeft = () => parseFloat((document.querySelector(".bake-gauge__needle") as HTMLElement).style.left);

beforeEach(() => {
  now = 0;
  rafCallback = null;
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
    rafCallback = cb;
    return 1;
  });
  vi.stubGlobal("cancelAnimationFrame", () => {});
  vi.stubGlobal("performance", { now: () => now });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("BakeOverlay advancedBake", () => {
  it("constants are the Owner-approved 0.6s -> 1.2s", () => {
    expect(ADVANCED_BAKE_GUIDE_FADE_START_S).toBe(0.6);
    expect(ADVANCED_BAKE_GUIDE_FADE_END_S).toBe(1.2);
  });

  it("zones are fully visible until 0.6s, half at 0.9s, gone from 1.2s; the needle keeps moving and stays", () => {
    render(<BakeOverlay targetStart={58} targetEnd={78} advancedBake showJustBand onConfirm={vi.fn()} />);
    expect(opacity()).toBe(1);
    advance(0.5);
    expect(opacity()).toBe(1);
    advance(0.4); // 0.9s
    expect(opacity()).toBeCloseTo(0.5, 1);
    advance(0.4); // 1.3s
    expect(opacity()).toBe(0);
    const at13 = needleLeft();
    advance(1);
    expect(needleLeft()).toBeGreaterThan(at13);
    expect(document.querySelector(".bake-gauge__needle")).not.toBeNull();
    expect(screen.getByTestId("bake-advanced-mark").textContent).toBe(BAKE_ADVANCED_MARK_JA);
  });

  it("the fade is monotonic non-increasing", () => {
    render(<BakeOverlay targetStart={58} targetEnd={78} advancedBake onConfirm={vi.fn()} />);
    let prev = 1;
    for (let i = 0; i < 60; i += 1) {
      tick(50);
      expect(opacity()).toBeLessThanOrEqual(prev);
      prev = opacity();
    }
  });

  it("while the clock is stopped (paused) the fade does not advance, and resumes from the same point", () => {
    const { rerender } = render(<BakeOverlay targetStart={58} targetEnd={78} advancedBake onConfirm={vi.fn()} />);
    advance(0.9);
    const before = opacity();
    rerender(<BakeOverlay targetStart={58} targetEnd={78} advancedBake paused onConfirm={vi.fn()} />);
    advance(5);
    expect(opacity()).toBe(before);
    rerender(<BakeOverlay targetStart={58} targetEnd={78} advancedBake onConfirm={vi.fn()} />);
    advance(0.1);
    expect(opacity()).toBeLessThan(before);
    expect(opacity()).toBeGreaterThan(0);
  });

  it("normal bake: zones never fade, no mark, and the first-order assist still works", () => {
    render(<BakeOverlay targetStart={58} targetEnd={78} firstOrderAssist onConfirm={vi.fn()} />);
    advance(2.5);
    expect(zones().style.opacity).toBe("");
    expect(zones().getAttribute("data-advanced-bake")).toBeNull();
    expect(screen.queryByTestId("bake-advanced-mark")).toBeNull();
  });

  it("advanced bake never shows the first-order 今だよ！ assist", () => {
    render(<BakeOverlay targetStart={58} targetEnd={78} firstOrderAssist advancedBake onConfirm={vi.fn()} />);
    advance(2);
    expect(document.querySelector(".bake-oven__caption--now")).toBeNull();
  });
});
