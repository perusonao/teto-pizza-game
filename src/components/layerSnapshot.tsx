import type { CSSProperties } from "react";

/**
 * #951 round 2 (Android, PR #953 Preview: on RESULT 4 of 6 pieces lost their sauce AND cheese, and the round-1 canvas keeper never saw it --
 * its read-back found the pixels still there). A canvas that holds its pixels but is not composited on screen cannot be caught by reading
 * it back; a cut pizza had dozens of such canvases (one copy of every sauce / cheese canvas per piece). Basil -- plain DOM -- never went
 * missing. So the cut pieces no longer draw their copies on canvases at all: each layer is drawn ONCE on a throw-away canvas, checked,
 * turned into a PNG data URL and shown in every piece as an ordinary <img> (the same kind of content as basil). The throw-away canvas gives
 * its memory back at once, and the same layer's image is shared by every piece (cached on the layer's own data object).
 *
 * This is not the "draw the whole pizza once and clip it" redesign (#951 plan 4, the Owner's call): every piece still draws each layer itself,
 * at the same place, with the same classes and CSS -- only as an image instead of a live canvas.
 */

export type LayerSnapshot =
  /** nothing to draw (an empty layer): render nothing */
  | { readonly kind: "empty" }
  /** the layer's picture */
  | { readonly kind: "image"; readonly url: string }
  /** a browser with no 2D at all (a test DOM): render the element without a picture, as the canvas path always has */
  | { readonly kind: "unsupported" }
  /** the throw-away canvas was refused or came out blank: the caller shows its existing fallback */
  | { readonly kind: "failed" };

const EMPTY: LayerSnapshot = { kind: "empty" };
const UNSUPPORTED: LayerSnapshot = { kind: "unsupported" };
const FAILED: LayerSnapshot = { kind: "failed" };

/**
 * Draws a layer on a throw-away `width` x `height` canvas and returns it as an image. `draw` returns whether it put anything on the canvas.
 * A drawn canvas that reads back blank (its pixels dropped) is drawn once more before it counts as failed. `supports2d` is the caller's
 * app-start 2D probe: a refused context then is a failure (memory), not "no 2D at all" (passed in, so this module imports nothing of the
 * canvas components and stays out of their import cycle).
 */
export function snapshotLayer(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) => boolean,
  supports2d: () => boolean,
  /** the class of the layer the picture stands for, put on the throw-away canvas too (it is that layer's canvas, briefly) */
  className?: string,
): LayerSnapshot {
  if (typeof document === "undefined") return UNSUPPORTED;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const canvas = document.createElement("canvas");
    if (className) canvas.className = className;
    canvas.width = width;
    canvas.height = height;
    try {
      const ctx = canvas.getContext("2d");
      if (!ctx) return supports2d() ? FAILED : UNSUPPORTED;
      if (!draw(ctx, canvas)) return EMPTY;
      if (!holdsPixels(ctx, width, height)) continue;
      const url = canvas.toDataURL("image/png");
      if (!url.startsWith("data:image/png")) return FAILED;
      return { kind: "image", url };
    } catch {
      return supports2d() ? FAILED : UNSUPPORTED;
    } finally {
      canvas.width = 0;
      canvas.height = 0;
    }
  }
  return FAILED;
}

function holdsPixels(ctx: CanvasRenderingContext2D, width: number, height: number): boolean {
  const data = ctx.getImageData(0, 0, width, height).data;
  for (let i = 3; i < data.length; i += 4) if (data[i] > 0) return true;
  return false;
}

/**
 * A per-layer cache: the pieces of a cut pizza share one snapshot per layer. Keyed on the layer's own data object (its deposits / runs / cheese
 * image -- the very objects the pieces pass), then on the few other inputs that change the picture, compared by identity / value.
 */
export class SnapshotCache<K extends object> {
  private readonly entries = new WeakMap<K, { inputs: readonly unknown[]; snapshot: LayerSnapshot }[]>();

  get(key: K, inputs: readonly unknown[], make: () => LayerSnapshot): LayerSnapshot {
    let list = this.entries.get(key);
    if (!list) {
      list = [];
      this.entries.set(key, list);
    }
    const hit = list.find((e) => e.inputs.length === inputs.length && e.inputs.every((v, i) => Object.is(v, inputs[i])));
    if (hit) return hit.snapshot;
    const snapshot = make();
    // a failure is not remembered: the next render may try again (memory may have been freed meanwhile)
    if (snapshot.kind !== "failed") {
      list.push({ inputs, snapshot });
      if (list.length > 8) list.shift();
    }
    return snapshot;
  }
}

/** The <img> a snapshot is shown as: the same class (so every CSS rule for the canvas applies), no pointer events, not draggable. */
export function SnapshotImage({ snapshot, className, style }: { snapshot: LayerSnapshot; className?: string; style?: CSSProperties }) {
  if (snapshot.kind === "empty" || snapshot.kind === "failed") return null;
  return (
    <img
      className={className}
      style={style}
      src={snapshot.kind === "image" ? snapshot.url : undefined}
      alt=""
      aria-hidden="true"
      draggable={false}
      data-layer-snapshot="true"
    />
  );
}

/** Draws a 64x64 (SAUCE_DISPLAY_GRID) RGBA raster onto `ctx`'s canvas, scaled up smoothly -- as the live sauce canvases do via their staging surface. */
export function blitRaster(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, pixels: Uint8ClampedArray, grid: number): void {
  const staging = document.createElement("canvas");
  staging.width = grid;
  staging.height = grid;
  try {
    const sctx = staging.getContext("2d");
    if (!sctx) throw new Error("no 2d context for the staging canvas");
    const image = sctx.createImageData(grid, grid);
    image.data.set(pixels);
    sctx.putImageData(image, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(staging, 0, 0, grid, grid, 0, 0, canvas.width, canvas.height);
  } finally {
    staging.width = 0;
    staging.height = 0;
  }
}
