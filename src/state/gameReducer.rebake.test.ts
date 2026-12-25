/** Issue #886 (A2): 練習モードだけ、焼きで失敗した同じピザを焼き直せる。注文・特別注文・ランチラッシュは対象外。 */
import { describe, expect, it } from "vitest";
import { STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { buildIdealSauceFixture, getReferencePizza } from "../data/referencePizza";
import { EMPTY_SHOP_PROGRESS } from "../logic/progression/shopProgress";
import type { DexState } from "./dex";
import { createInitialGameState, gameReducer, type GameState } from "./gameReducer";
import { createEmptyPizza, type PizzaState } from "./pizzaState";
import { canRebake } from "./rebake";
import type { RoundKind } from "./roundKind";

const DEX: DexState = [{ recipeId: "margherita", discovered: true, bestScore: 10, bestStars: 1, timesMade: 1 }];
const BURNT = 99;
const GOOD = 70;

function fresh(): GameState {
  return createInitialGameState(DEX, STARTER_INGREDIENT_IDS, 100, {}, [], [], {}, {}, undefined, [], {}, EMPTY_SHOP_PROGRESS);
}

function idealMargherita(): PizzaState {
  const reference = getReferencePizza("margherita")!;
  return {
    ...createEmptyPizza(),
    sauceIds: [reference.sauce!.ingredientId],
    sauceDeposits: buildIdealSauceFixture(),
    toppings: reference.pieceGroups.flatMap((group, gi) =>
      group.positions.map((p, i) => ({ id: `m-${gi}-${i}`, ingredientId: group.ingredientId, ...p })),
    ),
  };
}

function practiceAtBake(pizza: PizzaState = idealMargherita()): GameState {
  const picked = gameReducer(fresh(), { type: "SELECT_RECIPE", recipeId: "margherita", now: 0 });
  return gameReducer({ ...picked, pizza }, { type: "START_BAKE", now: 30_000 });
}

const bake = (s: GameState, value: number) => gameReducer(s, { type: "CONFIRM_BAKE", value, now: 40_000 });

describe("REBAKE (practice only)", () => {
  it("a burnt practice pizza goes back to BAKE as it was, and can then pass", () => {
    const failed = bake(practiceAtBake(), BURNT);
    expect(failed.completion?.status).toBe("FAILED");
    expect(canRebake(failed)).toBe(true);

    const again = gameReducer(failed, { type: "REBAKE" });
    expect([again.phase, again.roundKind, again.score, again.completion, again.bakeState]).toEqual(["BAKE", "PRACTICE", null, null, null]);
    expect(again.pizza).toEqual({ ...failed.pizza, bakeResult: null });
    expect(again.cookingTiming).toEqual(failed.cookingTiming); // the clock stopped at the first 「焼く！」

    const served = bake(again, GOOD);
    expect(served.completion?.status).toBe("PASS");
  });

  it("can fail and rebake repeatedly", () => {
    let s = bake(practiceAtBake(), BURNT);
    s = bake(gameReducer(s, { type: "REBAKE" }), 1);
    expect(canRebake(s)).toBe(true);
    expect(gameReducer(s, { type: "REBAKE" }).phase).toBe("BAKE");
  });

  it("does not consume finite stock a second time", () => {
    const stocked = practiceAtBake({
      ...idealMargherita(),
      toppings: [...idealMargherita().toppings, { id: "x", ingredientId: "mushroom", x: 50, y: 50 }],
    });
    const atBake = { ...stocked, inventory: { mushroom: 5 } };
    const first = bake(atBake, BURNT);
    expect(first.inventory.mushroom).toBe(4);
    // (The wrong ingredient also fails this pizza, so the rebake is forced here to reach the second bake.)
    const second = bake({ ...first, phase: "BAKE", bakeStockPaid: true }, GOOD);
    expect(second.inventory.mushroom).toBe(4);
  });

  it("pays no Pitz and no reputation after a successful rebake", () => {
    const served = bake(gameReducer(bake(practiceAtBake(), BURNT), { type: "REBAKE" }), GOOD);
    const registered = gameReducer(served, { type: "REGISTER_TO_DEX" });
    expect(registered.pitzBalance).toBe(100);
    expect(registered.lastPitzCredit).toBeNull();
    expect(registered.shop).toEqual(served.shop);
  });

  it("is not offered when something besides the bake failed the pizza", () => {
    const failed = bake(practiceAtBake({ ...idealMargherita(), toppings: [] }), BURNT);
    expect(canRebake(failed)).toBe(false);
    expect(gameReducer(failed, { type: "REBAKE" })).toBe(failed);
  });

  it("is not offered after a successful bake", () => {
    const served = bake(practiceAtBake(), GOOD);
    expect(gameReducer(served, { type: "REBAKE" })).toBe(served);
  });

  it.each(["GUIDED", "LUNCH_RUSH", "DINNER", "FREE_COOK"] as RoundKind[])("is ignored in a %s round", (roundKind) => {
    const failed = { ...bake(practiceAtBake(), BURNT), roundKind };
    expect(canRebake(failed)).toBe(false);
    expect(gameReducer(failed, { type: "REBAKE" }).phase).toBe("RESULT");
  });

  it("a new round starts without the paid mark", () => {
    const again = gameReducer(bake(practiceAtBake(), BURNT), { type: "REBAKE" });
    const next = gameReducer(bake(again, BURNT), { type: "RETRY_SAME_RECIPE", now: 0 });
    expect(next.bakeStockPaid).toBeUndefined();
  });
});
