import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

afterEach(cleanup);
import { STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { EMPTY_DEX, registerScoreToDex } from "../state/dex";
import { EMPTY_INVENTORY } from "../state/inventory";
import type { OrderBoard, OrderBoardInputs } from "../state/orderBoard";
import { OrderBoardScreen } from "./OrderBoardScreen";

const MARGHERITA_DEX = registerScoreToDex(EMPTY_DEX, "margherita", {
  matchScore: 90,
  ingredientScore: 90,
  placementScore: 90,
  bakeScore: 90,
  total: 90,
  stars: 4,
}).dex;

const BOARD: OrderBoard = {
  orders: [{ id: "board-1", recipeId: "margherita", condition: null }],
  nextSeq: 2,
};

function inputs(overrides: Partial<OrderBoardInputs> = {}): OrderBoardInputs {
  return {
    dex: MARGHERITA_DEX,
    ownedIngredientIds: STARTER_INGREDIENT_IDS,
    unlockedForShopIngredientIds: [],
    inventory: EMPTY_INVENTORY,
    pitzBalance: 0,
    ...overrides,
  };
}

describe("OrderBoardScreen P1-b: starter refill wait display", () => {
  it("renders no refill wait banner when starterRefillWait is null (flag OFF)", () => {
    render(
      <OrderBoardScreen
        board={BOARD}
        inputs={inputs()}
        starterRefillWait={null}
        onTakeOrder={vi.fn()}
        onOpenShop={vi.fn()}
        onBack={vi.fn()}
      />,
    );
    expect(screen.queryByTestId("starter-refill-wait")).toBeNull();
  });

  it("renders the blocked wait notice with countdown and playable modes when all orders are blocked by starter depletion", () => {
    render(
      <OrderBoardScreen
        board={BOARD}
        inputs={inputs({ starterStock: { "tomato-sauce": 0, mozzarella: 0, basil: 0 } })}
        starterRefillWait={{
          msRemaining: 90 * 60_000,
          countdownJa: "あと1時間30分",
          nextRefillAtMs: 0,
          allOrdersBlocked: true,
          depletedStarterIds: ["tomato-sauce", "mozzarella", "basil"],
          belowCapStarterIds: ["tomato-sauce", "mozzarella", "basil"],
        }}
        onTakeOrder={vi.fn()}
        onOpenShop={vi.fn()}
        onBack={vi.fn()}
      />,
    );
    const wait = screen.getByTestId("starter-refill-wait");
    expect(wait.textContent).toContain("あと1時間30分でスターター食材が届きます");
    expect(wait.textContent).toContain("練習・メニュー開発・ランチラッシュは遊べます");
    // Margherita shortage shows 90 Pitz (3 starter packs x 30 Pitz).
    expect(screen.getByTestId("order-card-shortage").textContent).toContain("90");
  });

  it("renders the compact wait note when a starter is short but buyable / other orders remain executable", () => {
    render(
      <OrderBoardScreen
        board={BOARD}
        inputs={inputs({ pitzBalance: 90, starterStock: { "tomato-sauce": 0, mozzarella: 30, basil: 20 } })}
        starterRefillWait={{
          msRemaining: 45 * 60_000,
          countdownJa: "あと45分",
          nextRefillAtMs: 0,
          allOrdersBlocked: false,
          depletedStarterIds: ["tomato-sauce"],
          belowCapStarterIds: ["tomato-sauce"],
        }}
        onTakeOrder={vi.fn()}
        onOpenShop={vi.fn()}
        onBack={vi.fn()}
      />,
    );
    const wait = screen.getByTestId("starter-refill-wait");
    expect(wait.textContent).toContain("あと45分で自動補充されます");
    expect(wait.textContent).toContain("30 Pitz");
  });
});

describe("OrderBoardScreen P2: R-1 案A の市場導線", () => {
  it("the wait notice's market link opens the market with the depleted starters", async () => {
    const onOpenShop = vi.fn();
    const { default: userEvent } = await import("@testing-library/user-event");
    render(
      <OrderBoardScreen
        board={BOARD}
        inputs={inputs()}
        starterRefillWait={{
          msRemaining: 90 * 60_000,
          countdownJa: "あと1時間30分",
          nextRefillAtMs: 0,
          allOrdersBlocked: true,
          depletedStarterIds: ["mozzarella"],
          belowCapStarterIds: ["mozzarella"],
        }}
        onTakeOrder={() => {}}
        onOpenShop={onOpenShop}
        onBack={() => {}}
      />,
    );
    await userEvent.click(screen.getByTestId("starter-refill-wait-market"));
    expect(onOpenShop).toHaveBeenCalledWith(["mozzarella"]);
  });
});
