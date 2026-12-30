import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, within } from "@testing-library/react";
import { MarketPane, marketRows } from "./MarketPane";
import { INGREDIENTS, STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { starterStockMapOf } from "../state/starterPantry";
import { DEFAULT_SHOP_GROWTH_SAVE } from "../state/save/shopGrowthSave";
import { shopAt } from "../logic/testSupport/shopReach";

afterEach(cleanup);

function makeRows() {
  const allIds = INGREDIENTS.map((i) => i.id);
  const owned = [...STARTER_INGREDIENT_IDS, "mushroom", "curry-ketchup"];
  return marketRows({
    ownedIngredientIds: owned,
    unlockedForShopIngredientIds: allIds,
    inventory: { mushroom: 0, "curry-ketchup": 0 },
    starterStock: starterStockMapOf(DEFAULT_SHOP_GROWTH_SAVE),
    shop: shopAt(340),
  });
}

describe("Issue #1433: MarketPane pre-purchase pack quantity & cart preview", () => {
  it("shows 1-pack unit count before purchasing for both scatter toppings and sauces", () => {
    const rows = makeRows();
    const { container } = render(
      <MarketPane
        rows={rows}
        cart={{}}
        pitzBalance={1000}
        inventory={{ mushroom: 0, "curry-ketchup": 0 }}
        starterStock={starterStockMapOf(DEFAULT_SHOP_GROWTH_SAVE)}
        nowMs={1_000_000}
        highlightIds={[]}
        boughtPacks={{}}
        onSetPacks={vi.fn()}
      />,
    );

    const mushroomRow = container.querySelector<HTMLElement>('[data-ingredient-id="mushroom"]')!;
    expect(within(mushroomRow).getByTestId("market-pack")).toHaveTextContent("1パック 10ピザ分（30個）");
    expect(within(mushroomRow).queryByTestId("market-cart-preview")).toBeNull();

    const curryRow = container.querySelector<HTMLElement>('[data-ingredient-id="curry-ketchup"]')!;
    expect(within(curryRow).getByTestId("market-pack")).toHaveTextContent("1パック 10ピザ分（10回分）");
    expect(within(curryRow).queryByTestId("market-cart-preview")).toBeNull();
  });

  it("shows total pizzas and units in cart preview before pressing 買う", () => {
    const rows = makeRows();
    const { container } = render(
      <MarketPane
        rows={rows}
        cart={{ mushroom: 2, "curry-ketchup": 2 }}
        pitzBalance={1000}
        inventory={{ mushroom: 0, "curry-ketchup": 0 }}
        starterStock={starterStockMapOf(DEFAULT_SHOP_GROWTH_SAVE)}
        nowMs={1_000_000}
        highlightIds={[]}
        boughtPacks={{}}
        onSetPacks={vi.fn()}
      />,
    );

    const mushroomRow = container.querySelector<HTMLElement>('[data-ingredient-id="mushroom"]')!;
    expect(within(mushroomRow).getByTestId("market-cart-preview")).toHaveTextContent("カート：2パック（＋20ピザ分・60個）");

    const curryRow = container.querySelector<HTMLElement>('[data-ingredient-id="curry-ketchup"]')!;
    expect(within(curryRow).getByTestId("market-cart-preview")).toHaveTextContent("カート：2パック（＋20ピザ分・20回分）");
  });
});
