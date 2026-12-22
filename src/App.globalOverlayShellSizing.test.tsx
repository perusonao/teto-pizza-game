import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";
import { WeeklyRankingOverlay } from "./components/WeeklyRankingOverlay";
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
 * HOME Global Overlay size consistency: Dex/Shop/Inventory each open a `.dex-overlay__panel`
 * whose own outer box (`.dex-overlay__panel`'s className/attributes) never varies with how much
 * content it holds -- only a nested `.dex-overlay__body` (the scrollable region) grows/shrinks/
 * scrolls. This file asserts that structural invariant through the real `App` (mirrors this
 * codebase's own App.inventoryOverlay.test.tsx convention) -- jsdom doesn't compute real CSS
 * layout, so actual pixel geometry (top/bottom/height/width at 390x844 and 360px width) is
 * verified separately via a browser screenshot pass (see
 * docs/reports/TETO_GLOBAL-OVERLAY-SIZE-CONSISTENCY_Result.md), not here.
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

/** Every direct child of `.dex-overlay__panel` must be exactly the fixed header + the one
 *  scrollable body wrapper -- never a third element, and never the variable-length list/grid
 *  itself sitting directly in the panel (which would let its intrinsic height drive the panel's
 *  own box, reproducing the original bug). */
function expectPanelShellShape(panel: HTMLElement, { tabBar = false }: { tabBar?: boolean } = {}): void {
  const children = Array.from(panel.children);
  // Issue #1282: a Dex opened from a footer tab adds exactly one more fixed row -- the bottom tab bar.
  expect(children).toHaveLength(tabBar ? 3 : 2);
  expect(children[0]).toHaveClass("dex-overlay__header");
  expect(children[1]).toHaveClass("dex-overlay__body");
  if (tabBar) expect(children[2]).toHaveClass("home-tab-bar");
}

describe("HOME Global Overlay shell sizing (Dex/Shop/Inventory share one rule)", () => {
  it("Dex overlay panel uses the shared shell: fixed header + one scrollable body, nothing else", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: /ピザ図鑑/ }));
    const panel = document.querySelector<HTMLElement>(".dex-overlay__panel")!;
    expect(panel).toBeInTheDocument();
    // Opened from HOME (a tab screen) => the tab variant: header + body + footer tab bar (Issue #1282).
    expectPanelShellShape(panel, { tabBar: true });
    // The variable-length recipe list lives inside the scrollable body, not directly in the panel.
    expect(panel.querySelector(":scope > .dex-overlay__list")).not.toBeInTheDocument();
    // W1-f: one list per chapter section, all inside the scrollable body.
    expect(panel.querySelector(".dex-overlay__body > .dex-overlay__chapter > .dex-overlay__list")).toBeInTheDocument();
  });

  it("Shop screen uses the tabbed screen shell: fixed header + scrollable body + bottom tab bar", async () => {
    const user = userEvent.setup();
    render(<App />);
    await openShopFromHome(user);
    const panel = document.querySelector<HTMLElement>(".shop-overlay__panel")!;
    expect(panel).toBeInTheDocument();
    expect(panel).toHaveClass("tab-screen");
    const children = Array.from(panel.children);
    expect(children).toHaveLength(3);
    expect(children[0]).toHaveClass("dex-overlay__header");
    expect(children[1]).toHaveClass("dex-overlay__body");
    expect(children[2]).toHaveClass("home-tab-bar");
    expect(panel.querySelector(":scope > .shop-overlay__list")).not.toBeInTheDocument();
  });

  it("Weekly Ranking overlay panel (used from Lunch Rush RESULT) uses the same shared shell as Dex/Inventory", () => {
    // Visual Polish 2.0B (Fresh Audit P1-3) + Issue #1070: Lunch Rush entry moved to the dedicated
    // LunchRushScreen, while Lunch Rush RESULT's 「ランキングを見る」 still opens WeeklyRankingOverlay
    // on top of MissionResultOverlay using this shared bottom-sheet shell + z-index modifier.
    render(<WeeklyRankingOverlay onClose={() => {}} />);
    const panel = document.querySelector<HTMLElement>(".dex-overlay__panel")!;
    expect(panel).toBeInTheDocument();
    expect(panel).toHaveClass("ranking-overlay__panel");
    expectPanelShellShape(panel);
    const backdrop = document.querySelector(".dex-overlay.ranking-overlay");
    expect(backdrop).toBeInTheDocument();
  });

  it("Inventory overlay panel uses the same shared shell as Dex/Shop", async () => {
    const user = userEvent.setup();
    render(<App />);
    await openInventoryFromHome(user);
    const panel = document.querySelector<HTMLElement>(".dex-overlay__panel")!;
    expect(panel).toBeInTheDocument();
    expect(panel).toHaveClass("inventory-overlay__panel");
    expectPanelShellShape(panel);
    expect(panel.querySelector(":scope > .inventory-grid")).not.toBeInTheDocument();
  });

  it("switching Inventory shelf chips (すべて -> ソース, 3 items) never changes the panel's own class list", async () => {
    // すべて (owned Starter set) has more entries than ソース (only tomato-sauce among Starters) --
    // exactly the "内容が3件しかない" case from the bug report.
    const user = userEvent.setup();
    render(<App />);
    await openInventoryFromHome(user);
    const overlay = document.querySelector<HTMLElement>(".dex-overlay")!;
    const panel = overlay.querySelector<HTMLElement>(".dex-overlay__panel")!;
    const classNameBefore = panel.className;
    const childCountBefore = panel.children.length;

    await user.click(within(overlay).getByRole("button", { name: "ソース" }));
    expect(panel.className).toBe(classNameBefore);
    expect(panel.children.length).toBe(childCountBefore);
    expectPanelShellShape(panel);

    await user.click(within(overlay).getByRole("button", { name: "チーズ" }));
    expect(panel.className).toBe(classNameBefore);
    expect(panel.children.length).toBe(childCountBefore);
    expectPanelShellShape(panel);

    await user.click(within(overlay).getByRole("button", { name: "具材" }));
    expect(panel.className).toBe(classNameBefore);
    expect(panel.children.length).toBe(childCountBefore);
    expectPanelShellShape(panel);

    await user.click(within(within(overlay).getByRole("group", { name: "材料の大分類" })).getByRole("button", { name: "すべて" }));
    expect(panel.className).toBe(classNameBefore);
    expect(panel.children.length).toBe(childCountBefore);
    expectPanelShellShape(panel);
  });

  it("Inventory category switching keeps the panel element itself identical (same node), only its body content changes", async () => {
    seedSaveV2({ ownedIngredientIds: [...STARTER_INGREDIENT_IDS, "onion"], inventory: { onion: 5 } });
    const user = userEvent.setup();
    render(<App />);
    await openInventoryFromHome(user);
    const overlay = document.querySelector<HTMLElement>(".dex-overlay")!;
    const panel = overlay.querySelector<HTMLElement>(".dex-overlay__panel")!;

    // 3 items under ソース (small content) vs すべて (larger content, includes onion under topping).
    await user.click(within(overlay).getByRole("button", { name: "ソース" }));
    const soleCardsUnderSauce = overlay.querySelectorAll(".inventory-card").length;
    expect(soleCardsUnderSauce).toBeGreaterThan(0);
    // Same panel node survives the re-render -- React reconciles in place, it never remounts.
    expect(overlay.querySelector(".dex-overlay__panel")).toBe(panel);

    await user.click(within(overlay).getByRole("button", { name: "すべて" }));
    expect(overlay.querySelector(".dex-overlay__panel")).toBe(panel);
  });
});
