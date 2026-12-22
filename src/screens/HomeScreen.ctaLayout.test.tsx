import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { HomeScreen } from "./HomeScreen";
import { EMPTY_DEX } from "../state/dex";
import { FRESH_HOME_SHOP_PROPS } from "./homeScreenTestFixtures";

afterEach(cleanup);

/**
 * Phase 5 (Q11 V2, K8): shop HOME 1+3 CTA layout before and after the first developed menu.
 * Row-major DOM order stays 注文を受ける / メニュー開発 / ランチラッシュ / 特別注文; before the first
 * menu is developed, メニュー開発 also takes primary lead emphasis and ランチラッシュ is LOCKED.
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
      onOpenDinner={vi.fn()}
      onOpenDex={vi.fn()}
      onOpenShop={vi.fn()}
      onOpenSettings={vi.fn()}
    />,
  );
  return Array.from(document.querySelectorAll<HTMLButtonElement>(".home-cta-row .cta-button"));
}

describe("HomeScreen CTA layout (1+3 grid)", () => {
  it("fresh save: 注文を受ける + lead メニュー開発, 特別注文, and LOCKED ランチラッシュ", () => {
    const [order, develop, rush, dinner] = renderHome(true);
    expect(screen.getAllByRole("button", { name: "市場" })).toHaveLength(1);
    expect(screen.getByTestId("home-tab-bar")).toContainElement(screen.getByTestId("home-action-shop"));
    expect(order).toHaveTextContent("注文を受ける");
    expect(order).toHaveClass("cta-button--primary", "cta-button--home");
    expect(order).toBeEnabled();
    expect(develop).toHaveTextContent("メニュー開発");
    expect(develop).toHaveClass("cta-button--primary", "cta-button--free-cook", "cta-button--free-cook-lead");
    expect(dinner).toHaveTextContent("特別注文");
    expect(dinner).toHaveClass("cta-button--secondary", "cta-button--home-secondary");
    expect(rush).toHaveTextContent("ランチラッシュ");
    expect(rush).toBeDisabled();
    expect(screen.getByText(/まずメニューを1品開発しよう/)).toBeInTheDocument();
  });

  it("after the first menu: primary 注文を受ける, secondary メニュー開発 and 特別注文, enabled ランチラッシュ", () => {
    const [order, develop, rush, dinner] = renderHome(false);
    expect(screen.getAllByRole("button", { name: "市場" })).toHaveLength(1);
    expect(screen.getByTestId("home-tab-bar")).toContainElement(screen.getByTestId("home-action-shop"));
    expect(order).toHaveTextContent("注文を受ける");
    expect(order).toHaveClass("cta-button--primary", "cta-button--home");
    expect(develop).toHaveTextContent("メニュー開発");
    expect(develop).toHaveClass("cta-button--secondary", "cta-button--free-cook");
    expect(develop).not.toHaveClass("cta-button--free-cook-lead");
    expect(dinner).toHaveTextContent("特別注文");
    expect(rush).toHaveTextContent("ランチラッシュ");
    expect(rush).toBeEnabled();
    expect(screen.queryByText(/まずメニューを1品開発しよう/)).toBeNull();
  });

  it("Issue #1134: renders the research hint disclosure chevron as a decorative UiIcon SVG without raw ›", () => {
    renderHome(false);
    const hint = document.querySelector<HTMLButtonElement>(".home-research-hint")!;
    expect(hint).not.toBeNull();
    expect(hint.textContent).not.toContain("›");
    expect(hint.querySelector('.home-research-hint__chevron[aria-hidden="true"] [data-ui-icon="disclosureRight"][aria-hidden="true"] svg')).not.toBeNull();
  });
});
