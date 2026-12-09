import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { HomeScreen } from "./HomeScreen";
import { EMPTY_DEX } from "../state/dex";
import { newShopMaterialCount } from "../state/materialEntitlement";
import { STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { FRESH_HOME_SHOP_PROPS } from "./homeScreenTestFixtures";

afterEach(cleanup);

/**
 * Phase 5 (Q11 V2, K8): shop HOME badges, the stage hero (no bubble), 2x2 CTA DOM order, and `newShopMaterialCount`.
 */
function renderHome(p: { dexHasNew?: boolean; locked?: boolean }) {
  render(
    <HomeScreen
      {...FRESH_HOME_SHOP_PROPS}
      pitzBalance={0}
      dex={EMPTY_DEX}
      onTakeOrder={vi.fn()}
      onStartLunchRush={vi.fn()}
      onStartFreeCook={vi.fn()}
      lunchRushLocked={p.locked ?? false}
      onOpenDex={vi.fn()}
      onOpenShop={vi.fn()}
      onOpenSettings={vi.fn()}
      dexHasNew={p.dexHasNew}
    />,
  );
}

describe("HOME badges and bubble (shop model)", () => {
  it("status bar Dex button shows NEW only while dexHasNew is true", () => {
    renderHome({ dexHasNew: true });
    expect(within(screen.getByRole("button", { name: /ピザ図鑑を開く/ })).getByText("NEW")).toBeInTheDocument();
    cleanup();
    renderHome({});
    expect(document.querySelectorAll(".home-menu__badge")).toHaveLength(0);
  });

  it("the hero is the stage illustration, with no speech bubble (#959)", () => {
    renderHome({});
    expect(document.querySelector(".home-hero--stage")).toBeInTheDocument();
    expect(document.querySelector(".home-hero__bubble")).toBeNull();
  });

  it("the 2x2 CTA DOM order is unchanged by the badges", () => {
    renderHome({ dexHasNew: true, locked: true });
    const ctas = Array.from(document.querySelectorAll(".home-cta-row .cta-button")).map((b) => b.textContent);
    expect(ctas).toEqual(["🧾 注文を受ける", "🎨 メニュー開発", "🛒 市場", "⏱️ ランチラッシュ"]);
  });

  it("newShopMaterialCount counts unlocked-but-not-bought finite materials only", () => {
    expect(newShopMaterialCount([...STARTER_INGREDIENT_IDS], ["egg", "bacon"])).toBe(2);
    expect(newShopMaterialCount([...STARTER_INGREDIENT_IDS, "egg"], ["egg", "bacon"])).toBe(1);
    expect(newShopMaterialCount([...STARTER_INGREDIENT_IDS], [...STARTER_INGREDIENT_IDS])).toBe(0);
  });
});
