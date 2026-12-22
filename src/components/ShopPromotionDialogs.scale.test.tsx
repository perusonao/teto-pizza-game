import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(cleanup);
import { ShopPromotionDialog } from "./ShopPromotionDialogs";

const scale = {
  openingGrant: { pizzas: 3, items: [{ ingredientId: "bacon", units: 6 }] },
  slotGain: { menu: { from: 8, to: 16 }, supply: { from: 10, to: 20 } },
};

describe("店の規模 P4: 昇格の知らせ（枠が増えた・開店祝い）", () => {
  it("増えた枠と開店祝いを出し、見直すでメニュー／仕入れを開ける", () => {
    const onReview = vi.fn();
    render(<ShopPromotionDialog targetRank={3} stageOpening={null} bonusPitz={0} reputationGained={0} scale={scale} onReview={onReview} onClose={() => {}} />);
    const slots = screen.getByTestId("shop-promotion-slots");
    const grant = screen.getByTestId("shop-promotion-grant");
    expect(slots.textContent).toContain("8品 → 16品");
    expect(slots.textContent).toContain("10種 → 20種");
    expect(grant.textContent).toContain("ピザ3枚分");

    const menuSlot = slots.querySelector('[data-stage-opening="menu-slots"]');
    const supplySlot = slots.querySelector('[data-stage-opening="supply-slots"]');
    expect(menuSlot?.querySelector('[data-ui-icon="menu"][aria-hidden="true"] svg')).not.toBeNull();
    expect(supplySlot?.querySelector('[data-ui-icon="basket"][aria-hidden="true"] svg')).not.toBeNull();
    expect(grant.querySelector('[data-ui-icon="sparkle"][aria-hidden="true"] svg')).not.toBeNull();
    expect(slots.textContent).not.toMatch(/\u{1F4CB}|\u{1F9FA}/u);
    expect(grant.textContent).not.toContain("\u2728");

    fireEvent.click(screen.getByTestId("shop-promotion-review-menu"));
    fireEvent.click(screen.getByTestId("shop-promotion-review-supply"));
    expect(onReview.mock.calls).toEqual([["menu"], ["supply"]]);
  });

  it("OFF（通知に支給も枠も無い）では何も足さない", () => {
    render(<ShopPromotionDialog targetRank={3} stageOpening={null} bonusPitz={0} reputationGained={0} scale={{}} onClose={() => {}} />);
    expect(screen.queryByTestId("shop-promotion-scale")).toBeNull();
  });
});
