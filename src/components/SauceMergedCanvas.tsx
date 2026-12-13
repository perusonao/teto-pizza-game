import { textureYuzuKosho } from "./yuzuKoshoTexture";
import { useEffect, useMemo, useRef } from "react";
import type { DoughShape } from "../logic/doughShape";
import {
  alphaPlaneOf,
  bakeOilHex,
  bakeOliveOilLook,
  compositeOver,
  dimWhereOverlapping,
  overlapAlphaFactorFor,
  SAUCE_DISPLAY_GRID,
} from "../logic/sauceDisplay";
import type { SauceDepositLike } from "../logic/sauceField";
import { buildPanSauceDisplayPixels, insidePanSauceFraction } from "../logic/pan/sauceSurface";
import type { PanShape } from "../logic/pan/panShape";
import type { SauceLayer } from "../state/sauceLayers";
import { SauceDotsFallback } from "./SauceCanvasFallback";
import { overlapFallbackOf, platformSupports2d, useCanvasFailure, useStagingSurface } from "./sauceCanvasSupport";
import { useCanvasKeeper } from "./canvasKeeper";
import { SnapshotCache, SnapshotImage, blitRaster, snapshotLayer } from "./layerSnapshot";

/**
 * Codex P2 on PR #494 (canvas budget): the OLDEST sauce runs of a long pizza are flattened into shared canvases instead of one canvas
 * pair per run. Each run's raster is built exactly as its own canvas would build it (its own colour, its overlap dimming against
 * everything under it), then the runs are stacked in order with the same source-over blend the browser applies between canvases -- so the
 * chronological look and the overlap dimming are kept; the only difference from separate canvases is that the CSS blur is applied once to
 * the flattened result instead of to each run.
 */
const MERGED_CANVAS_PX = 200;

interface RunRaster {
  shape: DoughShape;
  pan: PanShape;
  color: string;
  plain: Uint8ClampedArray;
  baked: Uint8ClampedArray | null;
}
// a run's raster is a pure function of the run (its deposits, what lies under it), the dough shape and its colour, so it is built once
// per run object -- and runs are stable objects across commits (see `sauceRunsOf`)
const rasterOfRun = new WeakMap<SauceLayer, RunRaster>();

function runRaster(run: SauceLayer, shape: DoughShape, pan: PanShape, color: string, baked: boolean): Uint8ClampedArray {
  let entry = rasterOfRun.get(run);
  if (!entry || entry.shape !== shape || entry.pan !== pan || entry.color !== color) {
    const plain = buildPanSauceDisplayPixels(pan, run.deposits, shape, color);
    if (run.ingredientId === "yuzu-kosho") textureYuzuKosho(plain);
    if (run.under.length > 0) dimWhereOverlapping(plain, alphaPlaneOf(buildPanSauceDisplayPixels(pan, run.under, shape, "#000000")), overlapAlphaFactorFor(run.ingredientId));
    entry = { shape, pan, color, plain, baked: null };
    rasterOfRun.set(run, entry);
  }
  if (!baked) return entry.plain;
  if (!entry.baked) {
    entry.baked = new Uint8ClampedArray(entry.plain);
    bakeOliveOilLook(entry.baked);
  }
  return entry.baked;
}

interface MergedProps {
  runs: readonly SauceLayer[];
  doughShape: DoughShape;
  colorOf: (ingredientId: string) => string;
  /** the group mixes oil with other sauces: its oil runs get the oil colour look baked into their pixels */
  bakedOil?: boolean;
  className?: string;
  /** D2-a2 (#537): the pan the runs lie on. `"square"` masks to the pan; absent / `"round"` is the round pizza, unchanged. */
  pan?: PanShape;
  /** #951 round 2: a cut piece's copy -- a shared picture, not a live canvas (see ./layerSnapshot.tsx). */
  snapshot?: boolean;
}

/** #951 round 2: one picture per merged group, shared by the cut pieces (keyed on the group's last run; the group only grows at its end). */
const mergedSnapshots = new SnapshotCache<SauceLayer>();
const mergedOverflowSnapshots = new SnapshotCache<SauceLayer>();

/** The overflow dots of a group's runs onto `ctx`; true when any was drawn. */
function drawOverflowDots(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, runs: readonly SauceLayer[], doughShape: DoughShape, pan: PanShape, colorOf: (id: string) => string, bakedOil: boolean): boolean {
  let drew = false;
  for (const run of runs) {
    for (const deposit of run.deposits) {
      const overflowFraction = 1 - insidePanSauceFraction(pan, doughShape, deposit.x, deposit.y);
      if (overflowFraction <= 0) continue;
      drew = true;
      ctx.save();
      ctx.globalAlpha = 0.55 * overflowFraction;
      ctx.fillStyle = bakedOil && run.ingredientId === "olive-oil" ? bakeOilHex(colorOf(run.ingredientId)) : colorOf(run.ingredientId);
      ctx.beginPath();
      ctx.arc((deposit.x / 100) * canvas.width, (deposit.y / 100) * canvas.height, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  return drew;
}

export function SauceMergedHeatmapCanvas({ runs, doughShape, colorOf, bakedOil = false, className, pan = "round", snapshot = false }: MergedProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // the stack built so far: when the group only grew at its end (a newer run aged into it) just the new runs are stacked -- but never across
  // a change of `bakedOil` (an oil-only group that became mixed): its oil runs were stacked as plain pixels and must be rebuilt
  const stacked = useRef<{ runs: readonly SauceLayer[]; shape: DoughShape; pan: PanShape; bakedOil: boolean; pixels: Uint8ClampedArray } | null>(null);
  const [failed, markFailed] = useCanvasFailure();
  const stagingOf = useStagingSurface(); // this canvas's own 64x64 staging surface (never shared, see sauceCanvasSupport.ts)
  // #951: see SauceHeatmapCanvas
  const { redrawToken, afterDraw, blank } = useCanvasKeeper(canvasRef, MERGED_CANVAS_PX, MERGED_CANVAS_PX);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      if (runs.length > 0 && platformSupports2d()) markFailed();
      return;
    }
    try {
      const previous = stacked.current;
      const grewAtEnd =
        previous !== null && previous.shape === doughShape && previous.pan === pan && previous.bakedOil === bakedOil && previous.runs.length <= runs.length && previous.runs.every((run, i) => run === runs[i]);
      const from = grewAtEnd ? previous.runs.length : 0;
      let pixels: Uint8ClampedArray;
      if (grewAtEnd && from === runs.length) pixels = previous.pixels;
      else {
        pixels = grewAtEnd ? new Uint8ClampedArray(previous.pixels) : new Uint8ClampedArray(SAUCE_DISPLAY_GRID * SAUCE_DISPLAY_GRID * 4);
        for (let i = from; i < runs.length; i += 1) {
          const run = runs[i];
          compositeOver(pixels, runRaster(run, doughShape, pan, colorOf(run.ingredientId), bakedOil && run.ingredientId === "olive-oil"));
        }
      }
      stacked.current = { runs: [...runs], shape: doughShape, pan, bakedOil, pixels };

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const staging = stagingOf();
      if (!staging) {
        if (platformSupports2d()) markFailed();
        return;
      }
      staging.image.data.set(pixels);
      staging.ctx.putImageData(staging.image, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(staging.canvas, 0, 0, SAUCE_DISPLAY_GRID, SAUCE_DISPLAY_GRID, 0, 0, canvas.width, canvas.height);
      afterDraw(pixels.some((value, index) => index % 4 === 3 && value > 0));
    } catch {
      markFailed();
    }
    // `runs` is a new array on every render of the parent; the group only really changes in its length or its last run
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runs.length, runs[runs.length - 1], doughShape, pan, bakedOil, redrawToken]);

  // #951 round 2: a cut piece's copy is a picture of the whole group, built once
  const last = runs[runs.length - 1];
  const picture = useMemo(
    () =>
      snapshot && last
        ? mergedSnapshots.get(last, [runs.length, doughShape, pan, bakedOil], () =>
            snapshotLayer(MERGED_CANVAS_PX, MERGED_CANVAS_PX, (ctx, canvas) => {
              const pixels = new Uint8ClampedArray(SAUCE_DISPLAY_GRID * SAUCE_DISPLAY_GRID * 4);
              for (const run of runs) compositeOver(pixels, runRaster(run, doughShape, pan, colorOf(run.ingredientId), bakedOil && run.ingredientId === "olive-oil"));
              if (!pixels.some((value, index) => index % 4 === 3 && value > 0)) return false;
              blitRaster(ctx, canvas, pixels, SAUCE_DISPLAY_GRID);
              return true;
            }, platformSupports2d),
          )
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [snapshot, runs.length, last, doughShape, pan, bakedOil],
  );
  if (picture && picture.kind !== "failed") return <SnapshotImage snapshot={picture} className={className} />;

  if (failed || blank || picture?.kind === "failed") {
    return <SauceDotsFallback runs={runs.map((run) => ({ deposits: run.deposits, overlap: overlapFallbackOf(run.ingredientId, run.under), color: bakedOil && run.ingredientId === "olive-oil" ? bakeOilHex(colorOf(run.ingredientId)) : colorOf(run.ingredientId) }))} className={className} />;
  }
  return <canvas ref={canvasRef} className={className} width={MERGED_CANVAS_PX} height={MERGED_CANVAS_PX} aria-hidden="true" />;
}

/**
 * The overflow markers of a flattened group: every run's dots, in order, in the run's own colour, on one canvas. In a group that mixes oil with
 * other sauce the canvas is a plain one (no oil CSS filter), so the oil dots are drawn in the oil-look colour -- the same transform the group's
 * heatmap bakes into the oil pixels -- instead of the raw pale swatch, which would lose its contrast.
 */
export function SauceMergedOverflowCanvas({ runs, doughShape, colorOf, bakedOil = false, className, pan = "round", snapshot = false }: MergedProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [failed, markFailed] = useCanvasFailure();
  // #951: see SauceHeatmapCanvas
  const { redrawToken, afterDraw, blank } = useCanvasKeeper(canvasRef, MERGED_CANVAS_PX, MERGED_CANVAS_PX);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      if (platformSupports2d() && runs.some((run) => run.deposits.some((d) => insidePanSauceFraction(pan, doughShape, d.x, d.y) < 1))) markFailed();
      return;
    }
    try {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      afterDraw(drawOverflowDots(ctx, canvas, runs, doughShape, pan, colorOf, bakedOil));
    } catch {
      markFailed();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runs.length, runs[runs.length - 1], doughShape, pan, bakedOil, redrawToken]);

  // #951 round 2: a cut piece's copy is a picture, built once per group
  const lastRun = runs[runs.length - 1];
  const picture = useMemo(
    () =>
      snapshot && lastRun
        ? mergedOverflowSnapshots.get(lastRun, [runs.length, doughShape, pan, bakedOil], () =>
            snapshotLayer(MERGED_CANVAS_PX, MERGED_CANVAS_PX, (ctx, canvas) => drawOverflowDots(ctx, canvas, runs, doughShape, pan, colorOf, bakedOil), platformSupports2d),
          )
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [snapshot, runs.length, lastRun, doughShape, pan, bakedOil],
  );
  if (picture && picture.kind !== "failed") return <SnapshotImage snapshot={picture} className={className} />;

  if (failed || blank || picture?.kind === "failed") {
    // The heatmap weights deposits by their inside-dough fraction, so sauce spent outside the dough is visible ONLY as these markers:
    // keep them as dots (off-dough deposits only) instead of dropping them when just this canvas fails (Codex P2 on PR #494).
    const outsideRuns = runs
      .map((run) => ({
        deposits: run.deposits.filter((d) => insidePanSauceFraction(pan, doughShape, d.x, d.y) < 1),
        color: bakedOil && run.ingredientId === "olive-oil" ? bakeOilHex(colorOf(run.ingredientId)) : colorOf(run.ingredientId),
        // the healthy canvas draws a 6px (3%) marker at 0.55 x the missed fraction, not a full-deposit dot
        marker: { sizePct: 3, opacityOf: (d: SauceDepositLike) => 0.55 * (1 - insidePanSauceFraction(pan, doughShape, d.x, d.y)) },
      }))
      .filter((run) => run.deposits.length > 0);
    return <SauceDotsFallback runs={outsideRuns} className={className} />;
  }
  return <canvas ref={canvasRef} className={className} width={MERGED_CANVAS_PX} height={MERGED_CANVAS_PX} aria-hidden="true" />;
}
