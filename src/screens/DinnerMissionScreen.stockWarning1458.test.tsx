import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { INGREDIENTS } from "../data/ingredients";
import type { DexEntry } from "../state/dex";
import { DinnerMissionScreen } from "./DinnerMissionScreen";

afterEach(cleanup);

const ALL_IDS = INGREDIENTS.map((i) => i.id);
const DM_A_IDS = ["margherita", "bismarck", "breakfast-pizza", "funghi"];
const dexOf = (ids: readonly string[]): DexEntry[] =>
  ids.map((recipeId) => ({ recipeId, discovered: true, bestScore: 70, bestStars: 3 as const, timesMade: 1 }));

function renderScreen(
  discovered: readonly string[],
  inventory: Record<string, number>,
  durationMs: number | null = 300_000,
  minimumStars: 1 | 2 | 3 | 4 | 5 | null = 3,
) {
  const handlers = { onStart: vi.fn(), onBack: vi.fn(), onOpenShop: vi.fn() };
  const view = render(
    <DinnerMissionScreen
      dex={dexOf(discovered)}
      ownedIngredientIds={ALL_IDS}
      inventory={inventory}
      durationFor={() => durationMs}
      minimumStarsFor={() => minimumStars}
      {...handlers}
    />,
  );
  return { ...view, ...handlers };
}

describe("Issue #1458: 特別注文の在庫警告・市場補充ハイライト導線", () => {
  it("shows 材料不足 badge on unlocked card and passes missing ingredient IDs when opening Shop", () => {
    const { onOpenShop } = renderScreen(DM_A_IDS, { egg: 1, bacon: 3, mushroom: 3 });
    expect(screen.getByTestId("dinner-card-shortage")).toHaveTextContent("材料不足");
    expect(screen.queryByTestId("dinner-card-tight")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /特別注文 1/ }));
    fireEvent.click(screen.getByRole("button", { name: /市場で補充する/ }));
    expect(onOpenShop).toHaveBeenCalledWith(["egg"]);
  });

  it("shows 在庫ギリギリ badge and non-blocking zero-spare warning when have === need, keeping START enabled", () => {
    const { onStart, onOpenShop } = renderScreen(DM_A_IDS, { egg: 2, bacon: 10, mushroom: 10 });
    expect(screen.getByTestId("dinner-card-tight")).toHaveTextContent("在庫ギリギリ");
    expect(screen.queryByTestId("dinner-card-shortage")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /特別注文 1/ }));
    const warn = screen.getByTestId("dinner-tight-stock-warning");
    expect(warn).toHaveTextContent("在庫に余裕がない材料があります");
    expect(warn).toHaveTextContent("たまご 必要 2 / 所持 2（余裕なし）");

    fireEvent.click(screen.getByTestId("dinner-tight-stock-refill"));
    expect(onOpenShop).toHaveBeenCalledWith(["egg"]);

    const start = screen.getByRole("button", { name: /スタート/ });
    expect(start).not.toBeDisabled();
    fireEvent.click(start);
    expect(onStart).toHaveBeenCalledWith("dm-a", 300_000, 3);
  });

  it("hides card badge and tight-stock warning when all finite ingredients have spare stock", () => {
    renderScreen(DM_A_IDS, { egg: 5, bacon: 10, mushroom: 10 });
    expect(screen.queryByTestId("dinner-card-shortage")).toBeNull();
    expect(screen.queryByTestId("dinner-card-tight")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /特別注文 1/ }));
    expect(screen.queryByTestId("dinner-tight-stock-warning")).toBeNull();
  });

  it("never shows stock badges on locked mission cards (privacy boundary)", () => {
    renderScreen(["margherita"], {});
    expect(screen.queryByTestId("dinner-card-shortage")).toBeNull();
    expect(screen.queryByTestId("dinner-card-tight")).toBeNull();
  });
});
