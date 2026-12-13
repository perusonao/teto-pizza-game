import { textureYuzuKosho } from "./yuzuKoshoTexture";
import { useEffect, useMemo, useRef } from "react";
import type { SauceDepositLike } from "../logic/sauceField";
import { alphaPlaneOf, dimWhereOverlapping, overlapAlphaFactorFor, SAUCE_DISPLAY_GRID } from "../logic/sauceDisplay";
import { buildPanSauceDisplayPixels } from "../logic/pan/sauceSurface";
import type { PanShape } from "../logic/pan/panShape";
import type { DoughShape } from "../logic/doughShape";
import { SauceDotsFallback } from "./SauceCanvasFallback";
import { overlapFallbackOf, platformSupports2d, useCanvasFailure, useStagingSurface } from "./sauceCanvasSupport";
import { useCanvasKeeper } from "./canvasKeeper";
import { SnapshotCache, SnapshotImage, blitRaster, snapshotLayer } from "./layerSnapshot";

/** Internal pixel resolution of the rasterized heatmap -- purely a rendering detail (the
 *  browser's own image upscaler stretches this to whatever CSS size the caller's `className`
 *  gives the canvas), independent of the 16x16 metrics grid (`SAUCE_FIELD_SIZE`) and of the 64x64
 *  display density (`SAUCE_DISPLAY_GRID`) it is drawn from.
 *  Kept as one shared constant so PizzaStage's live gesture heatmap and every static Reference
 *  view rasterize at the same fidelity. */
const HEATMAP_CANVAS_PX = 200;

export interface SauceHeatmapCanvasProps {
  /** Deposits to render -- PizzaStage passes the live gesture's accumulated deposits;
   *  Reference views pass a fixed, deterministic deposit list (see
   *  `../data/referencePizza.ts`'s `buildIdealSauceFixture`) so the same pipeline renders a
   *  stable target instead of PizzaStage's own in-progress paint. */
  deposits: readonly SauceDepositLike[];
  /** Boundary the deposits are weighted/clipped against -- PizzaStage passes the player's own
   *  live (possibly hand-stretched) `pizza.doughShape`; Reference views pass the ideal circular
   *  shape (`createIdealDoughShape`, ../logic/doughShape.ts) so a recipe's target sauce always
   *  renders against the same round target the dough itself is shown at. */
  doughShape: DoughShape;
  /** Sauce ingredient's own swatch color (hex) -- the same value every other sauce-adjacent UI
   *  (tray chip, flat legacy layer, paint trail) reads from `ingredients.ts`. */
  color: string;
  className?: string;
  /**
   * Layered painting (Owner Decision on PR #494): every deposit of the layers BELOW this one. Where this layer overlaps them its
   * opacity is dimmed (about x0.7) so the sauce underneath shows through; elsewhere, and when absent or empty (a one-sauce pizza, the
   * bottom layer, every Reference view), the raster is untouched.
   */
  underDeposits?: readonly SauceDepositLike[];
  /** The sauce kind that laid this layer; only picks the overlap factor (olive oil is dimmed harder, #519). Absent = the generic factor. */
  ingredientId?: string;
  /** D2-a2 (#537): the pan the sauce lies on. `"square"` masks to the pan (not `doughShape`); absent / `"round"` is the round pizza, unchanged. */
  pan?: PanShape;
  /**
   * #951 round 2: a cut piece's copy. Drawn once on a throw-away canvas and shown as an <img> (shared by every piece of the layer), never as a
   * live canvas of its own -- see ./layerSnapshot.tsx. Absent: the live canvas, as always.
   */
  snapshot?: boolean;
}

/** #951 round 2: one picture per sauce layer, shared by the cut pieces (keyed on the layer's own deposit list). */
const heatmapSnapshots = new SnapshotCache<readonly SauceDepositLike[]>();

/**
 * Issue #167 PR-B (Reference Truth): the shared sauce-to-pixels renderer. Extracted from
 * PizzaStage's own live gesture heatmap effect (originally buildSauceField -> smoothSauceFieldForDisplay ->
 * sauceFieldToRgbaPixels, ../logic/sauceField.ts; now ../logic/sauceDisplay.ts, Issue #475 Slice 1) so the static Reference views
 * (ReferenceThumbnail/ReferencePreview/PlayerReferencePreview) render the *same* sauce visual
 * truth -- real painted-coverage pixels, not each hand-rolling an unrelated flat scaled circle
 * whose opacity/size only loosely gestured at "how much sauce". Deliberately excludes
 * PizzaStage's own overflow-marker dots (an interactive, in-progress-painting-mistake signal
 * with no meaning for a static target that is correct by construction) -- PizzaStage layers
 * those separately, on top of this component, unchanged.
 *
 * Never reads or writes canonical game/scoring state: this is purely `deposits` -> pixels, the
 * same one-way data flow `computeSauceMetrics` (../logic/sauceField.ts) already uses for
 * scoring, just rasterized instead of aggregated.
 */
export function SauceHeatmapCanvas({ deposits, doughShape, color, className, underDeposits, ingredientId, pan = "round", snapshot = false }: SauceHeatmapCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // "How much sauce is already under this layer": colour-independent, so it is computed once per (under, dough shape) and not on every
  // tick of the stroke in progress (which only changes `deposits`).
  const underAlpha = useMemo(
    () => (underDeposits && underDeposits.length > 0 ? alphaPlaneOf(buildPanSauceDisplayPixels(pan, underDeposits, doughShape, "#000000")) : null),
    [underDeposits, doughShape, pan],
  );

  // A browser that refuses a 2D context after giving others one (canvas memory budget), or a draw that throws, must not leave this layer
  // invisible -- and an exception out of an effect must not unmount the app. Either shows the layer's deposits as dots instead (sticky).
  const [failed, markFailed] = useCanvasFailure();
  const stagingOf = useStagingSurface(); // this canvas's own 64x64 staging surface (never shared, see sauceCanvasSupport.ts)
  // #951: give the canvas back on unmount, draw it again when its context is restored / the page returns, and check a draw really showed
  const { redrawToken, afterDraw, blank } = useCanvasKeeper(canvasRef, HEATMAP_CANVAS_PX, HEATMAP_CANVAS_PX);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      // a platform with no 2D support at all (a test DOM) draws nothing, as it always has; only a refusal after a working probe is a failure
      if (deposits.length > 0 && platformSupports2d()) markFailed();
      return;
    }

    try {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (deposits.length === 0) return afterDraw(false);

      // Issue #475 Slice 1: the display density is built straight from the deposits (radially symmetric
      // splats on a 64x64 grid, ../logic/sauceDisplay.ts) instead of from the 16x16 metrics field, whose
      // square support showed as a staircase edge. Scoring still reads the 16x16 field, untouched.
      const pixels = buildPanSauceDisplayPixels(pan, deposits, doughShape, color);
      if (ingredientId === "yuzu-kosho") textureYuzuKosho(pixels);
      if (!pixels.some((value, index) => index % 4 === 3 && value > 0)) return afterDraw(false);
      if (underAlpha) dimWhereOverlapping(pixels, underAlpha, overlapAlphaFactorFor(ingredientId));

      const staging = stagingOf();
      if (!staging) {
        // the 64x64 staging canvas is refused too (same exhaustion): the layer cannot be drawn, so it is shown as dots, not left blank
        if (platformSupports2d()) markFailed();
        return;
      }
      staging.image.data.set(pixels);
      staging.ctx.putImageData(staging.image, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(
        staging.canvas,
        0,
        0,
        SAUCE_DISPLAY_GRID,
        SAUCE_DISPLAY_GRID,
        0,
        0,
        canvas.width,
        canvas.height,
      );
      afterDraw(true);
    } catch {
      markFailed();
    }
  }, [deposits, doughShape, pan, color, underAlpha, ingredientId, markFailed, stagingOf, redrawToken, afterDraw]);

  // #951 round 2: a cut piece's copy is a picture, not a live canvas (the effect above finds no canvas and draws nothing)
  const picture = useMemo(
    () =>
      snapshot
        ? heatmapSnapshots.get(deposits, [doughShape, pan, color, underDeposits, ingredientId], () =>
            snapshotLayer(HEATMAP_CANVAS_PX, HEATMAP_CANVAS_PX, (ctx, canvas) => {
              if (deposits.length === 0) return false;
              const pixels = buildPanSauceDisplayPixels(pan, deposits, doughShape, color);
              if (ingredientId === "yuzu-kosho") textureYuzuKosho(pixels);
              if (!pixels.some((value, index) => index % 4 === 3 && value > 0)) return false;
              if (underAlpha) dimWhereOverlapping(pixels, underAlpha, overlapAlphaFactorFor(ingredientId));
              blitRaster(ctx, canvas, pixels, SAUCE_DISPLAY_GRID);
              return true;
            }, platformSupports2d),
          )
        : null,
    [snapshot, deposits, doughShape, pan, color, underDeposits, underAlpha, ingredientId],
  );
  if (picture && picture.kind !== "failed") return <SnapshotImage snapshot={picture} className={className} />;

  if (failed || blank || picture?.kind === "failed") return <SauceDotsFallback runs={[{ deposits, color, overlap: overlapFallbackOf(ingredientId, underDeposits) }]} className={className} />;
  return (
    <canvas
      ref={canvasRef}
      className={className}
      width={HEATMAP_CANVAS_PX}
      height={HEATMAP_CANVAS_PX}
      aria-hidden="true"
    />
  );
}
