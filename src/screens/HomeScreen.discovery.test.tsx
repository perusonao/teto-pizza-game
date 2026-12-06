import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { HomeScreen } from "./HomeScreen";
import { homeBubbleJa } from "../state/homeBubble";
import { EMPTY_DEX } from "../state/dex";
import { RECIPES } from "../data/recipes";
import { newShopMaterialCount } from "../state/materialEntitlement";
import { STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { shopReputationStatus } from "../logic/progression/shopStatus";
import { EMPTY_SHOP_PROGRESS } from "../logic/progression/shopProgress";

afterEach(cleanup);

/**
 * Phase 5 (Q11 V2, K8): shop HOME badges, bubble priority (never leaking recipe names),
 * 2x2 CTA DOM order, and `newShopMaterialCount`.
 */
function renderHome(p: { newShopMaterialCount?: number; dexHasNew?: boolean; discoverableCount?: number; locked?: boolean }) {
  render(
    <HomeScreen
      pitzBalance={0}
      dex={EMPTY_DEX}
      ownedIngredientCount={3}
      totalIngredientCount={29}
      onStartFreePlay={vi.fn()}
      onTakeOrder={vi.fn()}
      onStartLunchRush={vi.fn()}
      onStartFreeCook={vi.fn()}
      lunchRushLocked={p.locked ?? false}
      onOpenDex={vi.fn()}
      onOpenShop={vi.fn()}
      onOpenInventory={vi.fn()}
      onOpenSettings={vi.fn()}
      onOpenRanking={vi.fn()}
      shopStatus={shopReputationStatus(EMPTY_SHOP_PROGRESS)}
      newShopMaterialCount={p.newShopMaterialCount}
      dexHasNew={p.dexHasNew}
      discoverableCount={p.discoverableCount}
    />,
  );
}

describe("HOME badges and bubble (shop model)", () => {
  it("status bar Dex button shows NEW only while dexHasNew is true", () => {
    renderHome({ newShopMaterialCount: 2, dexHasNew: true });
    expect(within(screen.getByRole("button", { name: /ピザ図鑑を開く/ })).getByText("NEW")).toBeInTheDocument();
    cleanup();
    renderHome({});
    expect(document.querySelectorAll(".home-menu__badge")).toHaveLength(0);
  });

  it("bubble priority: Dex 0 -> NEW Shop material -> DISCOVERABLE -> default, never a recipe name", () => {
    const cases = [
      [{ lunchRushLocked: true, newShopMaterialCount: 1, discoverableCount: 1 }, "まずはメニュー開発で最初の1枚を見つけよう！"],
      [{ lunchRushLocked: false, newShopMaterialCount: 1, discoverableCount: 1 }, "市場に新しい材料が入ったよ！"],
      [{ lunchRushLocked: false, newShopMaterialCount: 0, discoverableCount: 2 }, "今の材料で新しいピザが作れるかも！"],
      [{ lunchRushLocked: false, newShopMaterialCount: 0, discoverableCount: 0 }, "今日はどんなピザを作ろう？"],
    ] as const;
    for (const [input, text] of cases) {
      expect(homeBubbleJa(input)).toBe(text);
      for (const r of RECIPES) expect(text).not.toContain(r.nameJa);
    }
    renderHome({ discoverableCount: 1 });
    // Issue #959: shop HOME renders the stage hero without the legacy bubble.
    expect(document.querySelector(".home-hero--stage")).toBeInTheDocument();
    expect(document.querySelector(".home-hero__bubble")).toBeNull();
  });

  it("the 2x2 CTA DOM order is unchanged by the badges", () => {
    renderHome({ newShopMaterialCount: 3, dexHasNew: true, locked: true });
    const ctas = Array.from(document.querySelectorAll(".home-cta-row .cta-button")).map((b) => b.textContent);
    expect(ctas).toEqual(["🧾 注文を受ける", "🎨 メニュー開発", "🛒 市場", "⏱️ ランチラッシュ"]);
  });

  it("newShopMaterialCount counts unlocked-but-not-bought finite materials only", () => {
    expect(newShopMaterialCount([...STARTER_INGREDIENT_IDS], ["egg", "bacon"])).toBe(2);
    expect(newShopMaterialCount([...STARTER_INGREDIENT_IDS, "egg"], ["egg", "bacon"])).toBe(1);
    expect(newShopMaterialCount([...STARTER_INGREDIENT_IDS], [...STARTER_INGREDIENT_IDS])).toBe(0);
  });
});
