import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { BreakdownSection } from "../logic/resultBreakdownSections";
import { ScoreBreakdownModal } from "./ScoreBreakdownModal";

const SECTIONS: BreakdownSection[] = [
  {
    id: "total",
    titleJa: "点数",
    headlineJa: "85点",
    rows: [{ key: "bake", labelJa: "焼き", valueJa: "18/20" }],
  },
];

describe("ScoreBreakdownModal (#176)", () => {
  afterEach(() => {
    cleanup();
  });

  it("keeps user focus inside the body when parent re-renders with a new onClose reference and invokes the latest onClose on Escape", () => {
    const firstClose = vi.fn();
    const secondClose = vi.fn();
    const { rerender } = render(<ScoreBreakdownModal sections={SECTIONS} onClose={firstClose} />);

    const body = screen.getByTestId("score-breakdown-body");
    body.focus();
    expect(document.activeElement).toBe(body);

    rerender(<ScoreBreakdownModal sections={SECTIONS} onClose={secondClose} />);
    expect(document.activeElement).toBe(body);

    fireEvent.keyDown(window, { key: "Escape" });
    expect(firstClose).not.toHaveBeenCalled();
    expect(secondClose).toHaveBeenCalledTimes(1);
  });

  it("ignores already-prevented Escape events and calls preventDefault when closing on Escape", () => {
    const onClose = vi.fn();
    render(<ScoreBreakdownModal sections={SECTIONS} onClose={onClose} />);

    const alreadyHandled = new KeyboardEvent("keydown", { key: "Escape", cancelable: true });
    alreadyHandled.preventDefault();
    window.dispatchEvent(alreadyHandled);
    expect(onClose).not.toHaveBeenCalled();

    const freshEscape = new KeyboardEvent("keydown", { key: "Escape", cancelable: true });
    window.dispatchEvent(freshEscape);
    expect(freshEscape.defaultPrevented).toBe(true);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
