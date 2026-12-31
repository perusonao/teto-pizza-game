import { useId, useLayoutEffect, useSyncExternalStore, type RefObject } from "react";
import "./dough2.css";
import { dough2ReadoutStore } from "../../logic/dough2/dough2Session";
import { isDough2ReadoutComplete } from "../../logic/dough2/dough2Readout";
import { DOUGH_CENTER, DOUGH_RADIUS } from "../../logic/pizzaCoordinates";
import { SQUARE_PAN_HALF_SIDE } from "../../logic/pan/panGeometry";
import { DOUGH2_RASTER, type Dough2Marks } from "./useDough2Shaping";

/**
 * Dough Shaping 2.0 (design §6): what the new DOUGH step draws inside the dough element -- the thickness heatmap (raw-dough cream,
 * thickness read from the relief, D2), the target (the ring for a round dough, Q6 always shown; the pan's edge for a square one) and
 * the finger marks (the hold ring, the stroke dot, the tap ripple). Pointer-transparent: the dough element underneath handles input.
 * The canvas and the marks are drawn imperatively by useDough2Shaping, so a finger moving never re-renders React.
 */
export function Dough2Layer({
  canvasRef,
  marksRef,
  square,
  svgProps,
}: {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  marksRef: RefObject<Dough2Marks>;
  square: boolean;
  /** The oval dough's viewBox stretch (PizzaStage's `ovalSvgProps`); empty for a round / square one. */
  svgProps?: { readonly preserveAspectRatio?: "none" };
}) {
  const readout = useSyncExternalStore(dough2ReadoutStore.subscribe, dough2ReadoutStore.get, dough2ReadoutStore.get);
  const complete = readout.active && isDough2ReadoutComplete(readout);
  const half = SQUARE_PAN_HALF_SIDE - 1.5;
  // #951 round 2: leaving the DOUGH step gives the heatmap canvas's memory back at once (not at garbage collection), before the later steps'
  // canvases are made; a remount (StrictMode) puts the size back first
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (canvas.width !== DOUGH2_RASTER) canvas.width = DOUGH2_RASTER;
    if (canvas.height !== DOUGH2_RASTER) canvas.height = DOUGH2_RASTER;
    return () => {
      canvas.width = 0;
      canvas.height = 0;
    };
  }, [canvasRef]);
  const hollowId = useId();
  return (
    <>
      <canvas ref={canvasRef} className="dough2-canvas" width={DOUGH2_RASTER} height={DOUGH2_RASTER} aria-hidden="true" data-testid="dough2-canvas" />
      <svg className={`dough-target-guide dough2-target${complete ? " dough2-target--done" : ""}`} viewBox="0 0 100 100" {...svgProps} aria-hidden="true" data-testid="dough2-target">
        {square ? (
          <rect x={DOUGH_CENTER - half} y={DOUGH_CENTER - half} width={half * 2} height={half * 2} rx="2" />
        ) : (
          <circle cx={DOUGH_CENTER} cy={DOUGH_CENTER} r={DOUGH_RADIUS} />
        )}
        <g className="dough2-target__center" data-testid="dough2-center-mark">
          <line x1={DOUGH_CENTER - 3} y1={DOUGH_CENTER} x2={DOUGH_CENTER + 3} y2={DOUGH_CENTER} />
          <line x1={DOUGH_CENTER} y1={DOUGH_CENTER - 3} x2={DOUGH_CENTER} y2={DOUGH_CENTER + 3} />
          <circle cx={DOUGH_CENTER} cy={DOUGH_CENTER} r="1.1" />
        </g>
      </svg>
      <svg className="dough2-marks" viewBox="0 0 100 100" {...svgProps} aria-hidden="true">
        {/* round 3: the long press's hollow (a soft shadow, the thickness shading's own language) and its rising pulse rings */}
        <defs>
          <radialGradient id={hollowId}>
            <stop offset="0%" stopColor="rgb(90, 62, 32)" stopOpacity="0.32" />
            <stop offset="55%" stopColor="rgb(90, 62, 32)" stopOpacity="0.14" />
            <stop offset="100%" stopColor="rgb(90, 62, 32)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle
          ref={(el) => {
            if (marksRef.current) marksRef.current.press = el;
          }}
          className="dough2-marks__press"
          cx={DOUGH_CENTER}
          cy={DOUGH_CENTER}
          r="0"
          fill={`url(#${hollowId})`}
          style={{ opacity: 0 }}
          data-testid="dough2-press"
        />
        <g
          ref={(el) => {
            if (marksRef.current) marksRef.current.pulse = el;
          }}
          className="dough2-marks__pulse"
          data-testid="dough2-pulse"
        >
          <circle r="9" />
          <circle r="9" />
        </g>
        <circle
          ref={(el) => {
            if (marksRef.current) marksRef.current.ring = el;
          }}
          className="dough2-marks__ring"
          cx={DOUGH_CENTER}
          cy={DOUGH_CENTER}
          r="0"
          style={{ opacity: 0 }}
        />
        <circle
          ref={(el) => {
            if (marksRef.current) marksRef.current.dot = el;
          }}
          className="dough2-marks__dot"
          cx={DOUGH_CENTER}
          cy={DOUGH_CENTER}
          r="2.6"
          style={{ opacity: 0 }}
        />
        <circle
          ref={(el) => {
            if (marksRef.current) marksRef.current.ripple = el;
          }}
          className="dough2-marks__ripple"
          cx={DOUGH_CENTER}
          cy={DOUGH_CENTER}
          r="14"
        />
      </svg>
    </>
  );
}
