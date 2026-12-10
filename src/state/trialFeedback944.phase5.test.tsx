import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { IngredientTray, SHOP_HINT_LATE_MARK_JA } from "../components/IngredientTray";
import { SHOP_HINT_COPY } from "../components/ShopHintBoard";
import { finishTrayIngredients } from "../logic/prepareDock";
import { gameReducer, type GameState } from "./gameReducer";
import { knownLateIngredientIdsOf } from "./menuDevTargetView";
import { shopHintBoardFor } from "./shopHintState";
import { shopResearchState } from "./testSupport/shopResearch";

/**
 * Issue #944 Phase 5 (Owner F-8, 2026-12-10, low priority): the FINISH tray marks the research target's post-bake ingredients the
 * player ALREADY uncovered with bought hints (a revealed slot + METHOD), the same `slot.late` the target card shows as 「（後乗せ）」.
 */
afterEach(cleanup);

const T = "ikura-salmon-pizza"; // late: salmon-roe, shiso
function researching(): GameState {
  const s = shopResearchState(T);
  return gameReducer({ ...s, shop: { ...s.shop, researchPointsEarned: 200 } }, { type: "START_FREE_COOK", researchTargetId: T });
}
function buyNext(s: GameState): GameState {
  const board = shopHintBoardFor(s, T)!;
  return gameReducer(s, { type: "PURCHASE_SHOP_HINT", recipeId: T, kind: board.forSale[0], expectedPrice: board.price });
}

describe("knownLateIngredientIdsOf: only what the bought hints already disclosed", () => {
  it("is empty before any hint, never names an unrevealed slot, and ends at exactly the recipe's late ingredients", () => {
    let s = researching();
    expect(knownLateIngredientIdsOf(shopHintBoardFor(s, T))).toEqual([]);
    const seen: string[][] = [];
    for (let i = 0; i < 20 && !shopHintBoardFor(s, T)!.complete; i += 1) {
      const next = buyNext(s);
      expect(next).not.toBe(s); // each purchase went through
      s = next;
      const board = shopHintBoardFor(s, T)!;
      const known = knownLateIngredientIdsOf(board);
      // every marked id is a revealed slot, and only once METHOD is bought
      for (const id of known) expect(board.slots.some((slot) => slot.ingredientId === id && slot.late)).toBe(true);
      if (board.method === null) expect(known).toEqual([]);
      seen.push(known);
    }
    expect(shopHintBoardFor(s, T)!.complete).toBe(true);
    expect([...seen[seen.length - 1]].sort()).toEqual(["salmon-roe", "shiso"]);
  });
  it("is empty with no board (no target / not a shop hint target)", () => {
    expect(knownLateIngredientIdsOf(null)).toEqual([]);
  });
});

describe("the FINISH tray mark", () => {
  const s = researching();
  const tray = (knownLateIngredientIds: readonly string[] | undefined, finish = true) =>
    render(
      <IngredientTray
        activeCategory="topping"
        selectedIngredientId={null}
        onSelectIngredient={vi.fn()}
        ownedIngredientIds={s.ownedIngredientIds}
        recipe={s.recipe}
        inventory={s.inventory}
        pizza={s.pizza}
        finish={finish}
        knownLateIngredientIds={knownLateIngredientIds}
      />,
    ).container;

  // The tray pages 6 chips at a time: mark the first chip of the first page (the mark does not depend on which ingredient it is).
  const first = finishTrayIngredients(s.recipe, s.ownedIngredientIds)[0];

  it("uses the target card's word", () => {
    expect(SHOP_HINT_LATE_MARK_JA).toBe(SHOP_HINT_COPY.late);
  });
  it("marks exactly the given chips in FINISH, and nothing outside FINISH or without ids", () => {
    const marked = (el: HTMLElement) =>
      [...el.querySelectorAll("[data-testid=finish-known-late]")].map((m) => m.closest("button")!.querySelector(".ingredient-chip__name")!.textContent);
    expect(marked(tray([first.id]))).toEqual([first.nameJa]);
    cleanup();
    expect(marked(tray([]))).toEqual([]);
    cleanup();
    expect(marked(tray(undefined))).toEqual([]);
    cleanup();
    expect(marked(tray([first.id], false))).toEqual([]);
  });
  it("is display only: the chip stays enabled and keeps its stock line", () => {
    const el = tray([first.id]);
    const chip = el.querySelector("[data-testid=finish-known-late]")!.closest("button")!;
    expect(chip).toBeEnabled();
    expect(chip.querySelector(".ingredient-chip__stock")).not.toBeNull();
  });
});
