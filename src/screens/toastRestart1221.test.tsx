/**
 * Issue #1221（画面の見直し）: 自動で消える案内トーストは、もう一度押したら表示時間を数え直す。
 */
import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { EMPTY_DEX, registerScoreToDex } from "../state/dex";
import { EMPTY_INVENTORY } from "../state/inventory";
import type { OrderBoard, OrderBoardInputs } from "../state/orderBoard";
import { EMPTY_REGULARS_SAVE } from "../state/save/regularsSave";
import { OrderBoardScreen } from "./OrderBoardScreen";

const DEX = registerScoreToDex(EMPTY_DEX, "margherita", {
  matchScore: 90,
  ingredientScore: 90,
  placementScore: 90,
  bakeScore: 90,
  total: 90,
  stars: 4,
}).dex;
const BOARD: OrderBoard = { orders: [{ id: "board-1", recipeId: "margherita", condition: null }], nextSeq: 2 };
const INPUTS: OrderBoardInputs = {
  dex: DEX,
  ownedIngredientIds: STARTER_INGREDIENT_IDS,
  unlockedForShopIngredientIds: [],
  inventory: EMPTY_INVENTORY,
  pitzBalance: 0,
};
const tick = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("注文ボード: 断る権利が無いときのトースト", () => {
  it("もう一度「断る」を押すと、そこから 3.2 秒出る", () => {
    render(
      <OrderBoardScreen
        board={BOARD}
        inputs={INPUTS}
        regulars={{ ...EMPTY_REGULARS_SAVE, boardServed: 0, declineAt: 3 }}
        onDeclineOrder={vi.fn()}
        onTakeOrder={vi.fn()}
        onOpenShop={vi.fn()}
        onBack={vi.fn()}
      />,
    );
    const decline = screen.getByTestId("order-card-decline");
    fireEvent.click(decline);
    tick(3000);
    fireEvent.click(decline);
    tick(3000);
    expect(screen.getByTestId("order-board-toast")).toBeInTheDocument();
    tick(200);
    expect(screen.queryByTestId("order-board-toast")).toBeNull();
  });
});
