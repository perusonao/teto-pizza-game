import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StepTimingDebugPanel } from "./StepTimingDebugPanel";

const rows = [
  { step: "DOUGH" as const, elapsedMs: 4200 },
  { step: "SAUCE" as const, elapsedMs: 8049 },
];

describe("StepTimingDebugPanel (Issue #886)", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    window.history.replaceState(null, "", "/");
  });

  it("shows seconds per step and the pre-bake total with ?debug=1", () => {
    window.history.replaceState(null, "", "/?debug=1");
    render(<StepTimingDebugPanel rows={rows} prepareTotalMs={12249} />);
    const panel = screen.getByTestId("step-timing-debug-panel");
    expect(panel.textContent).toContain("焼く前の合計: 12.2秒");
    expect(panel.textContent).toContain("4.2秒");
    expect(panel.textContent).toContain("8.0秒");
  });

  it("renders nothing without ?debug=1", () => {
    const { container } = render(<StepTimingDebugPanel rows={rows} prepareTotalMs={12249} />);
    expect(container.innerHTML).toBe("");
  });

  it("renders nothing in a production build, even with ?debug=1", () => {
    vi.stubEnv("DEV", false);
    vi.stubEnv("VITE_PREVIEW_MODE", "");
    window.history.replaceState(null, "", "/?debug=1");
    const { container } = render(<StepTimingDebugPanel rows={rows} prepareTotalMs={12249} />);
    expect(container.innerHTML).toBe("");
  });
});
