import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { AdvancedOrdersDebugPanel } from "./AdvancedOrdersDebugPanel";
import { isAdvancedDebugQueryOn } from "../state/advancedOrdersStats";
import { EMPTY_ADVANCED_ORDERS_SAVE, type AdvancedOrdersSaveState } from "../state/save/advancedOrdersSave";

const URL0 = window.location.href;
afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", URL0);
});

const stats: AdvancedOrdersSaveState = {
  ...EMPTY_ADVANCED_ORDERS_SAVE,
  stats: {
    MEMORY: { offered: 9, taken: 6, downgraded: 2, served: 5, met: 4, failed: 1 },
    BAKE: { offered: 8, taken: 5, downgraded: 3, served: 4, met: 3, failed: 1 },
  },
};

describe("AdvancedOrdersDebugPanel（PR-5・§6.5-3）", () => {
  it("shows only with ?debug=1", () => {
    expect(isAdvancedDebugQueryOn("?debug=1")).toBe(true);
    expect(isAdvancedDebugQueryOn("?debug=2")).toBe(false);
    render(<AdvancedOrdersDebugPanel advancedOrders={stats} />);
    expect(screen.queryByTestId("advanced-debug-panel")).toBeNull();
  });

  it("with ?debug=1 lists the counts and the rates per kind", () => {
    window.history.replaceState(null, "", "/?debug=1");
    render(<AdvancedOrdersDebugPanel advancedOrders={stats} />);
    const panel = screen.getByTestId("advanced-debug-panel");
    // Issue #1134 (slice 40): the 🧪 heading glyph is the flask UiIcon SVG, not a raw emoji.
    const heading = panel.querySelector(".advanced-debug-panel__heading")!;
    expect(heading.querySelector('[data-ui-icon="flask"][aria-hidden="true"] svg')).not.toBeNull();
    expect(heading.textContent).not.toContain("\u{1F9EA}");
    expect(heading.textContent).toContain("上級注文 stats（開発用）");
    expect(panel.querySelector('tr[data-kind="MEMORY"]')!.textContent).toBe("記憶96254" + "1");
    expect(screen.getByTestId("advanced-debug-rates-MEMORY").textContent).toBe("記憶: 普通に戻した 25%・失敗 17%・達成 80%");
    expect(screen.getByTestId("advanced-debug-rates-BAKE").textContent).toContain("普通に戻した 38%");
  });

  it("renders nothing when the advanced orders are off (no `advancedOrders`)", () => {
    window.history.replaceState(null, "", "/?debug=1");
    render(<AdvancedOrdersDebugPanel advancedOrders={undefined} />);
    expect(screen.queryByTestId("advanced-debug-panel")).toBeNull();
  });
});
