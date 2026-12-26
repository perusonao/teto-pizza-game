/**
 * Dough Shaping 2.0 (design §2, §3.6, §6): the shop-model DOUGH step, wired into PizzaStage's dough element.
 *
 * PizzaStage forwards its dough element's pointer events here while the step is active (`handlers.*` return true when they took the
 * event). This hook owns the gesture (../../logic/dough2/doughGesture.ts), applies it to the session's particle dough
 * (../../logic/dough2/doughModel.ts), draws it (the canvas + finger marks PizzaStage renders from `canvasRef` / `marksRef`), and
 * hands the game state only the downstream shapes (Q8): a round dough commits an 8-point `DoughShape` through `onCommitRound`, a
 * square pan a 16 x 16 `SquareDough` through `onCommitSquare`. Like every other PizzaStage gesture, the dough changes live under the
 * finger and is committed once at a successful pointer-up; pointer cancel, a lost capture, blur, a hidden tab, `interactive` turning
 * false and a reset token all put the dough back as it was when the finger went down.
 */
import { useCallback, useEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";
import { clientPointToDoughPercent } from "../../logic/pizzaCoordinates";
import { doughSizeProgress, type DoughShape } from "../../logic/doughShape";
import { squareCornerReach, squareDoughCoverage, type SquareDough } from "../../logic/pan/squareDough";
import { CORNER_REACH_THRESHOLD } from "../../logic/pan/squareDough";
import {
  applyHold,
  applyStroke,
  applyTap,
  buildThicknessGrid,
  cloneDough,
  computeMetrics,
  deriveDoughShape,
  deriveSquareDough,
  displayOutline,
  holdBrushRadius,
  isOnDough,
  renderHeatmap,
  restoreDough,
  thicknessGain,
  type Dough2,
  type Dough2Metrics,
  type DoughWalls,
  type Point,
  type ThicknessGrid,
} from "../../logic/dough2/doughModel";
import { IDLE_DOUGH2_GESTURE, stepDough2Gesture, type Dough2Effect, type Dough2Event, type Dough2GestureState } from "../../logic/dough2/doughGesture";
import { dough2ReadoutStore, dough2SessionCommitted, dough2SessionFor, recordDough2Outline, takeOffDoughHint } from "../../logic/dough2/dough2Session";
import { GATHER_GLOW_FADE_MS } from "../../logic/dough2/dough2Params";

/** Side of the heatmap raster (px); the browser scales it up smoothly. */
export const DOUGH2_RASTER = 128;
/** How long Q5's 「生地の上から」 stays on screen (ms). */
export const OFF_DOUGH_HINT_MS = 2600;

export interface Dough2ShapingOptions {
  /** The step is the new DOUGH step (shop model, DOUGH, stage shown). */
  enabled: boolean;
  walls: DoughWalls;
  interactive: boolean;
  committedRound: DoughShape;
  committedSquare: SquareDough | undefined;
  onCommitRound: (shape: DoughShape) => void;
  onProgressRound: (shape: DoughShape | null) => void;
  onCommitSquare: ((dough: SquareDough) => void) | undefined;
  /** Bumped by the parent when the step / round changes: a gesture in flight is discarded. */
  resetToken: number;
}

export interface Dough2Marks {
  ring: SVGCircleElement | null;
  dot: SVGCircleElement | null;
  ripple: SVGCircleElement | null;
  /** Round 3 (長押しのフィードバック): the hollow the finger presses into, and the pulse rings that keep rising from it while held. */
  press: SVGCircleElement | null;
  pulse: SVGGElement | null;
}

/** Round 3: the press hollow reaches its full depth after this much holding (ms). */
const HOLD_SINK_FULL_MS = 2500;

/** Finding c: the roundness must rise by this much during a gather before the 丸さ gauge says so. */
const ROUNDNESS_UP_MIN = 0.01;

/** Ball size above which a committed shape cannot be this session's fresh ball (Q10: an interrupted dough restarts as a ball). */
const BALL_SIZE_SLACK = 0.55;

function nowMs(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

export function useDough2Shaping(options: Dough2ShapingOptions) {
  const { enabled, walls, interactive, committedRound, committedSquare, resetToken } = options;
  const committed: object = walls === "square" && committedSquare ? committedSquare : committedRound;
  const { session, reset } = enabled ? dough2SessionFor(walls, committed) : { session: null, reset: false };
  const dough: Dough2 | null = session?.dough ?? null;

  const optionsRef = useRef(options);
  optionsRef.current = options;
  const doughRef = useRef<Dough2 | null>(dough);
  doughRef.current = dough;
  const gestureRef = useRef<Dough2GestureState>(IDLE_DOUGH2_GESTURE);
  const snapshotRef = useRef<Dough2 | null>(null);
  const rectRef = useRef<DOMRect | null>(null);
  const captureRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const marksRef = useRef<Dough2Marks>({ ring: null, dot: null, ripple: null, press: null, pulse: null });
  const drawRafRef = useRef<number | null>(null);
  const tickRafRef = useRef<number | null>(null);
  const hintTimerRef = useRef<number | null>(null);
  /** #951 round 2: the heatmap's ImageData, reused for every frame of the canvas it was made for. */
  const imageRef = useRef<ImageData | null>(null);
  const imageCanvasRef = useRef<HTMLCanvasElement | null>(null);
  /** Finding c: the thickness when the gather in progress began (its glow is what it added since), the roundness then, and when the
   *  finger lifted (the glow fades out after it). */
  /** Round 2: the last gather made the dough rounder -- the 丸さ ↑ and the status line say so until the next finger goes down. */
  const gatherUpRef = useRef(false);
  const glowRef = useRef<{ base: ThicknessGrid; roundness: number; releasedAt: number | null } | null>(null);

  // ---------------------------------------------------------------------------------------------------- drawing / read-out

  const draw = useCallback(() => {
    drawRafRef.current = null;
    const d = doughRef.current;
    if (!d) return;
    const grid = buildThicknessGrid(d);
    const metrics = computeMetrics(d, grid);
    const glow = glowRef.current;
    const glowAmount = glow ? (glow.releasedAt === null ? 1 : Math.max(0, 1 - (nowMs() - glow.releasedAt) / GATHER_GLOW_FADE_MS)) : 0;
    const canvas = canvasRef.current;
    const ctx = canvas ? safeContext(canvas) : null;
    if (ctx && canvas) {
      // #951 round 2: one ImageData per canvas, drawn into in place every frame (no new 64 KB buffers per frame)
      let image = imageRef.current;
      if (!image || imageCanvasRef.current !== canvas) {
        image = ctx.createImageData(DOUGH2_RASTER, DOUGH2_RASTER);
        imageRef.current = image;
        imageCanvasRef.current = canvas;
      }
      renderHeatmap(grid, DOUGH2_RASTER, { outline: metrics.outline, glow: glow && glowAmount > 0 ? thicknessGain(grid, glow.base) : null, glowAmount, out: image.data });
      ctx.putImageData(image, 0, 0);
    }
    const phase = gestureRef.current.phase;
    publish(d, grid, phase !== "idle" && phase !== "ignored", metrics);
    if (glow && glow.releasedAt !== null) {
      // the glow fades on its own after the lift; once gone the 丸さ gauge's "rounder" mark goes too
      if (glowAmount > 0) {
        if (typeof requestAnimationFrame === "function") drawRafRef.current = requestAnimationFrame(drawRef.current);
      } else {
        glowRef.current = null;
      }
    }
  }, []);
  const drawRef = useRef(draw);
  drawRef.current = draw;

  /** Pushes the read-out (and, mid-gesture, the live round shape that unlocks 「次へ」 under the finger). */
  function publish(d: Dough2, grid: ThicknessGrid, live: boolean, metrics: Dough2Metrics = computeMetrics(d, grid)): void {
    const glow = glowRef.current;
    dough2ReadoutStore.set({
      gathering: gestureRef.current.phase === "gathering",
      roundnessUp: glow !== null ? metrics.roundness > glow.roundness + ROUNDNESS_UP_MIN : gatherUpRef.current,
    });
    if (d.walls === "square") {
      const square = deriveSquareDough(grid);
      const reach = squareCornerReach(square);
      dough2ReadoutStore.set({
        active: true,
        square: true,
        size: metrics.size,
        roundness: metrics.roundness,
        cornersReached: reach.filter((r) => r >= CORNER_REACH_THRESHOLD).length,
        cornerReach: reach.reduce((s, r) => s + r, 0) / reach.length,
        coverage: squareDoughCoverage(square),
        holeCells: 0,
      });
    } else {
      dough2ReadoutStore.set({
        active: true,
        square: false,
        size: metrics.size,
        roundness: metrics.roundness,
        holeCells: metrics.holeCells,
      });
      if (live) optionsRef.current.onProgressRound(deriveDoughShape(metrics.outline));
    }
  }

  const scheduleDraw = useCallback(() => {
    if (drawRafRef.current !== null || typeof requestAnimationFrame !== "function") return;
    drawRafRef.current = requestAnimationFrame(draw);
  }, [draw]);

  // A new / reset session: draw it, and (Q10) if the game state still holds a bigger dough than this fresh ball -- an interrupted
  // round restored from the journal -- put the ball's own shape back so 「次へ」 follows what is on screen.
  useEffect(() => {
    if (!enabled || !dough) return;
    if (reset) {
      const grid = buildThicknessGrid(dough);
      if (walls === "square") {
        const ball = deriveSquareDough(grid);
        if (committedSquare && squareDoughCoverage(committedSquare) > squareDoughCoverage(ball) + 0.05) {
          commitSquare(ball, computeMetrics(dough, grid).outline);
        }
      } else if (doughSizeProgress(committedRound) > BALL_SIZE_SLACK) {
        commitRound(computeMetrics(dough, grid).outline);
      }
    }
    scheduleDraw();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs when the session object changes
  }, [enabled, dough]);

  useEffect(() => {
    if (!enabled) return;
    return () => {
      dough2ReadoutStore.clear();
    };
  }, [enabled]);

  useEffect(
    () => () => {
      if (drawRafRef.current !== null) cancelAnimationFrame(drawRafRef.current);
      if (tickRafRef.current !== null) cancelAnimationFrame(tickRafRef.current);
      if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
      drawRafRef.current = null;
      tickRafRef.current = null;
      hintTimerRef.current = null;
    },
    [],
  );

  // ---------------------------------------------------------------------------------------------------- effects

  function commitSquare(square: SquareDough, outline: readonly number[]): void {
    recordDough2Outline(square, displayOutline(outline, "square"));
    dough2SessionCommitted(square);
    optionsRef.current.onCommitSquare?.(square);
  }

  function commitRound(outline: readonly number[]): void {
    const shape = deriveDoughShape(outline);
    recordDough2Outline(shape, displayOutline(outline));
    dough2SessionCommitted(shape);
    optionsRef.current.onCommitRound(shape);
  }

  function commit(): void {
    const d = doughRef.current;
    if (!d) return;
    const grid = buildThicknessGrid(d);
    const metrics = computeMetrics(d, grid);
    if (d.walls === "square") {
      commitSquare(deriveSquareDough(grid), metrics.outline);
    } else {
      commitRound(metrics.outline);
      optionsRef.current.onProgressRound(null);
    }
    publish(d, grid, false, metrics);
  }

  function showOffDoughHint(): void {
    if (!takeOffDoughHint()) return;
    dough2ReadoutStore.set({ offDoughHint: true });
    if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    hintTimerRef.current = window.setTimeout(() => {
      hintTimerRef.current = null;
      dough2ReadoutStore.set({ offDoughHint: false });
    }, OFF_DOUGH_HINT_MS);
  }

  function apply(effects: readonly Dough2Effect[]): void {
    const d = doughRef.current;
    if (!d) return;
    let changed = false;
    for (const e of effects) {
      switch (e.kind) {
        case "tap":
          applyTap(d, e.at);
          changed = true;
          ripple(e.at);
          break;
        case "hold":
          applyHold(d, e.at, e.fromMs, e.toMs);
          changed = true;
          break;
        case "stroke":
          if (applyStroke(d, e.mode, e.from, e.to, e.origin) > 0) changed = true;
          break;
        case "commit":
          commit();
          break;
        case "revert":
          if (snapshotRef.current) restoreDough(d, snapshotRef.current);
          changed = true;
          break;
        case "discard":
          if (snapshotRef.current) restoreDough(d, snapshotRef.current);
          optionsRef.current.onProgressRound(null);
          glowRef.current = null;
          changed = true;
          break;
        case "offDough":
          showOffDoughHint();
          break;
      }
    }
    if (changed) scheduleDraw();
  }

  function step(event: Dough2Event): void {
    const before = gestureRef.current.phase;
    const result = stepDough2Gesture(gestureRef.current, event);
    gestureRef.current = result.state;
    const d = doughRef.current;
    if (d && before !== "gathering" && result.state.phase === "gathering") {
      // finding c: a gather begins -- remember the dough as it is, so what the gather adds can glow and the roundness it gains shows
      // (a gather that takes back its slow start's hold starts from the dough as the finger found it)
      const from = result.effects.some((e) => e.kind === "revert") && snapshotRef.current ? snapshotRef.current : d;
      const grid = buildThicknessGrid(from);
      glowRef.current = { base: grid, roundness: computeMetrics(from, grid).roundness, releasedAt: null };
    }
    apply(result.effects);
    if (event.type === "down" && gatherUpRef.current) {
      gatherUpRef.current = false;
      dough2ReadoutStore.set({ roundnessUp: false });
    }
    if (before === "gathering" && result.state.phase !== "gathering" && glowRef.current) {
      if (d && result.state.phase === "idle" && result.effects.some((e) => e.kind === "commit")) {
        gatherUpRef.current = computeMetrics(d).roundness > glowRef.current.roundness + ROUNDNESS_UP_MIN;
      }
      glowRef.current = { ...glowRef.current, releasedAt: nowMs() };
      scheduleDraw();
    }
    updateMarks();
  }

  // ---------------------------------------------------------------------------------------------------- finger marks

  function updateMarks(): void {
    const g = gestureRef.current;
    const { ring, dot, press, pulse } = marksRef.current;
    const holding = g.phase === "pressing" || g.phase === "holding";
    // round 3: while the finger is held, a hollow sinks in under it (deepening with the time held) and rings keep rising from it --
    // visible for as long as the finger stays down, even late on when the size hardly changes any more
    const held = g.phase === "holding";
    if (press) {
      press.style.opacity = held ? String(0.55 + 0.45 * Math.min(1, g.heldMs / HOLD_SINK_FULL_MS)) : "0";
      if (held) {
        press.setAttribute("cx", String(g.origin.x));
        press.setAttribute("cy", String(g.origin.y));
        press.setAttribute("r", String(holdBrushRadius(g.heldMs) * 0.75));
      }
    }
    if (pulse) {
      pulse.classList.toggle("dough2-marks__pulse--on", held);
      if (held) pulse.setAttribute("transform", `translate(${g.origin.x} ${g.origin.y})`);
    }
    if ((dough2ReadoutStore.get().holding ?? false) !== held) dough2ReadoutStore.set({ holding: held });
    if (ring) {
      ring.style.opacity = holding ? "1" : "0";
      if (holding) {
        ring.setAttribute("cx", String(g.origin.x));
        ring.setAttribute("cy", String(g.origin.y));
        ring.setAttribute("r", String(holdBrushRadius(g.phase === "holding" ? g.heldMs : 0)));
      }
    }
    const stroking = g.phase === "spreading" || g.phase === "gathering" || g.phase === "deciding" || g.phase === "sliding";
    if (dot) {
      dot.style.opacity = stroking ? "1" : "0";
      if (stroking) {
        dot.setAttribute("cx", String(g.last.x));
        dot.setAttribute("cy", String(g.last.y));
        dot.setAttribute("data-mode", g.phase);
      }
    }
  }

  function ripple(at: Point): void {
    const el = marksRef.current.ripple;
    if (!el) return;
    el.setAttribute("cx", String(at.x));
    el.setAttribute("cy", String(at.y));
    el.classList.remove("dough2-marks__ripple--on");
    void el.getBoundingClientRect(); // restart the CSS animation
    el.classList.add("dough2-marks__ripple--on");
  }

  // ---------------------------------------------------------------------------------------------------- hold ticks

  function stopTickLoop(): void {
    if (tickRafRef.current !== null) {
      cancelAnimationFrame(tickRafRef.current);
      tickRafRef.current = null;
    }
  }

  function tickLoop(): void {
    tickRafRef.current = null;
    const phase = gestureRef.current.phase;
    if (phase !== "pressing" && phase !== "holding") return;
    step({ type: "tick", t: nowMs() });
    if (typeof requestAnimationFrame === "function") tickRafRef.current = requestAnimationFrame(tickLoop);
  }

  // ---------------------------------------------------------------------------------------------------- cancel paths

  const cancel = useCallback((pointerId: number | null) => {
    const id = gestureRef.current.pointerId;
    if (id === null || (pointerId !== null && pointerId !== id)) return;
    stopTickLoop();
    step({ type: "cancel", pointerId });
    try {
      if (captureRef.current) captureRef.current.releasePointerCapture(id);
    } catch {
      // already released
    }
    captureRef.current = null;
    snapshotRef.current = null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!interactive || !enabled) cancel(null);
  }, [interactive, enabled, cancel]);

  useEffect(() => {
    cancel(null);
  }, [resetToken, cancel]);

  useEffect(() => {
    if (!enabled) return;
    const onBlur = () => cancel(null);
    const onVisibility = () => {
      if (document.visibilityState === "hidden") cancel(null);
    };
    // Window-level fallback: a release that lands elsewhere (capture refused) still ends the gesture.
    const onWindowUp = (e: PointerEvent) => {
      if (gestureRef.current.pointerId === e.pointerId) finish(e.pointerId);
    };
    const onWindowCancel = (e: PointerEvent) => cancel(e.pointerId);
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pointerup", onWindowUp);
    window.addEventListener("pointercancel", onWindowCancel);
    return () => {
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pointerup", onWindowUp);
      window.removeEventListener("pointercancel", onWindowCancel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, cancel]);

  function finish(pointerId: number): void {
    if (gestureRef.current.pointerId !== pointerId) return;
    stopTickLoop();
    const t = nowMs();
    step({ type: "tick", t });
    step({ type: "up", pointerId, t });
    try {
      captureRef.current?.releasePointerCapture(pointerId);
    } catch {
      // already released
    }
    captureRef.current = null;
    snapshotRef.current = null;
  }

  // ---------------------------------------------------------------------------------------------------- pointer handlers

  function onPointerDown(event: ReactPointerEvent<HTMLElement>): boolean {
    if (!enabled) return false;
    if (!interactive || !doughRef.current) return true;
    if (gestureRef.current.pointerId !== null) return true; // first finger wins
    const rect = event.currentTarget.getBoundingClientRect();
    if (!(rect.width > 0 && rect.height > 0)) return true;
    rectRef.current = rect;
    const point = clientPointToDoughPercent(event.clientX, event.clientY, rect);
    const onDough = isOnDough(buildThicknessGrid(doughRef.current), point);
    step({ type: "down", pointerId: event.pointerId, t: nowMs(), clientX: event.clientX, clientY: event.clientY, point, onDough });
    // a press on the dough, or one just off it that may yet turn into a gather from outside (round 2)
    if (gestureRef.current.phase !== "pressing" && gestureRef.current.phase !== "offPending") return true;
    event.preventDefault();
    if (dough2ReadoutStore.get().offDoughHint) dough2ReadoutStore.set({ offDoughHint: false });
    snapshotRef.current = cloneDough(doughRef.current);
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
      captureRef.current = event.currentTarget;
    } catch {
      captureRef.current = null; // the window-level fallback still ends the gesture
    }
    stopTickLoop();
    if (typeof requestAnimationFrame === "function") tickRafRef.current = requestAnimationFrame(tickLoop);
    return true;
  }

  function onPointerMove(event: ReactPointerEvent<HTMLElement>): boolean {
    if (!enabled) return false;
    const g = gestureRef.current;
    if (g.pointerId !== event.pointerId || !rectRef.current) return true;
    const native = event.nativeEvent as PointerEvent;
    const samples = typeof native.getCoalescedEvents === "function" ? native.getCoalescedEvents() : [];
    const points: { clientX: number; clientY: number }[] = samples.length > 0 ? samples : [{ clientX: event.clientX, clientY: event.clientY }];
    const t = nowMs();
    for (const sample of points) {
      const point = clientPointToDoughPercent(sample.clientX, sample.clientY, rectRef.current);
      step({ type: "move", pointerId: event.pointerId, t, clientX: sample.clientX, clientY: sample.clientY, point });
    }
    return true;
  }

  function onPointerUp(event: ReactPointerEvent<HTMLElement>): boolean {
    if (!enabled) return false;
    finish(event.pointerId);
    return true;
  }

  function onPointerCancel(event: ReactPointerEvent<HTMLElement>): boolean {
    if (!enabled) return false;
    cancel(event.pointerId);
    return true;
  }

  return {
    enabled,
    canvasRef,
    marksRef,
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel },
    cancel,
  };
}

function safeContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D | null {
  try {
    return canvas.getContext("2d");
  } catch {
    return null;
  }
}

