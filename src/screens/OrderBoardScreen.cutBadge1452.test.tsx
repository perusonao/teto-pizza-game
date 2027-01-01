import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { OrderBoardScreen } from "./OrderBoardScreen";
import type { OrderBoard, OrderBoardInputs } from "../state/orderBoard";

afterEach(cleanup);

function renderBoard(recipeIds: string[]) {
  const board: OrderBoard = {
    nextOrderId: recipeIds.length + 1,
    orders: recipeIds.map((recipeId, idx) => ({
      id: idx + 1,
      recipeId: recipeId as OrderBoard["orders"][number]["recipeId"],
      lineIndex: 0,
      condition: null,
    })),
  };
  const inputs: OrderBoardInputs = {
    dex: recipeIds.map((recipeId) => ({
      recipeId: recipeId as OrderBoardInputs["dex"][number]["recipeId"],
      discovered: true,
      bestScore: 90,
      bestStars: 5,
      timesMade: 1,
    })),
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "olive-oil", "clam", "garlic", "parmigiano"],
    unlockedForShopIngredientIds: [],
    inventory: { clam: 10, garlic: 10, parmigiano: 10 },
    pitzBalance: 500,
    reputation: 100,
  };
  return render(
    <OrderBoardScreen
      board={board}
      inputs={inputs}
      onTakeOrder={vi.fn()}
      onOpenShop={vi.fn()}
      onBack={vi.fn()}
    />,
  );
}

describe("Issue #1452 (4): cut step condition visibility on OrderBoardScreen", () => {
  it("shows a cut badge with slice count on recipes that have a CUT step (margherita) and omits it when absent (new-haven-apizza)", () => {
    renderBoard(["margherita", "new-haven-apizza"]);
    const cards = screen.getAllByTestId("order-card");
    const margheritaCard = cards.find((c) => c.getAttribute("data-recipe-id") === "margherita")!;
    const newHavenCard = cards.find((c) => c.getAttribute("data-recipe-id") === "new-haven-apizza")!;

    const badge = margheritaCard.querySelector('[data-testid="order-card-cut-badge"]');
    expect(badge).toBeInTheDocument();
    expect(badge?.textContent).toMatch(/カットあり（\d+等分）/);

    expect(newHavenCard.querySelector('[data-testid="order-card-cut-badge"]')).toBeNull();
  });
});
