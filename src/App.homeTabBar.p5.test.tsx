import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";
import { STARTER_INGREDIENT_IDS } from "./data/ingredients";
import { SAVE_STORAGE_KEY } from "./state/persistence";


// 2026-12-13: 常連／店の規模は本番 ON。このテストは旧（OFF）経路の回帰として、両フラグを OFF に固定する。
vi.mock("./state/shopScaleFlag", () => import("./test/legacyShopScaleOff"));
vi.mock("./state/regularsFlag", () => import("./test/legacyRegularsOff"));

/**
 * Phase 4 UI P5 (M4 / Q5(a), Owner 2026-12-01): HOME under the shop model (the production default) is 看板・情報カード・ヒーロー・
 * 2x2 (+ the 特別注文 card) and a bottom tab bar ホーム／更新情報／仕入れ／設定. Every entry that left HOME is still reachable:
 * 図鑑 -> the info card, 材料 -> inside 仕入れ, ランキング -> the Lunch Rush intro, 練習 -> the Dex (only once a menu exists),
 * 更新情報 and 設定.
 */

function seedMenuSave(): void {
  window.localStorage.setItem(
    SAVE_STORAGE_KEY,
    JSON.stringify({
      schemaVersion: 2,
      dex: [{ recipeId: "margherita", discovered: true, bestScore: 70, bestStars: 3, timesMade: 1 }],
      pitzBalance: 100,
      ownedIngredientIds: [...STARTER_INGREDIENT_IDS],
      missionBest: {},
      inventory: Object.fromEntries(STARTER_INGREDIENT_IDS.map((id) => [id, 30])),
    }),
  );
}

beforeEach(() => window.localStorage.clear());
afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe("P5 HOME (shop model): what stays on HOME", () => {
  it("a fresh save shows the sign, info card, hero, the 2x2, the 特別注文 card and the tab bar -- nothing else", () => {
    render(<App />);
    expect(screen.getByTestId("home-sign")).toBeInTheDocument();
    expect(screen.getByTestId("home-reputation")).toBeInTheDocument();
    expect(document.querySelector(".home-hero")).toBeInTheDocument();
    expect(screen.getByTestId("home-actions")).toBeInTheDocument();
    const cards = Array.from(document.querySelectorAll(".home-menu__card"));
    expect(cards).toHaveLength(1);
    expect(cards[0]).toHaveClass("home-menu__card--dinner");
    expect(document.querySelector(".home-footer")).toBeNull();
    expect(document.querySelector(".app-header__settings-button")).toBeNull();
    expect(screen.queryByRole("button", { name: /メニューから選んで練習する/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /^🏆|ランキング$/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /お店/ })).toBeNull();

    const bar = screen.getByTestId("home-tab-bar");
    const tabs = within(bar).getAllByRole("button");
    // #1134: each tab carries a dedicated SVG icon (no emoji); the text is the label alone.
    expect(tabs.map((tab) => tab.textContent)).toEqual(["ホーム", "更新情報", "市場", "設定"]);
    expect(tabs.map((tab) => tab.querySelector("[data-ui-icon]")?.getAttribute("data-ui-icon"))).toEqual([
      "home",
      "bell",
      "bag",
      "gear",
    ]);
    expect(tabs.map((tab) => tab.querySelector("[data-ui-icon]")?.closest("[aria-hidden=true]") !== null)).toEqual([
      true,
      true,
      true,
      true,
    ]);
    expect(within(bar).getByRole("button", { name: "ホーム" })).toHaveAttribute("aria-current", "page");
  });

  it("a fresh save still has its first step: the three actions stay, 注文を受ける leads, and 市場 lives only in the tab bar", () => {
    render(<App />);
    const actions = screen.getByTestId("home-actions");
    expect(within(actions).getByRole("button", { name: /注文を受ける/ })).toHaveClass("cta-button--primary");
    for (const name of [/メニュー開発/, /ランチラッシュ/]) {
      expect(within(actions).getByRole("button", { name })).toBeInTheDocument();
    }
    expect(within(actions).queryByRole("button", { name: /市場/ })).toBeNull();
    expect(screen.getAllByRole("button", { name: "市場" })).toHaveLength(1);
  });
});

describe("P5 HOME (shop model): every moved entry is reachable", () => {
  it("更新情報 transitions to the 更新情報 tab screen", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(within(screen.getByTestId("home-tab-bar")).getByRole("button", { name: /更新情報/ }));
    expect(screen.getByTestId("changelog-screen")).toBeInTheDocument();
    expect(document.querySelector(".dex-overlay")).toBeNull();
    expect(within(screen.getByTestId("home-tab-bar")).getByRole("button", { name: /更新情報/ })).toHaveAttribute("aria-current", "page");
  });

  it("設定 transitions to the settings tab screen", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(within(screen.getByTestId("home-tab-bar")).getByRole("button", { name: "設定" }));
    expect(screen.getByTestId("settings-screen")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /設定/ })).toBeInTheDocument();
    expect(within(screen.getByTestId("home-tab-bar")).getByRole("button", { name: "設定" })).toHaveAttribute("aria-current", "page");
  });

  it("the single 市場 tab opens the 市場 screen, titled 市場, with the owned materials inside", async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(screen.getAllByRole("button", { name: "市場" })).toHaveLength(1);
    await user.click(within(screen.getByTestId("home-tab-bar")).getByRole("button", { name: "市場" }));
    expect(screen.getByTestId("shop-screen")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /市場/ })).toBeInTheDocument();
    expect(document.querySelector(".dex-overlay")).toBeNull();
    await user.click(within(screen.getByTestId("home-tab-bar")).getByRole("button", { name: "ホーム" }));
    await user.click(screen.getByTestId("home-action-shop"));
    expect(screen.getByTestId("shop-screen")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /市場/ })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /持っている材料/ }));
    expect(document.querySelector(".inventory-overlay__panel")).toBeInTheDocument();
    expect(document.querySelectorAll(".dex-overlay")).toHaveLength(1);
  });

  it("the info card's メニュー opens the ピザ図鑑", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: /ピザ図鑑を開く/ }));
    expect(screen.getByRole("heading", { name: "ピザ図鑑" })).toBeInTheDocument();
  });

  it("練習: absent from the Dex before the first menu (fresh save)", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: /ピザ図鑑を開く/ }));
    expect(screen.queryByRole("button", { name: /メニューから選んで練習する/ })).toBeNull();
  });

  it("練習: with a menu, the Dex's link opens the practice picker", async () => {
    seedMenuSave();
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: /ピザ図鑑を開く/ }));
    await user.click(screen.getByRole("button", { name: /メニューから選んで練習する/ }));
    expect(document.querySelector(".dex-overlay")).toBeNull();
    expect(screen.getByRole("heading", { name: "練習するピザを選ぼう！" })).toBeInTheDocument();
  });

  it("ランキング: integrated directly inside the dedicated Lunch Rush screen (no modal)", async () => {
    seedMenuSave();
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: /ランチラッシュ/ }));
    expect(screen.getByTestId("lunch-rush-screen")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /週間ランキング/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /ランキングを見る/ })).toBeNull();
    expect(document.querySelector(".dex-overlay.ranking-overlay")).toBeNull();
    expect(document.querySelector(".mission-overlay")).toBeNull();
  });

  it("特別注文: the wide card opens the mission select", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: /特別注文/ }));
    expect(document.querySelector(".home-screen")).toBeNull();
  });
});
