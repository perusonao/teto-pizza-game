import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";

/**
 * 店の規模（本番 ON、Owner 決定 2026-12-13）: フラグを固定せず、本番の既定のまま App を起動して
 * 新しいセーブの食材庫が有限のスターター（10 / 30 / 20）を出し、∞ を出さないことを確かめる。
 * （旧 OFF 経路は App.inventoryOverlay.test.tsx がフラグ OFF 固定で確かめる。）
 */
beforeEach(() => {
  window.localStorage.clear();
});
afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe("shop scale ON by default (App)", () => {
  it("a fresh save shows finite starter packs in the 食材庫 tab (10 / 30 / 20), never ∞", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId("home-action-shop"));
    // P3: the first market open asks which materials to stock (supply slots); decide with the preselected set.
    await user.click(await screen.findByTestId("slot-picker-confirm"));
    expect(screen.queryByRole("button", { name: /持っている材料/ })).not.toBeInTheDocument();
    await user.click(screen.getByTestId("shop-pane-tab-pantry"));
    const grid = screen.getByTestId("pantry-grid");
    const countOf = (name: string) =>
      within(within(grid).getByText(name).closest(".pantry-card") as HTMLElement).getByTestId("pantry-count").textContent;
    expect(countOf("トマトソース")).toBe("10回分");
    expect(countOf("モッツァレラ")).toBe("30個");
    expect(countOf("バジル")).toBe("20個");
    expect(within(grid).queryByText("∞")).not.toBeInTheDocument();
  });
});
