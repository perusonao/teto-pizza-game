import "@testing-library/jest-dom/vitest";
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createIdealDoughShape } from "../logic/doughShape";
import { SnapshotCache, snapshotLayer, type LayerSnapshot } from "./layerSnapshot";
import { SauceHeatmapCanvas } from "./SauceHeatmapCanvas";
import { OverflowMarkerCanvas } from "./OverflowMarkerCanvas";

/**
 * #951 round 2: a cut piece's sauce / cheese layer is drawn ONCE on a throw-away canvas, checked, and shown as an <img> shared by every piece --
 * never as a live canvas of its own (a canvas that keeps its pixels but is not composited could not be caught by reading it back).
 * The fake 2D context models a browser that may silently drop a canvas's pixels (`losing`).
 */
let losing = false;
let contexts = 0;
const painted = new WeakMap<HTMLCanvasElement, boolean>();
function fakeCtx(canvas: HTMLCanvasElement) {
  const paint = () => {
    if (!losing) painted.set(canvas, true);
  };
  return {
    canvas,
    imageSmoothingEnabled: true,
    imageSmoothingQuality: "high",
    createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
    putImageData: paint,
    clearRect: () => painted.set(canvas, false),
    drawImage: paint,
    getImageData: (_x: number, _y: number, w: number, h: number) => {
      const data = new Uint8ClampedArray(Math.max(1, w * h) * 4);
      if (painted.get(canvas)) data[3] = 255;
      return { data };
    },
    save: () => {},
    restore: () => {},
    beginPath: () => {},
    arc: paint,
    fill: () => {},
  };
}

const yes = () => true;
const no = () => false;

beforeEach(() => {
  losing = false;
  contexts = 0;
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (this: HTMLCanvasElement) {
    contexts += 1;
    return fakeCtx(this) as unknown as CanvasRenderingContext2D;
  } as unknown as typeof HTMLCanvasElement.prototype.getContext);
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:image/png;base64,AAAA");
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("#951 round 2: snapshotLayer", () => {
  it("a drawn layer becomes a PNG image; an empty layer is 'empty'; the throw-away canvas gives its memory back", () => {
    const made: HTMLCanvasElement[] = [];
    const shot = snapshotLayer(20, 20, (ctx, canvas) => {
      made.push(canvas);
      ctx.fillRect?.(0, 0, 1, 1);
      ctx.drawImage(canvas, 0, 0);
      return true;
    }, yes);
    expect(shot).toEqual({ kind: "image", url: "data:image/png;base64,AAAA" });
    expect(made[0].width).toBe(0);
    expect(snapshotLayer(20, 20, () => false, yes)).toEqual({ kind: "empty" });
  });

  it("a canvas that drops its pixels is drawn once more; dropped again, the layer has 'failed' (the caller shows its fallback)", () => {
    losing = true;
    let draws = 0;
    const draw = (ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) => {
      draws += 1;
      ctx.drawImage(canvas, 0, 0);
      return true;
    };
    expect(snapshotLayer(20, 20, draw, yes)).toEqual({ kind: "failed" });
    expect(draws).toBe(2);
  });

  it("no 2D context: 'failed' when the app-start probe had one (memory), 'unsupported' when there is no 2D at all (a test DOM)", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    expect(snapshotLayer(20, 20, yes, yes)).toEqual({ kind: "failed" });
    expect(snapshotLayer(20, 20, yes, no)).toEqual({ kind: "unsupported" });
  });

  it("the cache shares one picture per layer and inputs, and never keeps a failure", () => {
    const cache = new SnapshotCache<object>();
    const layer = {};
    let made = 0;
    const make = (kind: LayerSnapshot["kind"]) => () => {
      made += 1;
      return kind === "image" ? ({ kind, url: `u${made}` } as LayerSnapshot) : ({ kind } as LayerSnapshot);
    };
    const a = cache.get(layer, ["#f00", 1], make("image"));
    expect(cache.get(layer, ["#f00", 1], make("image"))).toBe(a);
    expect(made).toBe(1);
    expect(cache.get(layer, ["#0f0", 1], make("image"))).not.toBe(a);
    expect(made).toBe(2);
    cache.get(layer, ["x"], make("failed"));
    cache.get(layer, ["x"], make("failed"));
    expect(made).toBe(4); // a failure is tried again next time
  });
});

describe("#951 round 2: the sauce components in a cut piece", () => {
  const deposits = [
    { x: 50, y: 50, amount: 1 },
    { x: 40, y: 45, amount: 1 },
  ];
  const shape = createIdealDoughShape();

  it("six pieces of the same layer: one throw-away canvas, six <img> of the same picture, no live canvas", () => {
    const { container } = render(
      <>
        {Array.from({ length: 6 }, (_, i) => (
          <SauceHeatmapCanvas key={i} deposits={deposits} doughShape={shape} color="#c73b2e" className="probe" snapshot />
        ))}
      </>,
    );
    expect(container.querySelectorAll("canvas")).toHaveLength(0);
    const imgs = [...container.querySelectorAll<HTMLImageElement>('img.probe[data-layer-snapshot="true"]')];
    expect(imgs).toHaveLength(6);
    expect(new Set(imgs.map((i) => i.getAttribute("src")))).toEqual(new Set(["data:image/png;base64,AAAA"]));
    // the picture's own canvas and its 64x64 staging canvas, once for all six pieces
    expect(contexts).toBeLessThanOrEqual(3);
  });

  it("a picture that cannot be made shows the sauce as dots (never an invisible layer)", () => {
    losing = true;
    const { container } = render(<SauceHeatmapCanvas deposits={[...deposits]} doughShape={shape} color="#c73b2e" className="probe" snapshot />);
    expect(container.querySelector("img.probe")).toBeNull();
    expect(container.querySelector("canvas")).toBeNull();
    expect(container.querySelector(".probe")).not.toBeNull(); // the existing dots fallback, same class
  });

  it("overflow markers: no marker, no element; markers, a picture", () => {
    const inside = render(<OverflowMarkerCanvas deposits={[...deposits]} doughShape={shape} color="#c73b2e" className="probe-o" snapshot />);
    expect(inside.container.querySelector(".probe-o")).toBeNull();
    cleanup();
    const outside = render(<OverflowMarkerCanvas deposits={[{ x: 99, y: 50, amount: 1 }]} doughShape={shape} color="#c73b2e" className="probe-o" snapshot />);
    expect(outside.container.querySelector('img.probe-o[data-layer-snapshot="true"]')).not.toBeNull();
  });
});
