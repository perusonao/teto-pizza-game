import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import "./doughLab.css";
import {
  COMPLETE_SIZE,
  HOLD_START_MS,
  LAB_CENTER,
  MOVE_SLOP_PX,
  RAMP_THICK,
  RAMP_THIN,
  TAP_BRUSH_RADIUS,
  TARGET_RADIUS,
  THIN_WARN,
} from "./doughLabParams";
import {
  applyHold,
  applyStroke,
  applyTap,
  buildThicknessGrid,
  computeMetrics,
  createBall,
  holdBrushRadius,
  isOnDough,
  renderHeatmap,
  type LabDough,
  type LabMetrics,
  type LabPoint,
  type ThicknessGrid,
} from "./doughLabModel";

/**
 * Dough Lab (生地作りの見直し 試作, docs/design/TETO_DOUGH-SHAPING-2.0_DESIGN.md §8): a DEV / Preview-only page, opened with
 * `?dev=dough` (src/main.tsx, the same static env gate as `?dev=postlayer`: a production build drops it). It replaces <App />,
 * never loads or writes the save, and no in-game link leads here. Press / spread / thickness heatmap / target ring / live
 * roundness only -- tearing is design-only. Query: `warn=1` adds the thin-spot warning tint (design §6.4).
 */
export const DOUGH_LAB_MARK = "dough-lab-v1";

const RASTER = 160;

type Phase = "idle" | "pressing" | "holding" | "stroking";

interface Gesture {
  phase: Phase;
  pointerId: number | null;
  downAt: number;
  downClientX: number;
  downClientY: number;
  origin: LabPoint;
  last: LabPoint;
  heldMs: number;
}

const IDLE: Gesture = {
  phase: "idle",
  pointerId: null,
  downAt: 0,
  downClientX: 0,
  downClientY: 0,
  origin: { x: LAB_CENTER, y: LAB_CENTER },
  last: { x: LAB_CENTER, y: LAB_CENTER },
  heldMs: 0,
};

function parseDoughLab(search: string): { warn: boolean } {
  return { warn: new URLSearchParams(search).get("warn") === "1" };
}

function roundnessWord(r: number): string {
  if (r >= 0.9) return "まんまる";
  if (r >= 0.75) return "まるい";
  if (r >= 0.55) return "少しいびつ";
  return "いびつ";
}

function hintFor(m: LabMetrics, ops: { press: number; stroke: number }): string {
  if (m.size >= COMPLETE_SIZE) return m.roundness >= 0.75 ? "いい大きさ！ 丸く整っているね" : "大きさOK。へこんだ所を外へなでて丸く";
  if (ops.press + ops.stroke === 0) return "まんなかを押してつぶそう（長押しで広がる）";
  if (m.size < 0.6) return "もっと押してつぶそう。長押しがおすすめ";
  return "中心から外へなでて、リングまで広げよう";
}

/** Smoothed closed path through the outline radii (lab units, viewBox 0 0 100 100). */
function outlinePath(outline: readonly number[]): string {
  const n = outline.length;
  const pts = outline.map((r, i) => {
    const a = (i / n) * Math.PI * 2;
    return [LAB_CENTER + Math.cos(a) * r, LAB_CENTER + Math.sin(a) * r] as const;
  });
  const at = (i: number) => pts[((i % n) + n) % n];
  let d = `M ${at(0)[0].toFixed(2)} ${at(0)[1].toFixed(2)}`;
  for (let i = 0; i < n; i++) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    d += ` C ${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(2)} ${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(2)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(2)} ${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(2)} ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`;
  }
  return `${d} Z`;
}

export function DoughLab({ search = typeof window === "undefined" ? "" : window.location.search }: { search?: string }) {
  const { warn } = parseDoughLab(search);
  const [initial] = useState(() => {
    const dough = createBall();
    return { dough, grid: buildThicknessGrid(dough) };
  });
  const doughRef = useRef<LabDough>(initial.dough);
  const gridRef = useRef<ThicknessGrid>(initial.grid);
  const gestureRef = useRef<Gesture>({ ...IDLE });
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const dirtyRef = useRef(true);
  const startedAtRef = useRef<number | null>(null);
  const [metrics, setMetrics] = useState<LabMetrics>(() => computeMetrics(initial.grid));
  const [ops, setOps] = useState({ press: 0, stroke: 0 });
  const [elapsed, setElapsed] = useState<number | null>(null);
  const [finger, setFinger] = useState<{ p: LabPoint; r: number; phase: Phase } | null>(null);
  const [ripples, setRipples] = useState<{ id: number; p: LabPoint }[]>([]);
  const rippleId = useRef(0);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    gridRef.current = buildThicknessGrid(doughRef.current);
    if (ctx) {
      const px = renderHeatmap(gridRef.current, RASTER, { thin: RAMP_THIN, thick: RAMP_THICK, warn: warn ? THIN_WARN : null });
      const image = ctx.createImageData(RASTER, RASTER);
      image.data.set(px);
      ctx.putImageData(image, 0, 0);
    }
    setMetrics(computeMetrics(gridRef.current));
  }, [warn]);

  const toLab = useCallback((clientX: number, clientY: number): LabPoint | null => {
    const el = stageRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return { x: ((clientX - rect.left) / rect.width) * 100, y: ((clientY - rect.top) / rect.height) * 100 };
  }, []);

  // One loop: hold ticks while a finger is pressing, and at most one redraw per frame.
  useEffect(() => {
    const loop = (now: number) => {
      const g = gestureRef.current;
      if (g.phase === "pressing" && now - g.downAt >= HOLD_START_MS) {
        g.phase = "holding";
        g.heldMs = 0;
        setOps((o) => ({ ...o, press: o.press + 1 }));
      }
      if (g.phase === "holding") {
        const held = now - g.downAt - HOLD_START_MS;
        if (held > g.heldMs) {
          applyHold(doughRef.current, g.origin, g.heldMs, held);
          g.heldMs = held;
          dirtyRef.current = true;
        }
        setFinger({ p: g.origin, r: holdBrushRadius(held), phase: "holding" });
      }
      if (dirtyRef.current) {
        dirtyRef.current = false;
        draw();
      }
      if (startedAtRef.current !== null) setElapsed(now - startedAtRef.current);
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [draw]);

  // the lab page must not scroll or bounce under a finger
  useEffect(() => {
    const prev = document.body.style.overscrollBehavior;
    document.body.style.overscrollBehavior = "none";
    return () => {
      document.body.style.overscrollBehavior = prev;
    };
  }, []);

  function onPointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (gestureRef.current.pointerId !== null) return; // first finger wins
    const p = toLab(e.clientX, e.clientY);
    if (!p || !isOnDough(gridRef.current, p, 4)) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // the window-level end below still ends the gesture
    }
    if (startedAtRef.current === null) startedAtRef.current = performance.now();
    gestureRef.current = {
      phase: "pressing",
      pointerId: e.pointerId,
      downAt: performance.now(),
      downClientX: e.clientX,
      downClientY: e.clientY,
      origin: p,
      last: p,
      heldMs: 0,
    };
    setFinger({ p, r: TAP_BRUSH_RADIUS, phase: "pressing" });
  }

  function onPointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    const g = gestureRef.current;
    if (g.pointerId !== e.pointerId || g.phase === "idle") return;
    const p = toLab(e.clientX, e.clientY);
    if (!p) return;
    if (g.phase !== "stroking") {
      if (Math.hypot(e.clientX - g.downClientX, e.clientY - g.downClientY) <= MOVE_SLOP_PX) return;
      g.phase = "stroking";
      setOps((o) => ({ ...o, stroke: o.stroke + 1 }));
    }
    if (applyStroke(doughRef.current, g.last, p, g.origin) > 0) dirtyRef.current = true;
    g.last = p;
    setFinger({ p, r: 2.2, phase: "stroking" });
  }

  function endGesture(e: { pointerId: number }, commit: boolean) {
    const g = gestureRef.current;
    if (g.pointerId !== e.pointerId) return;
    if (commit && g.phase === "pressing") {
      applyTap(doughRef.current, gridRef.current, g.origin);
      dirtyRef.current = true;
      setOps((o) => ({ ...o, press: o.press + 1 }));
      const id = ++rippleId.current;
      setRipples((r) => [...r, { id, p: g.origin }]);
      window.setTimeout(() => setRipples((r) => r.filter((x) => x.id !== id)), 450);
    }
    gestureRef.current = { ...IDLE };
    setFinger(null);
  }

  useEffect(() => {
    const up = (e: PointerEvent) => endGesture(e, true);
    const cancel = (e: PointerEvent) => endGesture(e, false);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    return () => {
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
    };
  });

  function reknead() {
    doughRef.current = createBall();
    gestureRef.current = { ...IDLE };
    startedAtRef.current = null;
    setElapsed(null);
    setOps({ press: 0, stroke: 0 });
    setFinger(null);
    dirtyRef.current = true;
  }

  const sizePct = Math.round(metrics.size * 100);
  const roundPct = Math.round(metrics.roundness * 100);
  const done = metrics.size >= COMPLETE_SIZE;

  return (
    <main className="dough-lab" data-dough-lab={DOUGH_LAB_MARK}>
      <header className="dough-lab__head">
        <h1>生地作り 試作</h1>
        <span className="dough-lab__tag">Preview / DEV 限定</span>
      </header>

      <section className="dough-lab__hud" aria-live="polite">
        <div className="dough-lab__gauge" data-testid="lab-size">
          <span className="dough-lab__label">大きさ</span>
          <span className="dough-lab__bar">
            <span className="dough-lab__fill dough-lab__fill--size" style={{ width: `${Math.min(100, (metrics.size / 1.2) * 100)}%` }} />
            <span className="dough-lab__goal" style={{ left: `${(COMPLETE_SIZE / 1.2) * 100}%` }} />
            <span className="dough-lab__goal dough-lab__goal--ring" style={{ left: `${(1 / 1.2) * 100}%` }} />
          </span>
          <span className="dough-lab__value">{sizePct}%</span>
        </div>
        <div className="dough-lab__gauge" data-testid="lab-roundness">
          <span className="dough-lab__label">丸さ</span>
          <span className="dough-lab__bar">
            <span className="dough-lab__fill dough-lab__fill--round" style={{ width: `${roundPct}%` }} />
          </span>
          <span className="dough-lab__value dough-lab__value--word">{roundnessWord(metrics.roundness)}</span>
        </div>
        <p className={`dough-lab__hint${done ? " dough-lab__hint--done" : ""}`} data-testid="lab-hint">
          {hintFor(metrics, ops)}
        </p>
      </section>

      <div className="dough-lab__spacer" />

      <div
        ref={stageRef}
        className="dough-lab__stage"
        data-testid="lab-stage"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onContextMenu={(e) => e.preventDefault()}
      >
        <canvas ref={canvasRef} className="dough-lab__canvas" width={RASTER} height={RASTER} />
        <svg className="dough-lab__overlay" viewBox="0 0 100 100" aria-hidden="true">
          <circle
            className={`dough-lab__ring${done ? " dough-lab__ring--done" : ""}`}
            cx={LAB_CENTER}
            cy={LAB_CENTER}
            r={TARGET_RADIUS}
          />
          {done && <path className="dough-lab__outline" d={outlinePath(metrics.outline)} />}
          {ripples.map((r) => (
            <circle key={r.id} className="dough-lab__ripple" cx={r.p.x} cy={r.p.y} r={TAP_BRUSH_RADIUS} />
          ))}
          {finger && (
            <circle
              className={`dough-lab__finger dough-lab__finger--${finger.phase}`}
              cx={finger.p.x}
              cy={finger.p.y}
              r={finger.r}
            />
          )}
        </svg>
      </div>

      <footer className="dough-lab__foot">
        <button type="button" className="dough-lab__btn" onClick={reknead} data-testid="lab-reknead">
          捏ね直す
        </button>
        <span className={`dough-lab__badge${done ? " dough-lab__badge--on" : ""}`}>{done ? "完了ライン到達" : "完了ライン 90%"}</span>
      </footer>
      <p className="dough-lab__debug" data-testid="lab-debug">
        むら {Math.round((1 - metrics.evenness) * 100)} · 最薄 {Number.isFinite(metrics.thinnestRatio) ? metrics.thinnestRatio.toFixed(2) : "-"}×
        · 押す {ops.press} · なでる {ops.stroke} · {elapsed === null ? "-" : `${(elapsed / 1000).toFixed(1)}s`}
      </p>
    </main>
  );
}
