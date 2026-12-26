import { useCallback, useLayoutEffect, useRef, useState, type RefObject } from "react";

/**
 * #951 (Android: after a cut, some pieces' sauce / cheese drawn blank, "now and then"): what a visible canvas of the pizza body needs beyond its
 * own draw. Each cut piece draws its own copy of the sauce / cheese canvases, so a cut pizza holds dozens of them and older copies are dropped as
 * the pieces change; a browser short of canvas memory can then hand a new canvas a context that silently draws nothing, or drop a drawn canvas's
 * pixels (a lost context). This keeps three promises for one canvas:
 *
 *  1. it gives its backing store back the moment it unmounts (a 0x0 canvas holds none) instead of keeping it until garbage collection -- and puts
 *     its size back when it is mounted again (StrictMode's mount / unmount / mount);
 *  2. it is drawn again when the browser restores a lost context (`contextrestored`) and, unless the caller has its own, when the page comes back
 *     into view (a hidden page's canvases may be purged);
 *  3. after a draw that should show something, it looks once (a moment later, so a live stroke is not read back on every tick) whether the canvas
 *     really holds pixels: blank once means one more draw, blank again means `blank` -- the caller then shows its existing fallback instead of an
 *     invisible layer.
 *
 * Call it BEFORE the component's draw effect (its layout effect restores the size first) and add `redrawToken` to that effect's dependencies.
 */
export const CANVAS_VERIFY_DELAY_MS = 150;

export interface CanvasKeeper {
  /** Bumped whenever the canvas should be drawn again: put it in the draw effect's dependencies. */
  readonly redrawToken: number;
  /** Call at the end of every draw: `expectVisible` = the draw put pixels on the canvas (so a blank read-back means they were lost). */
  readonly afterDraw: (expectVisible: boolean) => void;
  /** The canvas stayed blank after a second draw: show the fallback. */
  readonly blank: boolean;
}

export function canvasHoldsPixels(canvas: HTMLCanvasElement): boolean {
  const ctx = canvas.getContext("2d");
  if (!ctx || canvas.width === 0 || canvas.height === 0) return false;
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  for (let i = 3; i < data.length; i += 4) if (data[i] > 0) return true;
  return false;
}

export function useCanvasKeeper(
  ref: RefObject<HTMLCanvasElement | null>,
  width: number,
  height: number,
  options: { redrawOnReturn?: boolean; verify?: boolean } = {},
): CanvasKeeper {
  const { redrawOnReturn = true, verify = true } = options;
  const [redrawToken, setRedrawToken] = useState(0);
  const [blank, setBlank] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retriedRef = useRef(false);

  useLayoutEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    // (1) a canvas released by an earlier unmount (StrictMode) gets its size back before anything draws on it
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    const redraw = () => {
      retriedRef.current = false;
      setRedrawToken((t) => t + 1);
    };
    // (2) a restored context starts empty; a page coming back may have had its canvases purged
    const onReturn = () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      redraw();
    };
    canvas.addEventListener("contextrestored", redraw);
    if (redrawOnReturn) {
      document.addEventListener("visibilitychange", onReturn);
      window.addEventListener("pageshow", onReturn);
    }
    return () => {
      canvas.removeEventListener("contextrestored", redraw);
      if (redrawOnReturn) {
        document.removeEventListener("visibilitychange", onReturn);
        window.removeEventListener("pageshow", onReturn);
      }
      if (timerRef.current !== null) clearTimeout(timerRef.current);
      timerRef.current = null;
      // (1) give the backing store back now, not at garbage collection
      canvas.width = 0;
      canvas.height = 0;
    };
  }, [ref, width, height, redrawOnReturn]);

  const afterDraw = useCallback(
    (expectVisible: boolean) => {
      if (timerRef.current !== null) clearTimeout(timerRef.current);
      timerRef.current = null;
      if (!verify || !expectVisible) {
        retriedRef.current = false;
        return;
      }
      // (3) look once the drawing has settled
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        const canvas = ref.current;
        if (!canvas || !canvas.isConnected) return;
        let visible: boolean;
        try {
          visible = canvasHoldsPixels(canvas);
        } catch {
          visible = false;
        }
        if (visible) {
          retriedRef.current = false;
          return;
        }
        if (!retriedRef.current) {
          retriedRef.current = true;
          setRedrawToken((t) => t + 1);
        } else {
          setBlank(true);
        }
      }, CANVAS_VERIFY_DELAY_MS);
    },
    [ref, verify],
  );

  return { redrawToken, afterDraw, blank };
}
