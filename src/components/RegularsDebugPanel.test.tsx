import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { RegularsDebugPanel } from "./RegularsDebugPanel";
import { isRegularsDebugQueryOn } from "../state/regularsStats";
import { EMPTY_REGULARS_SAVE, type RegularsSaveState } from "../state/save/regularsSave";

const URL0 = window.location.href;
afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", URL0);
});

const state: RegularsSaveState = {
  ...EMPTY_REGULARS_SAVE,
  byCustomer: { fumi: { sat: 40, served: 12, ms: [1, 2], req: 1, reqAt: 0 } },
  boardServed: 12,
};

describe("RegularsDebugPanel（PR-5・§6.6-6）", () => {
  it("shows only with ?debug=1", () => {
    expect(isRegularsDebugQueryOn("?debug=1")).toBe(true);
    expect(isRegularsDebugQueryOn("?debug=2")).toBe(false);
    render(<RegularsDebugPanel regulars={state} />);
    expect(screen.queryByTestId("regulars-debug-panel")).toBeNull();
  });

  it("with ?debug=1 lists the 10 regulars and the clocks", () => {
    window.history.replaceState(null, "", "/?debug=1");
    render(<RegularsDebugPanel regulars={state} />);
    const panel = screen.getByTestId("regulars-debug-panel");
    expect(panel.querySelectorAll("tbody tr")).toHaveLength(10);
    // Issue #1134 (slice 40): the 🧪 heading glyph is the flask UiIcon SVG, not a raw emoji.
    const heading = panel.querySelector(".regulars-debug-panel__heading")!;
    expect(heading.querySelector('[data-ui-icon="flask"][aria-hidden="true"] svg')).not.toBeNull();
    expect(heading.textContent).not.toContain("\u{1F9EA}");
    expect(heading.textContent).toContain("常連 stats（開発用）");
    expect(panel.querySelector('tr[data-regular="fumi"]')!.textContent).toContain("40");
    expect(screen.getByTestId("regulars-debug-globals").textContent).toContain("ボード提供 12");
    expect(screen.getByTestId("regulars-debug-globals").textContent).toContain("ボードのリクエスト なし");
  });

  it("renders nothing when the regulars are off (no `regulars`)", () => {
    window.history.replaceState(null, "", "/?debug=1");
    render(<RegularsDebugPanel regulars={undefined} />);
    expect(screen.queryByTestId("regulars-debug-panel")).toBeNull();
  });
});
