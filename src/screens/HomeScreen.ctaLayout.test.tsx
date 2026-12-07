import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { HomeScreen } from "./HomeScreen";
import { EMPTY_DEX } from "../state/dex";

afterEach(cleanup);

/**
 * Phase 5 (Q11 V2, K8): shop HOME 2x2 CTA layout before and after the first developed menu.
 * Row-major DOM order stays 注文を受ける / メニュー開発 / 市場 / ランチラッシュ; before the first
 * menu is developed, メニュー開発 also takes primary lead emphasis and ランチラッシュ is LOCKED.
 */
function renderHome(lunchRushLocked: boolean) {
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
      lunchRushLocked={lunchRushLocked}
      onOpenDex={vi.fn()}
      onOpenShop={vi.fn()}
      onOpenInventory={vi.fn()}
      onOpenSettings={vi.fn()}
      onOpenRanking={vi.fn()}
    />,
  );
  return Array.from(document.querySelectorAll<HTMLButtonElement>(".home-cta-row .cta-button"));
}

describe("HomeScreen CTA layout (shop 2x2 grid)", () => {
  it("fresh save: 注文を受ける + lead メニュー開発, 市場, and LOCKED ランチラッシュ", () => {
    const [order, develop, shop, rush] = renderHome(true);
    expect(order).toHaveTextContent("注文を受ける");
    expect(order).toHaveClass("cta-button--primary", "cta-button--home");
    expect(order).toBeEnabled();
    expect(develop).toHaveTextContent("メニュー開発");
    expect(develop).toHaveClass("cta-button--primary", "cta-button--free-cook", "cta-button--free-cook-lead");
    expect(shop).toHaveTextContent("市場");
    expect(shop).toHaveClass("cta-button--secondary", "cta-button--home-secondary");
    expect(rush).toHaveTextContent("ランチラッシュ");
    expect(rush).toBeDisabled();
    expect(screen.getByText(/まずメニューを1品開発しよう/)).toBeInTheDocument();
  });

  it("after the first menu: primary 注文を受ける, secondary メニュー開発 and 市場, enabled ランチラッシュ", () => {
    const [order, develop, shop, rush] = renderHome(false);
    expect(order).toHaveTextContent("注文を受ける");
    expect(order).toHaveClass("cta-button--primary", "cta-button--home");
    expect(develop).toHaveTextContent("メニュー開発");
    expect(develop).toHaveClass("cta-button--secondary", "cta-button--free-cook");
    expect(develop).not.toHaveClass("cta-button--free-cook-lead");
    expect(shop).toHaveTextContent("市場");
    expect(rush).toHaveTextContent("ランチラッシュ");
    expect(rush).toBeEnabled();
    expect(screen.queryByText(/まずメニューを1品開発しよう/)).toBeNull();
  });
});
