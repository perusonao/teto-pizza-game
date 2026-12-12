/** 店の規模 P3（M-7）: 仕入れ枠の外の食材の見せ方（市場・食材庫）。 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getIngredient, INGREDIENTS, STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { EMPTY_DEX } from "../state/dex";
import { ShopScaleBody, type ShopScaleBodyProps } from "./ShopScaleBody";

afterEach(cleanup);

const [inside, outside] = INGREDIENTS.filter((i) => i.unlockCondition).map((i) => i.id);

function renderBody(props: Partial<ShopScaleBodyProps> = {}) {
  render(
    <ShopScaleBody
      dex={EMPTY_DEX}
      ownedIngredientIds={[...STARTER_INGREDIENT_IDS, inside, outside]}
      unlockedForShopIngredientIds={[inside, outside]}
      pitzBalance={1000}
      inventory={{ [inside]: 5, [outside]: 5 }}
      starterStock={{}}
      nowMs={0}
      highlightIngredientIds={[]}
      onPurchaseCart={vi.fn()}
      {...props}
    />,
  );
}

const supply = (onEdit = vi.fn()) => ({ restrictionIds: [inside], selected: 1, slots: 10, onEdit });
const card = (id: string) => document.querySelector<HTMLElement>(`[data-testid="pantry-grid"] [data-ingredient-id="${id}"]`)!;

describe("仕入れ枠の外の食材", () => {
  it("市場の見出しに入れ替えの入口があり、注文に要る枠外の材料は理由を伝える", () => {
    const onEdit = vi.fn();
    renderBody({ supply: supply(onEdit), highlightIngredientIds: [outside] });
    expect(screen.getByTestId("shop-outside-supply").textContent).toContain(getIngredient(outside)!.nameJa);
    fireEvent.click(screen.getByTestId("market-edit-supply"));
    expect(onEdit).toHaveBeenCalled();
  });

  it("食材庫には印つきで残り、メニューから入れ替えを開ける。市場で買うは出ない", () => {
    const onEdit = vi.fn();
    renderBody({ supply: supply(onEdit) });
    fireEvent.click(screen.getByTestId("shop-pane-tab-pantry"));
    expect(card(outside).getAttribute("data-outside-supply")).toBe("true");
    expect(card(inside).getAttribute("data-outside-supply")).toBeNull();
    fireEvent.click(card(outside));
    expect(screen.queryByTestId("pantry-menu-buy")).toBeNull();
    fireEvent.click(screen.getByTestId("pantry-menu-edit-supply"));
    expect(onEdit).toHaveBeenCalled();
  });

  it("仕入れ枠が無い（P2 のまま）ときは、印も入口も出ない", () => {
    renderBody({ highlightIngredientIds: [outside] });
    expect(screen.queryByTestId("market-edit-supply")).toBeNull();
    expect(screen.queryByTestId("shop-outside-supply")).toBeNull();
    fireEvent.click(screen.getByTestId("shop-pane-tab-pantry"));
    expect(card(outside).getAttribute("data-outside-supply")).toBeNull();
  });
});
