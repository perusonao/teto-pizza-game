import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";
import { seedShopSave } from "./test/shopEntry";


// 2026-12-13: 常連／店の規模は本番 ON。このテストは旧（OFF）経路の回帰として、両フラグを OFF に固定する。
vi.mock("./state/shopScaleFlag", () => import("./test/legacyShopScaleOff"));
vi.mock("./state/regularsFlag", () => import("./test/legacyRegularsOff"));

/**
 * Issue #880: App-level overlays are mutually exclusive. The Dex is the important transition
 * case because one of its locked recipe cards can open the Shop directly; historically that
 * set the Shop's independent boolean without clearing the Dex boolean, leaving both backdrops
 * mounted over the result/home screen.
 */

/** Phase 5 (Q11, Issue #901): a shop save (menu: margherita, reputation 0). Its Dex lists stage-1 recipes whose materials are not
 *  owned yet, and each such card offers 「市場で買う」 -- the shop model's door from a Dex card into the market (the legacy Dex
 *  called it 「お店を見る」). */
function seedDexWithShopOnlyMaterial(): void {
  seedShopSave({ pitzBalance: 100 });
}

beforeEach(() => {
  window.localStorage.clear();
  seedDexWithShopOnlyMaterial();
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe("Issue #880 global dialog stacking", () => {
  it("replaces the Dex with the Shop instead of mounting two global overlays", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole("button", { name: /ピザ図鑑/ }));
    const dex = document.querySelector<HTMLElement>(".dex-overlay")!;
    expect(within(dex).getByRole("heading", { name: "ピザ図鑑" })).toBeInTheDocument();

    await user.click(within(dex).getAllByRole("button", { name: "市場で買う" })[0]);

    // Issue #1038 (#1045): under the shop model the market is a full screen, not a second overlay. The Dex is replaced, never
    // stacked: no global overlay stays mounted over the market screen.
    expect(document.querySelectorAll(".dex-overlay")).toHaveLength(0);
    expect(screen.queryByRole("heading", { name: "ピザ図鑑" })).not.toBeInTheDocument();
    expect(screen.getByTestId("shop-screen")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /市場/ })).toBeInTheDocument();

    await user.click(screen.getByTestId("shop-return-button"));

    expect(document.querySelectorAll(".dex-overlay")).toHaveLength(1);
    expect(screen.queryByTestId("shop-screen")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /市場/ })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "ピザ図鑑" })).toBeInTheDocument();
  });

  it("opens another overlay normally after the current overlay is closed", async () => {
    const user = userEvent.setup();
    render(<App />);

    // Phase 5 (Q11): the shop HOME opens the market from 「🛒 市場」 (data-testid home-action-shop); it has no HOME 材料 button
    // (inventory is reached from the market), so the second overlay is the Dex.
    // Issue #1038 (#1045): the market is a full screen left through the bottom tab bar.
    await user.click(screen.getByTestId("home-action-shop"));
    const shop = screen.getByTestId("shop-screen");
    expect(within(shop).getByRole("heading", { name: /市場/ })).toBeInTheDocument();
    expect(document.querySelector(".dex-overlay")).not.toBeInTheDocument();
    await user.click(within(screen.getByTestId("home-tab-bar")).getByRole("button", { name: "ホーム" }));
    expect(screen.queryByTestId("shop-screen")).not.toBeInTheDocument();
    expect(document.querySelector(".dex-overlay")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /ピザ図鑑/ }));
    expect(document.querySelectorAll(".dex-overlay")).toHaveLength(1);
    expect(screen.getByRole("heading", { name: "ピザ図鑑" })).toBeInTheDocument();
  });
});
