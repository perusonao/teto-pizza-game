import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useFreshPress } from "./useFreshPress";

function TestButton({ onAction }: { onAction: () => void }) {
  const fresh = useFreshPress();
  return (
    <button
      type="button"
      onPointerDown={fresh.onPointerDown}
      onPointerCancel={fresh.onPointerCancel}
      onClick={fresh.guardClick(onAction)}
    >
      完成
    </button>
  );
}

afterEach(cleanup);

describe("useFreshPress", () => {
  it("runs handler for a normal pointer tap (pointerdown -> click with detail=1)", () => {
    const onAction = vi.fn();
    render(<TestButton onAction={onAction} />);
    const btn = screen.getByRole("button", { name: "完成" });

    fireEvent.pointerDown(btn, { pointerId: 1 });
    fireEvent.click(btn, { detail: 1 });

    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it("drops a stray pointer click (detail=1) that had no pointerdown on the button", () => {
    const onAction = vi.fn();
    render(<TestButton onAction={onAction} />);
    const btn = screen.getByRole("button", { name: "完成" });

    fireEvent.click(btn, { detail: 1 });

    expect(onAction).not.toHaveBeenCalled();
  });

  it("allows keyboard / programmatic clicks (detail=0) without pointerdown", () => {
    const onAction = vi.fn();
    render(<TestButton onAction={onAction} />);
    const btn = screen.getByRole("button", { name: "完成" });

    fireEvent.click(btn, { detail: 0 });

    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it("drops the click when the same pointer is cancelled before click", () => {
    const onAction = vi.fn();
    render(<TestButton onAction={onAction} />);
    const btn = screen.getByRole("button", { name: "完成" });

    fireEvent.pointerDown(btn, { pointerId: 1 });
    fireEvent.pointerCancel(btn, { pointerId: 1 });
    fireEvent.click(btn, { detail: 1 });

    expect(onAction).not.toHaveBeenCalled();
  });

  it("ignores pointercancel from a different pointer while the primary pointer is still pressing", () => {
    const onAction = vi.fn();
    render(<TestButton onAction={onAction} />);
    const btn = screen.getByRole("button", { name: "完成" });

    fireEvent.pointerDown(btn, { pointerId: 1 });
    fireEvent.pointerCancel(btn, { pointerId: 2 });
    fireEvent.click(btn, { detail: 1 });

    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it("keeps the press valid when two pointers press and only one cancels", () => {
    const onAction = vi.fn();
    render(<TestButton onAction={onAction} />);
    const btn = screen.getByRole("button", { name: "完成" });

    fireEvent.pointerDown(btn, { pointerId: 1 });
    fireEvent.pointerDown(btn, { pointerId: 2 });
    fireEvent.pointerCancel(btn, { pointerId: 2 });
    fireEvent.click(btn, { detail: 1 });

    expect(onAction).toHaveBeenCalledTimes(1);
  });
});
