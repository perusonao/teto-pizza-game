import { useSyncExternalStore, type RefObject } from "react";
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
  return (
    <>
      <canvas ref={canvasRef} className="dough2-canvas" width={DOUGH2_RASTER} height={DOUGH2_RASTER} aria-hidden="true" data-testid="dough2-canvas" />
      <svg className={`dough-target-guide dough2-target${complete ? " dough2-target--done" : ""}`} viewBox="0 0 100 100" {...svgProps} aria-hidden="true" data-testid="dough2-target">
        {square ? (
          <rect x={DOUGH_CENTER - half} y={DOUGH_CENTER - half} width={half * 2} height={half * 2} rx="2" />
        ) : (
          <circle cx={DOUGH_CENTER} cy={DOUGH_CENTER} r={DOUGH_RADIUS} />
        )}
      </svg>
      <svg className="dough2-marks" viewBox="0 0 100 100" {...svgProps} aria-hidden="true">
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
