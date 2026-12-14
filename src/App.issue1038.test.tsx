import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";
import { STARTER_INGREDIENT_IDS } from "./data/ingredients";
import { SAVE_STORAGE_KEY } from "./state/persistence";


// 2026-12-13: 常連／店の規模は本番 ON。このテストは旧（OFF）経路の回帰として、両フラグを OFF に固定する。
vi.mock("./state/shopScaleFlag", () => import("./test/legacyShopScaleOff"));
vi.mock("./state/regularsFlag", () => import("./test/legacyRegularsOff"));

function seedShopSave(overrides: Record<string, unknown> = {}): void {
  window.localStorage.setItem(
    SAVE_STORAGE_KEY,
    JSON.stringify({
      schemaVersion: 2,
      dex: [
        { recipeId: "margherita", discovered: true, bestScore: 80, bestStars: 3, timesMade: 2 },
        { recipeId: "funghi", discovered: true, bestScore: 70, bestStars: 2, timesMade: 1 },
      ],
      pitzBalance: 200,
      ownedIngredientIds: [...STARTER_INGREDIENT_IDS],
      unlockedForShopIngredientIds: ["mushroom", "egg"],
      missionBest: {},
      inventory: {},
      shopProgress: { reputation: 15, grantedMenuRecipeIds: [] },
      ...overrides,
    }),
  );
}

beforeEach(() => {
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe("Issue #1038: bottom-tab screen transitions, order->shop return, and modal UX", () => {
  it("switches HOME / 更新情報 / 市場 / 設定 as full screens with bottom tab bar and active-tab state", async () => {
    const user = userEvent.setup();
    render(<App />);

    // Initial HOME tab active
    expect(document.querySelector(".home-screen")).toBeInTheDocument();
    expect(within(screen.getByTestId("home-tab-bar")).getByRole("button", { name: "ホーム" })).toHaveAttribute("aria-current", "page");

    // 更新情報 -> full screen (no modal overlay, HomeScreen unmounted, 更新情報 tab active)
    await user.click(within(screen.getByTestId("home-tab-bar")).getByRole("button", { name: /更新情報/ }));
    expect(screen.getByTestId("changelog-screen")).toBeInTheDocument();
    expect(document.querySelector(".dex-overlay")).toBeNull();
    expect(document.querySelector(".home-screen")).toBeNull();
    expect(within(screen.getByTestId("home-tab-bar")).getByRole("button", { name: /更新情報/ })).toHaveAttribute("aria-current", "page");

    // 市場 -> full screen (no modal overlay, 市場 tab active)
    await user.click(within(screen.getByTestId("home-tab-bar")).getByRole("button", { name: "市場" }));
    expect(screen.getByTestId("shop-screen")).toBeInTheDocument();
    expect(document.querySelector(".dex-overlay")).toBeNull();
    expect(within(screen.getByTestId("home-tab-bar")).getByRole("button", { name: "市場" })).toHaveAttribute("aria-current", "page");

    // 設定 -> full screen (no modal overlay, 設定 tab active)
    await user.click(within(screen.getByTestId("home-tab-bar")).getByRole("button", { name: "設定" }));
    expect(screen.getByTestId("settings-screen")).toBeInTheDocument();
    expect(document.querySelector(".dex-overlay")).toBeNull();
    expect(within(screen.getByTestId("home-tab-bar")).getByRole("button", { name: "設定" })).toHaveAttribute("aria-current", "page");

    // ホーム -> back to HOME, then HOME center 市場 button transitions to the exact same 市場 screen
    await user.click(within(screen.getByTestId("home-tab-bar")).getByRole("button", { name: "ホーム" }));
    expect(document.querySelector(".home-screen")).toBeInTheDocument();
    await user.click(screen.getByTestId("home-action-shop"));
    expect(screen.getByTestId("shop-screen")).toBeInTheDocument();
    expect(document.querySelector(".dex-overlay")).toBeNull();
    expect(within(screen.getByTestId("home-tab-bar")).getByRole("button", { name: "市場" })).toHaveAttribute("aria-current", "page");
  });

  it("Order Board shortage -> Shop highlights missing materials and returns directly to the Order Board", async () => {
    seedShopSave({
      orderBoard: {
        v: 1,
        orders: [
          { id: "b1", recipeId: "margherita", condition: null },
          { id: "b2", recipeId: "funghi", condition: null },
        ],
        nextSeq: 3,
      },
    });
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole("button", { name: /注文を受ける/ }));
    expect(screen.getByTestId("order-board")).toBeInTheDocument();

    const funghiCard = document.querySelector<HTMLElement>('[data-testid="order-card"][data-recipe-id="funghi"]')!;
    await user.click(within(funghiCard).getByRole("button", { name: /お店で買う/ }));

    // Real Shop screen with highlight + explicit 注文へ戻る button
    expect(screen.getByTestId("shop-screen")).toBeInTheDocument();
    expect(document.querySelector(".dex-overlay")).toBeNull();
    expect(screen.getByTestId("shop-order-need")).toHaveTextContent("マッシュルーム");
    expect(document.querySelector(".shop-item")?.getAttribute("data-ingredient-id")).toBe("mushroom");
    expect(document.querySelector(".shop-item")?.getAttribute("data-order-need")).toBe("true");
    expect(screen.getByTestId("shop-return-button")).toHaveTextContent("注文へ戻る");

    // Buy mushroom, then tap 注文へ戻る -> returns to Order Board with funghi READY
    await user.click(within(document.querySelector<HTMLElement>('.shop-item[data-ingredient-id="mushroom"]')!).getByRole("button", { name: "買う" }));
    await user.click(screen.getByTestId("shop-return-button"));
    expect(screen.getByTestId("order-board")).toBeInTheDocument();
    expect(document.querySelector('[data-testid="order-card"][data-recipe-id="funghi"]')).toHaveAttribute("data-readiness", "READY");
  });

  it("remaining info modals (Dex) have × close button and close on backdrop tap + Escape, while Lunch Rush transitions to a dedicated screen", async () => {
    seedShopSave();
    const user = userEvent.setup();
    render(<App />);

    // Dex: × button
    await user.click(screen.getByRole("button", { name: /ピザ図鑑を開く/ }));
    const dexBackdrop = document.querySelector<HTMLElement>('.dex-overlay[data-modal-kind="info"]')!;
    expect(dexBackdrop).toBeInTheDocument();
    expect(dexBackdrop.querySelector('[data-modal-close="x"]')).toBeInTheDocument();
    // Backdrop tap closes Dex
    fireEvent.click(dexBackdrop);
    expect(document.querySelector(".dex-overlay")).toBeNull();

    // Dex: Escape closes Dex
    await user.click(screen.getByRole("button", { name: /ピザ図鑑を開く/ }));
    expect(document.querySelector(".dex-overlay")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(document.querySelector(".dex-overlay")).toBeNull();

    // Issue #1070: Lunch Rush transitions to its own dedicated screen (no modal, no underlying GameScreen)
    await user.click(screen.getByRole("button", { name: /ランチラッシュ/ }));
    expect(screen.getByTestId("lunch-rush-screen")).toBeInTheDocument();
    expect(document.querySelector(".mission-overlay")).toBeNull();
    expect(document.querySelector(".game-screen")).toBeNull();
    await user.click(screen.getByRole("button", { name: /ホーム/ }));
    expect(screen.queryByTestId("lunch-rush-screen")).toBeNull();
    expect(document.querySelector(".home-screen")).toBeInTheDocument();
  });

  it("confirmation dialogs (Settings reset confirm) are distinct from info sheets and do NOT close on backdrop tap", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(within(screen.getByTestId("home-tab-bar")).getByRole("button", { name: "設定" }));
    await user.click(screen.getByRole("button", { name: "ゲームデータをリセット" }));

    const confirmBackdrop = screen.getByTestId("settings-reset-confirm");
    expect(confirmBackdrop).toHaveAttribute("data-modal-kind", "confirm");
    expect(within(confirmBackdrop).getByRole("alertdialog")).toBeInTheDocument();
    expect(confirmBackdrop.querySelector('[data-modal-close="x"]')).toBeNull();

    // Tapping backdrop must NOT dismiss the confirmation dialog
    fireEvent.click(confirmBackdrop);
    expect(screen.getByTestId("settings-reset-confirm")).toBeInTheDocument();

    // Explicit Cancel dismisses it safely
    await user.click(within(confirmBackdrop).getByRole("button", { name: "キャンセル" }));
    expect(screen.queryByTestId("settings-reset-confirm")).toBeNull();
  });

  it("responds naturally to browser popstate back navigation across tabs and modals", async () => {
    const user = userEvent.setup();
    render(<App />);

    const homeHistoryState = window.history.state;
    await user.click(within(screen.getByTestId("home-tab-bar")).getByRole("button", { name: /更新情報/ }));
    const changelogHistoryState = window.history.state;
    expect(screen.getByTestId("changelog-screen")).toBeInTheDocument();

    await user.click(within(screen.getByTestId("home-tab-bar")).getByRole("button", { name: "市場" }));
    expect(screen.getByTestId("shop-screen")).toBeInTheDocument();

    // Simulate browser Back -> returns to 更新情報
    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate", { state: changelogHistoryState }));
    });
    expect(screen.getByTestId("changelog-screen")).toBeInTheDocument();

    // Simulate browser Back -> returns to HOME
    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate", { state: homeHistoryState }));
    });
    expect(document.querySelector(".home-screen")).toBeInTheDocument();
  });
});
