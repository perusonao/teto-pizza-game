/**
 * Issue #1330: ブレックファストピザのモッツァレラ個数が注文ボード／見本と調理画面で一致しない件の回帰テスト。
 *
 * 現行 main では、必要個数の導出経路（`RECIPES` / `recipeMaterials` / `orderBoardCardView` /
 * `OrderBoardScreen` / `getPlayerReferencePizza` / `BREAKFAST_PIZZA_REFERENCE` / `buildHintLine`）
 * はすべてモッツァレラ = 2 で一致している。
 * 調理画面の材料ボタン（`IngredientTray`）に出る `×N` は「必要個数」ではなく「残り在庫数」
 * （`trayStockDisplay`、`SHOP_SCALE_ENABLED = true` 下の `starterStock`）であり、在庫が 3 のときに
 * `×3` と表示される（必要数 2 の不整合ではない）ことを固定する。
 */
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, within } from "@testing-library/react";
import { INGREDIENTS } from "./ingredients";
import { getRecipe } from "./recipes";
import { recipeMaterials } from "./recipeMaterials";
import { getPlayerReferencePizza } from "./playerReference";
import { BREAKFAST_PIZZA_REFERENCE } from "./referencePizza";
import { buildHintLine } from "./hints";
import { orderBoardCardView, type OrderBoardInputs } from "../state/orderBoard";
import { createEmptyPizza } from "../state/pizzaState";
import { OrderBoardScreen } from "../screens/OrderBoardScreen";
import { IngredientTray } from "../components/IngredientTray";

const ALL_IDS = INGREDIENTS.map((i) => i.id);
const BREAKFAST = getRecipe("breakfast-pizza")!;

afterEach(cleanup);

describe("Issue #1330: breakfast-pizza mozzarella count parity vs tray stock badge", () => {
  it("all required-count paths agree on mozzarella = 2", () => {
    const materials = recipeMaterials(BREAKFAST);
    const mozz = materials.find((m) => m.ingredientId === "mozzarella")!;
    expect(mozz.minCount).toBe(2);
    expect(mozz.need).toBe(2);
    expect(mozz.pieceCount).toBe(2);

    const playerRef = getPlayerReferencePizza(BREAKFAST);
    const playerRefMozz = playerRef.pieceGroups.find((g) => g.ingredientId === "mozzarella")!;
    expect(playerRefMozz.positions).toHaveLength(2);

    const scoringRefMozz = BREAKFAST_PIZZA_REFERENCE.pieceGroups.find((g) => g.ingredientId === "mozzarella")!;
    expect(scoringRefMozz.positions).toHaveLength(2);

    const inputs: OrderBoardInputs = {
      dex: {} as OrderBoardInputs["dex"],
      ownedIngredientIds: ALL_IDS,
      unlockedForShopIngredientIds: ALL_IDS,
      inventory: { egg: 10, bacon: 10 },
      starterStock: { "tomato-sauce": 10, mozzarella: 3, basil: 10 },
      pitzBalance: 500,
    };
    const card = orderBoardCardView({ id: "board-1", recipeId: BREAKFAST.id, condition: null }, inputs, 1)!;
    const cardMozz = card.ingredients.find((i) => i.ingredientId === "mozzarella")!;
    expect(cardMozz.need).toBe(2);
    expect(cardMozz.have).toBe(3);
    expect(cardMozz.ok).toBe(true);

    // OrderBoardScreen renders both stock (3) and required count (2) explicitly.
    const board = { orders: [{ id: "board-1", recipeId: BREAKFAST.id, condition: null }], nextSeq: 2 };
    const { container } = render(
      <OrderBoardScreen board={board} inputs={inputs} onTakeOrder={vi.fn()} onOpenShop={vi.fn()} onBack={vi.fn()} />,
    );
    expect(container.querySelector('li[data-ingredient-id="mozzarella"]')).toHaveTextContent("在庫3／必要2");

    // Step hint treats 1 mozzarella as missing and 2 mozzarella as satisfied.
    const oneMozz = {
      ...createEmptyPizza(),
      toppings: [{ id: "t-1", ingredientId: "mozzarella", x: 35, y: 40, rotation: 0 }],
    };
    const twoMozz = {
      ...createEmptyPizza(),
      toppings: [
        { id: "t-1", ingredientId: "mozzarella", x: 35, y: 40, rotation: 0 },
        { id: "t-2", ingredientId: "mozzarella", x: 65, y: 40, rotation: 0 },
      ],
    };
    expect(buildHintLine(BREAKFAST, oneMozz, "CHEESE", false).textJa).toContain("モッツァレラ");
    expect(buildHintLine(BREAKFAST, twoMozz, "CHEESE", false).textJa).toContain("チーズがのったよ");
  });

  it("IngredientTray shows remaining stock (×3 when starterStock is 3), not required count (2)", () => {
    const starterStock = { "tomato-sauce": 10, mozzarella: 3, basil: 10 };
    const { container, rerender } = render(
      <IngredientTray
        activeCategory="cheese"
        selectedIngredientId="mozzarella"
        onSelectIngredient={vi.fn()}
        ownedIngredientIds={ALL_IDS}
        recipe={BREAKFAST}
        inventory={{ egg: 10, bacon: 10 }}
        starterStock={starterStock}
        pizza={createEmptyPizza()}
      />,
    );
    const chip = container.querySelector("button.ingredient-chip") as HTMLButtonElement;
    expect(within(chip).getByText("モッツァレラ")).toBeInTheDocument();
    expect(within(chip).getByText("×3")).toBeInTheDocument();

    // Placing 1 piece decrements the stock badge 3 -> 2 (display tracks remaining stock).
    const afterOne = {
      ...createEmptyPizza(),
      toppings: [{ id: "t-1", ingredientId: "mozzarella", x: 35, y: 40, rotation: 0 }],
    };
    rerender(
      <IngredientTray
        activeCategory="cheese"
        selectedIngredientId="mozzarella"
        onSelectIngredient={vi.fn()}
        ownedIngredientIds={ALL_IDS}
        recipe={BREAKFAST}
        inventory={{ egg: 10, bacon: 10 }}
        starterStock={starterStock}
        pizza={afterOne}
      />,
    );
    expect(within(chip).getByText("×2")).toBeInTheDocument();
  });
});
