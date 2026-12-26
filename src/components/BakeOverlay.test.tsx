import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { BakeOverlay } from "./BakeOverlay";
import { BAKE_DURATION_S, BAKE_MAX_FRAME_DT_S, BAKE_SPEED_PCT_PER_S } from "../logic/bakeProgress";
import { BAKE_ASSET_WAIT_MAX_MS, preloadBakeAssets, resetBakeAssetPreloadForTests } from "../logic/bakeAssetPreload";

/**
 * Issue #419: BakeOverlay drives its one-way needle position from
 * its own internal `requestAnimationFrame` loop (see that component's own file header), so
 * these tests stub `requestAnimationFrame`/`performance.now` and drive the loop by hand,
 * one controlled frame at a time, rather than waiting on real wall-clock time.
 */
let rafCallback: FrameRequestCallback | null = null;
let now = 0;

function tick(deltaMs: number) {
  now += deltaMs;
  const callback = rafCallback;
  rafCallback = null;
  act(() => {
    callback?.(now);
  });
}

/** Advances the loop in small steps so the internal `dt` per frame stays realistic (mirrors a
 *  real ~60fps rAF cadence) rather than one giant single-frame jump. */
function advanceSeconds(totalSeconds: number, stepMs = 100) {
  const totalMs = totalSeconds * 1000;
  for (let elapsed = 0; elapsed < totalMs; elapsed += stepMs) {
    tick(Math.min(stepMs, totalMs - elapsed));
  }
}

function needleLeft(): number {
  const needle = document.querySelector<HTMLElement>(".bake-gauge__needle");
  if (!needle) throw new Error(".bake-gauge__needle missing");
  return parseFloat(needle.style.left);
}

beforeEach(() => {
  now = 0;
  rafCallback = null;
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    rafCallback = callback;
    return 1;
  });
  vi.stubGlobal("cancelAnimationFrame", () => {});
  vi.stubGlobal("performance", { now: () => now });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("BakeOverlay one-way needle", () => {
  it("moves 0 -> 100 in BAKE_DURATION_S (3s), stops at the right end and never returns", () => {
    render(<BakeOverlay targetStart={40} targetEnd={60} onConfirm={vi.fn()} />);
    expect(needleLeft()).toBe(0);

    let previous = 0;
    for (let i = 0; i < 150; i += 1) {
      tick(100); // 15s total, well past the 3s end
      const current = needleLeft();
      expect(current).toBeGreaterThanOrEqual(previous);
      previous = current;
    }
    expect(previous).toBe(100);
  });

  it("is at ~50% at half the duration (1.5s) and at 100% after 3s", () => {
    render(<BakeOverlay targetStart={40} targetEnd={60} onConfirm={vi.fn()} />);
    advanceSeconds(BAKE_DURATION_S / 2);
    expect(needleLeft()).toBeCloseTo(50, 0);
    advanceSeconds(BAKE_DURATION_S / 2);
    expect(needleLeft()).toBeCloseTo(100, 5);
    advanceSeconds(1);
    expect(needleLeft()).toBe(100);
  });

  it("reports the same monotonic position through onTick", () => {
    const onTick = vi.fn();
    render(<BakeOverlay targetStart={40} targetEnd={60} onConfirm={vi.fn()} onTick={onTick} />);
    advanceSeconds(12);
    const values = onTick.mock.calls.map((call) => call[0] as number);
    expect(values.length).toBeGreaterThan(10);
    for (let i = 1; i < values.length; i += 1) expect(values[i]).toBeGreaterThanOrEqual(values[i - 1]);
    expect(values[values.length - 1]).toBe(100);
  });
});

describe("BakeOverlay target-zone visibility (always shown until the bake ends)", () => {
  const zones = () => document.querySelector<HTMLElement>(".bake-gauge__zones");

  it("keeps the zone fully visible at every point of the bake, up to and past the full duration", () => {
    render(<BakeOverlay targetStart={50} targetEnd={90} showJustBand onConfirm={vi.fn()} />);
    // Cumulative checkpoints: 0.6s / 1.2s were the old fade window, 1.8s+ is where the needle reaches the zone.
    let elapsed = 0;
    for (const seconds of [0.3, 0.6, 0.9, 1.2, 1.5, 1.8, 2.4, 2.7, BAKE_DURATION_S]) {
      advanceSeconds(seconds - elapsed);
      elapsed = seconds;
      expect(zones(), `t=${seconds}`).not.toBeNull();
      expect(zones()!.style.opacity, `t=${seconds}`).toBe("");
      expect(document.querySelector(".bake-gauge__target"), `t=${seconds}`).not.toBeNull();
    }
    advanceSeconds(BAKE_DURATION_S + 5);
    expect(zones()).not.toBeNull();
    expect(document.querySelector(".bake-gauge__target")).not.toBeNull();
    expect(document.querySelector(".bake-gauge__just")).not.toBeNull();
    expect(document.querySelector(".bake-gauge__needle")).not.toBeNull();
  });

  it("is still shown when the needle is inside the zone (1.8s for a 50-90 window)", () => {
    render(<BakeOverlay targetStart={50} targetEnd={90} onConfirm={vi.fn()} />);
    advanceSeconds(1.8);
    expect(needleLeft()).toBeCloseTo(60, 0);
    expect(zones()).not.toBeNull();
  });

  it("draws the zone from the 40pt window it is given (not recipe dependent)", () => {
    render(<BakeOverlay targetStart={35} targetEnd={75} onConfirm={vi.fn()} />);
    const target = document.querySelector<HTMLElement>(".bake-gauge__target")!;
    expect(parseFloat(target.style.left)).toBe(35);
    expect(parseFloat(target.style.width)).toBe(40);
  });
});

describe("BakeOverlay does not reveal the correct position", () => {
  it("keeps one needle colour, a neutral caption and no CTA glow at every position", () => {
    render(<BakeOverlay targetStart={40} targetEnd={60} onConfirm={vi.fn()} />);
    const button = screen.getByRole("button", { name: "取り出す！" });
    const needle = document.querySelector<HTMLElement>(".bake-gauge__needle")!;
    const seenInline = new Set<string>();
    for (let i = 0; i < 110; i += 1) {
      tick(100); // sweeps raw -> target -> burnt
      seenInline.add(needle.getAttribute("style")!.replace(/left:[^;]+;?/, ""));
      expect(button.className).not.toContain("glow");
      expect(screen.getByText("緑のゾーンで焼き上げよう！")).toBeInTheDocument();
    }
    expect(seenInline.size).toBe(1);
    expect([...seenInline][0]).not.toContain("background");
  });
});

describe("BakeOverlay background / blur safety", () => {
  function setHidden(hidden: boolean) {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
    document.dispatchEvent(new Event("visibilitychange"));
  }

  afterEach(() => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => false });
  });

  it("does not advance while hidden, and resumes without a jump", () => {
    render(<BakeOverlay targetStart={40} targetEnd={60} onConfirm={vi.fn()} />);
    advanceSeconds(2);
    const before = needleLeft();

    act(() => setHidden(true));
    advanceSeconds(30); // rAF may still fire in tests; the clock must not move
    expect(needleLeft()).toBe(before);

    now += 120_000; // a long gap while away
    act(() => setHidden(false));
    tick(16);
    expect(needleLeft() - before).toBeLessThan(1);
  });

  it("pauses on window blur and resumes on focus", () => {
    render(<BakeOverlay targetStart={40} targetEnd={60} onConfirm={vi.fn()} />);
    advanceSeconds(2);
    const before = needleLeft();
    act(() => {
      window.dispatchEvent(new Event("blur"));
    });
    advanceSeconds(20);
    expect(needleLeft()).toBe(before);
    act(() => {
      window.dispatchEvent(new Event("focus"));
    });
    advanceSeconds(1);
    expect(needleLeft()).toBeGreaterThan(before);
  });

  it("stays paused when a hidden tab is shown again while the window is still blurred", () => {
    render(<BakeOverlay targetStart={40} targetEnd={60} onConfirm={vi.fn()} />);
    advanceSeconds(2);
    const before = needleLeft();
    act(() => {
      window.dispatchEvent(new Event("blur"));
    });
    act(() => setHidden(true));
    act(() => setHidden(false)); // visible again, but still not focused
    advanceSeconds(10);
    expect(needleLeft()).toBe(before);
    act(() => {
      window.dispatchEvent(new Event("focus"));
    });
    advanceSeconds(1);
    expect(needleLeft()).toBeGreaterThan(before);
  });

  it("caps a single huge frame (no jump to 100%)", () => {
    render(<BakeOverlay targetStart={40} targetEnd={60} onConfirm={vi.fn()} />);
    tick(60_000);
    expect(needleLeft()).toBeLessThanOrEqual(BAKE_MAX_FRAME_DT_S * BAKE_SPEED_PCT_PER_S + 0.01);
  });

  it("freezes while paused=true (in-app modal open) and resumes without jumping", () => {
    const { rerender } = render(<BakeOverlay targetStart={40} targetEnd={60} paused={false} onConfirm={vi.fn()} />);
    advanceSeconds(1);
    const before = needleLeft();

    rerender(<BakeOverlay targetStart={40} targetEnd={60} paused onConfirm={vi.fn()} />);
    advanceSeconds(10);
    expect(needleLeft()).toBe(before);

    now += 60_000;
    rerender(<BakeOverlay targetStart={40} targetEnd={60} paused={false} onConfirm={vi.fn()} />);
    tick(16);
    expect(needleLeft() - before).toBeLessThan(1);
    advanceSeconds(0.5);
    expect(needleLeft()).toBeGreaterThan(before);
  });
});

describe("BakeOverlay confirm/finish action", () => {
  it("confirms the raw current needle position (0..100) with no input lock", () => {
    const onConfirm = vi.fn();
    render(<BakeOverlay targetStart={40} targetEnd={60} onConfirm={onConfirm} />);
    screen.getByRole("button", { name: "取り出す！" }).click(); // immediately: not locked
    expect(onConfirm).toHaveBeenCalledWith(0);

    advanceSeconds(1.8); // 60% of 3s
    screen.getByRole("button", { name: "取り出す！" }).click();
    expect(onConfirm.mock.calls[1][0]).toBeCloseTo(60, 0);

    advanceSeconds(10);
    screen.getByRole("button", { name: "取り出す！" }).click();
    expect(onConfirm.mock.calls[2][0]).toBe(100);
  });
});

describe("BakeOverlay JUST band (Issue #481)", () => {
  const band = () => document.querySelector<HTMLElement>(".bake-gauge__just");

  it("is hidden by default (FREE Cooking passes no flag)", () => {
    render(<BakeOverlay targetStart={60} targetEnd={80} onConfirm={vi.fn()} />);
    expect(band()).toBeNull();
  });

  it("spans window centre +-7pt (50-90 -> 63-77; 48-88 -> 61-75)", () => {
    const { unmount } = render(<BakeOverlay targetStart={50} targetEnd={90} showJustBand onConfirm={vi.fn()} />);
    expect(parseFloat(band()!.style.left)).toBe(63);
    expect(parseFloat(band()!.style.width)).toBe(14);
    unmount();
    render(<BakeOverlay targetStart={48} targetEnd={88} showJustBand onConfirm={vi.fn()} />);
    expect(parseFloat(band()!.style.left)).toBe(61);
    expect(parseFloat(band()!.style.width)).toBe(14);
  });

  it("lives in the zone layer and stays visible for the whole bake", () => {
    render(<BakeOverlay targetStart={50} targetEnd={90} showJustBand onConfirm={vi.fn()} />);
    expect(band()!.parentElement).toHaveClass("bake-gauge__zones");
    for (const s of [0.6, 0.9, 1.2, 5]) {
      advanceSeconds(s);
      expect(band()).not.toBeNull();
    }
  });

  it("does not move the needle or the tap target", () => {
    render(<BakeOverlay targetStart={60} targetEnd={80} showJustBand onConfirm={vi.fn()} />);
    expect(document.querySelector(".bake-gauge")).toHaveAttribute("aria-hidden", "true");
    advanceSeconds(BAKE_DURATION_S / 2);
    expect(needleLeft()).toBeCloseTo(50, 0);
  });
});

describe("BakeOverlay asset readiness guard (Issue #1101)", () => {
  let origComplete: PropertyDescriptor | undefined;
  let origDecode: PropertyDescriptor | undefined;

  beforeEach(() => {
    resetBakeAssetPreloadForTests();
    origComplete = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "complete");
    origDecode = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "decode");
  });

  afterEach(() => {
    if (origComplete) {
      Object.defineProperty(HTMLImageElement.prototype, "complete", origComplete);
    } else {
      Reflect.deleteProperty(HTMLImageElement.prototype, "complete");
    }
    if (origDecode) {
      Object.defineProperty(HTMLImageElement.prototype, "decode", origDecode);
    } else {
      Reflect.deleteProperty(HTMLImageElement.prototype, "decode");
    }
    resetBakeAssetPreloadForTests();
    vi.useRealTimers();
  });

  function stubBrowserPendingImages() {
    Object.defineProperty(HTMLImageElement.prototype, "complete", {
      configurable: true,
      get: () => false,
    });
    Object.defineProperty(HTMLImageElement.prototype, "decode", {
      configurable: true,
      value: () => Promise.resolve(),
    });
  }

  it("holds the bake needle at 0% while the avatar image is still loading, then starts cleanly on load without jumping", () => {
    stubBrowserPendingImages();
    render(<BakeOverlay targetStart={50} targetEnd={90} onConfirm={vi.fn()} />);
    const avatar = screen.getByRole("img", { name: "てっちゃん" });
    expect(avatar).toHaveAttribute("width", "22");
    expect(avatar).toHaveAttribute("height", "22");
    expect(avatar).toHaveAttribute("decoding", "async");

    // 2.5s of image loading delay: needle must stay at 0% (not burnt)
    advanceSeconds(2.5);
    expect(needleLeft()).toBe(0);

    // Image finishes loading: next frame starts smoothly from 0% with no jump
    act(() => {
      fireEvent.load(avatar);
    });
    tick(16);
    expect(needleLeft()).toBeLessThan(1);

    advanceSeconds(BAKE_DURATION_S / 2);
    expect(needleLeft()).toBeGreaterThan(49);
    expect(needleLeft()).toBeLessThan(52);
  });

  it("starts cleanly on image error so a failed network fetch never freezes the oven", () => {
    stubBrowserPendingImages();
    render(<BakeOverlay targetStart={50} targetEnd={90} onConfirm={vi.fn()} />);
    const avatar = screen.getByRole("img", { name: "てっちゃん" });

    advanceSeconds(1);
    expect(needleLeft()).toBe(0);

    act(() => {
      fireEvent.error(avatar);
    });
    advanceSeconds(BAKE_DURATION_S / 2);
    expect(needleLeft()).toBeCloseTo(50, 0);
  });

  it("releases the wait after BAKE_ASSET_WAIT_MAX_MS if the image stalls forever", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    stubBrowserPendingImages();
    render(<BakeOverlay targetStart={50} targetEnd={90} onConfirm={vi.fn()} />);

    advanceSeconds(2);
    expect(needleLeft()).toBe(0);

    act(() => {
      vi.advanceTimersByTime(BAKE_ASSET_WAIT_MAX_MS);
    });
    tick(16);
    expect(needleLeft()).toBeLessThan(1);

    advanceSeconds(BAKE_DURATION_S / 2);
    expect(needleLeft()).toBeGreaterThan(49);
    expect(needleLeft()).toBeLessThan(52);
  });

  it("starts immediately with zero wait when the asset was already preloaded before BAKE", () => {
    class ReadyImage {
      src = "";
      decoding = "";
      complete = true;
      naturalWidth = 480;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
    }
    vi.stubGlobal("Image", ReadyImage);
    preloadBakeAssets();

    // Even if the rendered <img> reports complete=false momentarily, the preloaded status starts immediately
    stubBrowserPendingImages();
    render(<BakeOverlay targetStart={50} targetEnd={90} onConfirm={vi.fn()} />);
    advanceSeconds(BAKE_DURATION_S / 2);
    expect(needleLeft()).toBeCloseTo(50, 0);
  });
});

describe("play-test fix (2026-12-11): the needle keeps to the clock on a slow device", () => {
  it("at 5fps (200ms frames) the needle is where the clock says, not behind it", () => {
    render(<BakeOverlay targetStart={40} targetEnd={60} onConfirm={vi.fn()} />);
    advanceSeconds(1.2, 200);
    expect(needleLeft()).toBeCloseTo(1.2 * BAKE_SPEED_PCT_PER_S, 5);
  });

  it("a slow device and a 60fps device show the same position after the same time", () => {
    render(<BakeOverlay targetStart={40} targetEnd={60} onConfirm={vi.fn()} />);
    advanceSeconds(1.5, 16);
    const fast = needleLeft();
    cleanup();
    now = 0;
    rafCallback = null;
    render(<BakeOverlay targetStart={40} targetEnd={60} onConfirm={vi.fn()} />);
    advanceSeconds(1.5, 250);
    expect(needleLeft()).toBeCloseTo(fast, 5);
  });
});

describe("first-pizza bake assist", () => {
  const caption = () => document.querySelector<HTMLElement>(".bake-oven__caption")!;
  const button = () => screen.getByRole("button", { name: "取り出す！" });

  it("says 「今だよ！」 and lights 取り出す！ only while the needle is inside the window, at the usual speed", () => {
    render(<BakeOverlay targetStart={40} targetEnd={60} firstOrderAssist onConfirm={vi.fn()} />);
    advanceSeconds(1, 50); // 33% -- before the window
    expect(caption().textContent).toBe("緑のゾーンで焼き上げよう！");
    expect(caption().dataset.bakeAssist).toBe("wait");
    expect(button().className).not.toContain("cta-button--bake-now");

    advanceSeconds(0.5, 50); // 50% -- inside
    expect(needleLeft()).toBeCloseTo(50, 5); // same clock as without the assist
    expect(caption().textContent).toBe("今だよ！");
    expect(caption().dataset.bakeAssist).toBe("now");
    expect(button().className).toContain("cta-button--bake-now");

    advanceSeconds(0.5, 50); // 66% -- past the window
    expect(caption().textContent).toBe("緑のゾーンで焼き上げよう！");
    expect(button().className).not.toContain("cta-button--bake-now");
  });

  it("is off by default: the caption stays neutral and the button never glows inside the window", () => {
    render(<BakeOverlay targetStart={40} targetEnd={60} onConfirm={vi.fn()} />);
    advanceSeconds(1.5, 50);
    expect(caption().textContent).toBe("緑のゾーンで焼き上げよう！");
    expect(caption().dataset.bakeAssist).toBeUndefined();
    expect(button().className).not.toContain("cta-button--bake-now");
  });

  it("taking out during 「今だよ！」 confirms the needle's position as usual", () => {
    const onConfirm = vi.fn();
    render(<BakeOverlay targetStart={40} targetEnd={60} firstOrderAssist onConfirm={onConfirm} />);
    advanceSeconds(1.5, 50);
    fireEvent.click(button());
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onConfirm.mock.calls[0][0]).toBeCloseTo(50, 5);
  });
});

describe("BakeOverlay rAF timestamp resilience (#1026)", () => {
  function runFrameAt(timestamp: number) {
    const cb = rafCallback;
    rafCallback = null;
    act(() => {
      cb?.(timestamp);
    });
  }

  it("does not freeze the needle if a single rAF callback delivers a non-finite timestamp", () => {
    render(<BakeOverlay targetStart={40} targetEnd={60} onConfirm={vi.fn()} />);
    tick(300); // 0.3s -> 10%
    const before = needleLeft();
    expect(before).toBeGreaterThan(0);

    // Deliver a non-finite timestamp on one frame.
    runFrameAt(Number.NaN);
    expect(needleLeft()).toBeCloseTo(before, 5);

    // Subsequent normal frames must keep advancing from `before` instead of freezing at NaN.
    tick(150);
    expect(needleLeft()).toBeGreaterThan(before);
    expect(needleLeft()).toBeCloseTo(before + (0.15 / BAKE_DURATION_S) * 100, 3);
  });

  it("resyncs cleanly without freezing when rAF timestamps use an earlier clock origin than performance.now()", () => {
    render(<BakeOverlay targetStart={40} targetEnd={60} onConfirm={vi.fn()} />);
    tick(200); // now = 200ms
    const before = needleLeft();

    // Simulate WebKit rAF delivering a finite timestamp earlier than performance.now() (e.g. after resume).
    runFrameAt(100);
    expect(needleLeft()).toBeCloseTo(before, 5);

    // Next frame on the rAF timeline (100ms -> 150ms, +50ms) must advance smoothly without freezing.
    runFrameAt(150);
    expect(needleLeft()).toBeCloseTo(before + (0.05 / BAKE_DURATION_S) * 100, 3);
  });
});

