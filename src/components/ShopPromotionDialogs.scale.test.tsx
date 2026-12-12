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
    expect(screen.getByTestId("shop-promotion-slots").textContent).toContain("8品 → 16品");
    expect(screen.getByTestId("shop-promotion-slots").textContent).toContain("10種 → 20種");
    expect(screen.getByTestId("shop-promotion-grant").textContent).toContain("ピザ3枚分");
    fireEvent.click(screen.getByTestId("shop-promotion-review-menu"));
    fireEvent.click(screen.getByTestId("shop-promotion-review-supply"));
    expect(onReview.mock.calls).toEqual([["menu"], ["supply"]]);
  });

  it("OFF（通知に支給も枠も無い）では何も足さない", () => {
    render(<ShopPromotionDialog targetRank={3} stageOpening={null} bonusPitz={0} reputationGained={0} scale={{}} onClose={() => {}} />);
    expect(screen.queryByTestId("shop-promotion-scale")).toBeNull();
  });
});
