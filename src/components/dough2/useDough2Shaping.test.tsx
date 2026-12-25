import { act, renderHook } from "@testing-library/react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { describe, expect, it, vi } from "vitest";
import type { DoughShape } from "../../logic/doughShape";
import { dough2SessionFor } from "../../logic/dough2/dough2Session";
import { useDough2Shaping } from "./useDough2Shaping";

function makeTarget() {
  const el = document.createElement("div");
  el.getBoundingClientRect = () => new DOMRect(0, 0, 200, 200);
  const setPointerCapture = vi.fn();
  const releasePointerCapture = vi.fn();
  el.setPointerCapture = setPointerCapture;
  el.releasePointerCapture = releasePointerCapture;
  return { el, setPointerCapture, releasePointerCapture };
}

function pointerEvent(
  target: HTMLElement,
  pointerId: number,
  clientX: number,
  clientY: number,
): ReactPointerEvent<HTMLElement> {
  return {
    pointerId,
    clientX,
    clientY,
    currentTarget: target,
    preventDefault: vi.fn(),
    nativeEvent: {} as PointerEvent,
  } as unknown as ReactPointerEvent<HTMLElement>;
}

describe("useDough2Shaping", () => {
  it("ignores pointercancel from an unrelated second pointer without releasing capture or dropping the active snapshot", () => {
    const committedRound: DoughShape = { radii: [18, 18, 18, 18, 18, 18, 18, 18] };
    const onCommitRound = vi.fn();
    const onProgressRound = vi.fn();
    const { el, setPointerCapture, releasePointerCapture } = makeTarget();

    const { result } = renderHook(() =>
      useDough2Shaping({
        enabled: true,
        walls: "round",
        interactive: true,
        committedRound,
        committedSquare: undefined,
        onCommitRound,
        onProgressRound,
        onCommitSquare: undefined,
        resetToken: 0,
      }),
    );

    const dough = dough2SessionFor("round", committedRound).session.dough;
    const initialX = Array.from(dough.xs);
    const initialY = Array.from(dough.ys);

    // First finger starts shaping slightly off-center and spreads outward.
    act(() => {
      result.current.handlers.onPointerDown(pointerEvent(el, 1, 112, 100));
      result.current.handlers.onPointerMove(pointerEvent(el, 1, 145, 100));
      result.current.handlers.onPointerMove(pointerEvent(el, 1, 175, 100));
    });
    expect(setPointerCapture).toHaveBeenCalledWith(1);
    expect(Array.from(dough.xs)).not.toEqual(initialX);

    // An unrelated second pointer cancels: must NOT release finger 1's capture or clear its snapshot.
    act(() => {
      result.current.handlers.onPointerCancel(pointerEvent(el, 2, 20, 20));
    });
    expect(releasePointerCapture).not.toHaveBeenCalled();

    // When finger 1 later cancels, its snapshot must still restore the dough to its pre-gesture state.
    act(() => {
      result.current.handlers.onPointerCancel(pointerEvent(el, 1, 170, 100));
    });
    expect(releasePointerCapture).toHaveBeenCalledWith(1);
    expect(Array.from(dough.xs)).toEqual(initialX);
    expect(Array.from(dough.ys)).toEqual(initialY);
  });
});
