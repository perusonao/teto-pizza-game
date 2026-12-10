import { useRef, type MouseEvent, type PointerEvent } from "react";

/**
 * Issue #1114: a post-bake step CTA (CUT's 「切り終わる」, FINISH's 「完成」) sits at the same place as the BAKE bar's 「取り出す！」.
 * A pointer click the browser delivers to it that did NOT start on it (a second tap / a click synthesised for the previous screen's
 * button that lands on the freshly mounted one) must not confirm the step.
 *
 * A real mouse / touch / pen click always has a `pointerdown` on the very button first, and its `event.detail` is >= 1. So a click with
 * `detail > 0` and no `pointerdown` on this button since the last click is a stray one and is dropped. Keyboard, assistive-technology
 * and programmatic clicks carry `detail === 0` and are never filtered. No clock is read, so a paused / virtual clock cannot stall it.
 */
export function useFreshPress() {
  const pressedRef = useRef(false);
  return {
    onPointerDown: (_event: PointerEvent<HTMLElement>) => {
      pressedRef.current = true;
    },
    onPointerCancel: () => {
      pressedRef.current = false;
    },
    /** Wraps the button's click handler; `handler` runs only for a click that really started here. */
    guardClick: (handler: () => void) => (event: MouseEvent<HTMLElement>) => {
      const startedHere = pressedRef.current;
      pressedRef.current = false;
      if (event.detail > 0 && !startedHere) return;
      handler();
    },
  };
}
