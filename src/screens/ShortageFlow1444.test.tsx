import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { LunchRushScreen } from "./LunchRushScreen";
import { createInitialGameState, gameReducer } from "../state/gameReducer";
import { STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { discoveredDex } from "../state/testSupport/guidedRound";

afterEach(cleanup);

describe("Issue #1444 (3): Ingredient shortage skip / go-to-market flow", () => {
  it("LunchRushScreen renders 市場へ行く button when blocked by no-cookable stock shortage", () => {
    const onOpenShop = vi.fn();
    render(
      <LunchRushScreen
        durationSeconds={180}
        missionBest={0}
        canStart={false}
        blockReason="no-cookable"
        onStart={() => {}}
        onBack={() => {}}
        onOpenShop={onOpenShop}
      />,
    );
    const btn = screen.getByTestId("lunch-rush-market-button");
    expect(btn.textContent).toContain("市場へ行く");
    fireEvent.click(btn);
    expect(onOpenShop).toHaveBeenCalledTimes(1);
  });

  it("LunchRushScreen does not render 市場へ行く button when blocked by locked (Dex 0)", () => {
    render(
      <LunchRushScreen
        durationSeconds={180}
        missionBest={0}
        canStart={false}
        blockReason="locked"
        onStart={() => {}}
        onBack={() => {}}
        onOpenShop={() => {}}
      />,
    );
    expect(screen.queryByTestId("lunch-rush-market-button")).toBeNull();
  });

  it("MISSION_SKIP_PREPARE_ORDER skips an uncookable Lunch Rush order during PREPARE while MISSION_SKIP_ORDER stays ORDER-only", () => {
    const base = createInitialGameState(
      discoveredDex(["margherita", "funghi"]),
      [...STARTER_INGREDIENT_IDS, "mushroom"],
      200,
      { mushroom: 0 },
    );
    // Simulate a Lunch Rush PREPARE state on funghi with 0 mushrooms (uncookable).
    const funghiPrepare = {
      ...base,
      isMissionRound: true,
      freeCook: false,
      phase: "PREPARE" as const,
      recipe: { ...base.recipe, id: "funghi" as const, requiredIngredients: [{ ingredientId: "tomato-sauce", minCount: 1 }, { ingredientId: "mozzarella", minCount: 2 }, { ingredientId: "mushroom", minCount: 3 }] },
    };
    // Existing N/O contract: MISSION_SKIP_ORDER is ignored during PREPARE.
    expect(gameReducer(funghiPrepare, { type: "MISSION_SKIP_ORDER", recipeId: "funghi" })).toBe(funghiPrepare);

    const skipped = gameReducer(funghiPrepare, { type: "MISSION_SKIP_PREPARE_ORDER", recipeId: "funghi" });
    expect(skipped.missionSoldOutRecipeIds).toContain("funghi");
    expect(skipped.recipe.id).toBe("margherita");

    // Cookable margherita during PREPARE must NOT be skippable.
    const margheritaPrepare = { ...skipped, phase: "PREPARE" as const };
    const refused = gameReducer(margheritaPrepare, { type: "MISSION_SKIP_PREPARE_ORDER", recipeId: "margherita" });
    expect(refused).toBe(margheritaPrepare);
  });
});
