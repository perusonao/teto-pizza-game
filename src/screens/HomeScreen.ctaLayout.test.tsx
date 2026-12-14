import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { HomeScreen } from "./HomeScreen";
import { EMPTY_DEX } from "../state/dex";
import { FRESH_HOME_SHOP_PROPS } from "./homeScreenTestFixtures";

afterEach(cleanup);

/**
 * Phase 5 (Q11 V2, K8) + Issue #1221 P2-2: shop HOME 1+2 CTA layout before and after the first developed menu.
 * Row-major DOM order stays 注文を受ける / メニュー開発 / ランチラッシュ (市場 lives solely in HomeTabBar);
 * before the first menu is developed, メニュー開発 also takes primary lead emphasis and ランチラッシュ is LOCKED.
 */
function renderHome(lunchRushLocked: boolean) {
  render(
    <HomeScreen
      {...FRESH_HOME_SHOP_PROPS}
      pitzBalance={0}
      dex={EMPTY_DEX}
      onTakeOrder={vi.fn()}
      onStartLunchRush={vi.fn()}
      onStartFreeCook={vi.fn()}
      lunchRushLocked={lunchRushLocked}
      onOpenDex={vi.fn()}
      onOpenShop={vi.fn()}
      onOpenSettings={vi.fn()}
    />,
  );
  return Array.from(document.querySelectorAll<HTMLButtonElement>(".home-cta-row .cta-button"));
}

describe("HomeScreen CTA layout (shop 1+2 grid)", () => {
  it("fresh save: 注文を受ける + lead メニュー開発 and LOCKED ランチラッシュ, with 市場 only in the tab bar", () => {
    const buttons = renderHome(true);
    expect(buttons).toHaveLength(3);
    const [order, develop, rush] = buttons;
    expect(order).toHaveTextContent("注文を受ける");
    expect(order).toHaveClass("cta-button--primary", "cta-button--home");
    expect(order).toBeEnabled();
    expect(develop).toHaveTextContent("メニュー開発");
    expect(develop).toHaveClass("cta-button--primary", "cta-button--free-cook", "cta-button--free-cook-lead");
    expect(rush).toHaveTextContent("ランチラッシュ");
    expect(rush).toBeDisabled();
    expect(screen.getByText(/まずメニューを1品開発しよう/)).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "市場" })).toHaveLength(1);
    expect(screen.getByTestId("home-tab-bar")).toContainElement(screen.getByTestId("home-action-shop"));
  });

  it("after the first menu: primary 注文を受ける, secondary メニュー開発 and enabled ランチラッシュ, with no duplicate 市場", () => {
    const buttons = renderHome(false);
    expect(buttons).toHaveLength(3);
    const [order, develop, rush] = buttons;
    expect(order).toHaveTextContent("注文を受ける");
    expect(order).toHaveClass("cta-button--primary", "cta-button--home");
    expect(develop).toHaveTextContent("メニュー開発");
    expect(develop).toHaveClass("cta-button--secondary", "cta-button--free-cook");
    expect(develop).not.toHaveClass("cta-button--free-cook-lead");
    expect(rush).toHaveTextContent("ランチラッシュ");
    expect(rush).toBeEnabled();
    expect(screen.queryByText(/まずメニューを1品開発しよう/)).toBeNull();
    expect(screen.getAllByRole("button", { name: "市場" })).toHaveLength(1);
  });
});
