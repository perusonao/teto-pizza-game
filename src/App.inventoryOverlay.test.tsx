import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";
import { SAVE_STORAGE_KEY } from "./state/persistence";
import { STARTER_INGREDIENT_IDS } from "./data/ingredients";


// 2026-12-13: 常連／店の規模は本番 ON。このテストは旧（OFF）経路の回帰として、両フラグを OFF に固定する。
vi.mock("./state/shopScaleFlag", () => import("./test/legacyShopScaleOff"));
vi.mock("./state/regularsFlag", () => import("./test/legacyRegularsOff"));

/** Phase 4 UI P5 (Q5(a) 仕入れ＝ショップ＋材料): HOME has no 材料 card under the shop model; the owned-materials list opens from
 *  inside 仕入れ (the 2x2 action), and closing it returns to 仕入れ. */
async function openShopFromHome(user: ReturnType<typeof userEvent.setup>): Promise<void> {
  await user.click(screen.getByTestId("home-action-shop"));
}
async function openInventoryFromHome(user: ReturnType<typeof userEvent.setup>): Promise<void> {
  await openShopFromHome(user);
  await user.click(screen.getByRole("button", { name: /持っている材料/ }));
}


/**
 * Inventory Screen (next phase after Issue #86 UX-2): end-to-end HOME -> InventoryOverlay
 * coverage through the real `App` (real reducer, real localStorage), following this codebase's
 * own established convention for a feature-scoped App-level test file (see
 * App.playerReference.test.tsx / App.humanFeelFix3.test.tsx). Exists specifically to catch a
 * broken HOME wire or a stock number that silently stops tracking `GameState.inventory` --
 * `remainingStock`/`consumePizzaInventory` themselves are already unit-tested in
 * state/inventory.test.ts, and the component's own rendering rules (category filter, ∞/×N/×0,
 * scalability) are covered directly in components/InventoryOverlay(.scalability).test.tsx. This
 * file's job is purely "is Inventory correctly wired into HOME/App, and does it stay a read-only
 * mirror of the same state Shop/GAME already mutate."
 */

function seedSaveV2(overrides: {
  pitzBalance?: number;
  ownedIngredientIds?: string[];
  inventory?: Record<string, number>;
}): void {
  const save = {
    schemaVersion: 2,
    dex: [],
    pitzBalance: overrides.pitzBalance ?? 0,
    ownedIngredientIds: overrides.ownedIngredientIds ?? [...STARTER_INGREDIENT_IDS],
    missionBest: {},
    inventory: overrides.inventory ?? {},
  };
  window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(save));
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe("Inventory Screen (read-only stock view)", () => {
  it("P5: HOME has no 材料 card; the owned-materials list is reached from inside 仕入れ", async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(document.querySelector(".home-menu__card")?.textContent ?? "").not.toMatch(/材料/);
    await openShopFromHome(user);
    expect(screen.getByRole("button", { name: /持っている材料/ })).toBeInTheDocument();
  });

  it("opens the Inventory overlay over the Shop tab screen", async () => {
    const user = userEvent.setup();
    render(<App />);
    await openInventoryFromHome(user);
    const overlay = document.querySelector(".dex-overlay");
    expect(overlay).toBeInTheDocument();
    expect(overlay?.querySelector(".inventory-overlay__panel")).toBeInTheDocument();
    expect(screen.getByTestId("shop-screen")).toBeInTheDocument();
  });

  it("closes the Inventory overlay via 閉じる back to 市場 screen, and the ホーム tab returns to HOME", async () => {
    const user = userEvent.setup();
    render(<App />);
    await openInventoryFromHome(user);
    expect(document.querySelectorAll(".dex-overlay")).toHaveLength(1);
    await user.click(within(document.querySelector(".dex-overlay")!).getByRole("button", { name: "閉じる" }));
    expect(document.querySelector(".dex-overlay")).not.toBeInTheDocument();
    expect(document.querySelector(".shop-overlay__panel")).toBeInTheDocument();
    await user.click(within(screen.getByTestId("home-tab-bar")).getByRole("button", { name: "ホーム" }));
    expect(document.querySelector(".home-screen")).toBeInTheDocument();
  });

  it("shows only the default Starter-owned ingredients on a fresh save, hiding an unowned one", async () => {
    const user = userEvent.setup();
    render(<App />);
    await openInventoryFromHome(user);
    const overlay = document.querySelector<HTMLElement>(".dex-overlay")!;
    expect(within(overlay).getByText("トマトソース")).toBeInTheDocument();
    expect(within(overlay).getByText("モッツァレラ")).toBeInTheDocument();
    expect(within(overlay).getByText("バジル")).toBeInTheDocument();
    // A never-purchased, non-Starter ingredient must not appear at all by default.
    expect(within(overlay).queryByText("オリーブオイル")).not.toBeInTheDocument();
  });

  it("filters the visible list by shelf chip", async () => {
    const user = userEvent.setup();
    render(<App />);
    await openInventoryFromHome(user);
    const overlay = document.querySelector<HTMLElement>(".dex-overlay")!;
    await user.click(within(overlay).getByRole("button", { name: "ソース" }));
    expect(within(overlay).getByText("トマトソース")).toBeInTheDocument();
    expect(within(overlay).queryByText("バジル")).not.toBeInTheDocument();
  });

  it("never renders a purchase or restock control -- responsibility stays separate from Shop", async () => {
    seedSaveV2({ pitzBalance: 200, ownedIngredientIds: [...STARTER_INGREDIENT_IDS, "onion"], inventory: { onion: 2 } });
    const user = userEvent.setup();
    render(<App />);
    await openInventoryFromHome(user);
    const overlay = document.querySelector<HTMLElement>(".dex-overlay")!;
    expect(within(overlay).queryByRole("button", { name: "購入" })).not.toBeInTheDocument();
    expect(within(overlay).queryByRole("button", { name: "補充する" })).not.toBeInTheDocument();
  });

  it("reflects a Shop restock once it lands, when Inventory is reopened", async () => {
    seedSaveV2({ pitzBalance: 200, ownedIngredientIds: [...STARTER_INGREDIENT_IDS, "onion"], inventory: { onion: 2 } });
    const user = userEvent.setup();
    render(<App />);

    await openShopFromHome(user);
    const shop = screen.getByTestId("shop-screen");
    await user.click(within(shop).getByRole("button", { name: "補充する" }));
    await user.click(within(shop).getByRole("button", { name: /持っている材料/ }));
    const inventory = document.querySelector<HTMLElement>(".dex-overlay")!;
    const card = within(inventory).getByText("たまねぎ").closest(".inventory-card") as HTMLElement;
    // I4b-3 (REC-04): a refill adds one pack, 10 x k = 40 for onion (k = 4) -- 2 + 40 = 42.
    expect(within(card).getByText("×42")).toBeInTheDocument();
  });

  it("reflects an already-landed Starter Grant (e.g. onion +40) exactly as persisted", async () => {
    seedSaveV2({ ownedIngredientIds: [...STARTER_INGREDIENT_IDS, "onion"], inventory: { onion: 40 } });
    const user = userEvent.setup();
    render(<App />);
    await openInventoryFromHome(user);
    const overlay = document.querySelector<HTMLElement>(".dex-overlay")!;
    const card = within(overlay).getByText("たまねぎ").closest(".inventory-card") as HTMLElement;
    expect(within(card).getByText("×40")).toBeInTheDocument();
  });

  it("regression: Dex overlay still opens correctly from HOME after the Inventory wiring change", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: /ピザ図鑑/ }));
    const overlay = document.querySelector<HTMLElement>(".dex-overlay")!;
    expect(overlay).toBeInTheDocument();
    expect(overlay.querySelector(".inventory-overlay__panel")).not.toBeInTheDocument();
  });

  it("regression: Shop screen still opens correctly from HOME after the Inventory wiring change", async () => {
    const user = userEvent.setup();
    render(<App />);
    await openShopFromHome(user);
    expect(screen.getByTestId("shop-screen")).toBeInTheDocument();
    expect(document.querySelector(".shop-overlay__panel")).toBeInTheDocument();
  });

  it("P1-b: shows ∞ for starters when flag is OFF, and finite ×N / ×0 counts when ?shopScale=on is active", async () => {
    const user = userEvent.setup();

    // Flag OFF (default): all 3 starters stay ∞.
    render(<App />);
    await openInventoryFromHome(user);
    const offOverlay = document.querySelector<HTMLElement>(".dex-overlay")!;
    for (const name of ["トマトソース", "モッツァレラ", "バジル"]) {
      const card = within(offOverlay).getByText(name).closest(".inventory-card") as HTMLElement;
      expect(within(card).getByText("∞")).toBeInTheDocument();
    }
    cleanup();

    // P1 ON (?shopScale=on): fresh initial grant shows 1 pack each (10 / 30 / 20), never ∞.
    // P2 (F-2): with the flag ON the stock view is the 食材庫 tab inside the market (the separate 持っている材料 modal is not offered).
    const prevUrl = window.location.href;
    window.localStorage.clear();
    const { resetShopScalePreviewForTest } = await import("./preview/shopScalePreview");
    window.history.replaceState(null, "", "/?shopScale=on");
    resetShopScalePreviewForTest();
    try {
      render(<App />);
      await openShopFromHome(user);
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
    } finally {
      window.history.replaceState(null, "", prevUrl);
      resetShopScalePreviewForTest();
    }
  });
});
