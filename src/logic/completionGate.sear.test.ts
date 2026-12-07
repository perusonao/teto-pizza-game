import { describe, expect, it } from "vitest";
import { buildCompletionFailureMessage } from "../data/completionMessages";
import { getRecipe } from "../data/recipes";
import { buildIdealSauceFixture, getReferencePizza } from "../data/referencePizza";
import { createEmptyPizza, type PizzaState } from "../state/pizzaState";
import { evaluatePizzaCompletion } from "./completionGate";

function idealRecipePizza(recipeId: "salsiccia" | "meat-lovers", searedLook?: Readonly<Record<string, number>>): PizzaState {
  const recipe = getRecipe(recipeId)!;
  const ref = getReferencePizza(recipeId)!;
  return {
    ...createEmptyPizza(),
    sauceIds: ref.sauce ? [ref.sauce.ingredientId] : [],
    sauceDeposits: ref.sauce ? buildIdealSauceFixture() : [],
    toppings: ref.pieceGroups.flatMap((g, gi) =>
      g.positions.map((p, i) => ({ id: `${recipeId}-${gi}-${i}`, ingredientId: g.ingredientId, ...p })),
    ),
    bakeResult: Math.round((recipe.bakeTarget.start + recipe.bakeTarget.end) / 2),
    ...(searedLook ? { searedLook } : {}),
  };
}

describe("Completion Gate: Cooking Sear window (Issue #941)", () => {
  const salsiccia = getRecipe("salsiccia")!;

  it("salsiccia unseared or below lower bound (生 / ほんのり) -> FAILED UNDERSEARED", () => {
    for (const searedLook of [undefined, { sausage: 0 }, { sausage: 0.2 }, { sausage: 0.29 }]) {
      const r = evaluatePizzaCompletion(salsiccia, idealRecipePizza("salsiccia"), "recipe", searedLook ? { searedLook } : undefined);
      expect(r.status).toBe("FAILED");
      if (r.status === "FAILED") {
        expect(r.reason).toBe("UNDERSEARED");
        expect(r.ingredientId).toBe("sausage");
        expect(buildCompletionFailureMessage(r)).toBe("ソーセージの炙りが足りません");
      }
    }
  });

  it("salsiccia inside window [0.30, 0.90) (こんがり / しっかり) -> PASS", () => {
    for (const amount of [0.3, 0.5, 0.62, 0.75, 0.89]) {
      const r = evaluatePizzaCompletion(salsiccia, idealRecipePizza("salsiccia"), "recipe", { searedLook: { sausage: amount } });
      expect(r.status, `amount=${amount}`).toBe("PASS");
    }
  });

  it("salsiccia at or above upper bound (0.90+, まっくろ) -> FAILED OVERSEARED", () => {
    for (const amount of [0.9, 0.95, 1]) {
      const r = evaluatePizzaCompletion(salsiccia, idealRecipePizza("salsiccia"), "recipe", { searedLook: { sausage: amount } });
      expect(r.status).toBe("FAILED");
      if (r.status === "FAILED") {
        expect(r.reason).toBe("OVERSEARED");
        expect(r.ingredientId).toBe("sausage");
        expect(buildCompletionFailureMessage(r)).toBe("ソーセージが焦げすぎて提供できません");
      }
    }
  });

  it("missing sausage reports MISSING_REQUIRED_INGREDIENT (never UNDERSEARED)", () => {
    const noSausage = idealRecipePizza("salsiccia");
    noSausage.toppings = noSausage.toppings.filter((t) => t.ingredientId !== "sausage");
    const r = evaluatePizzaCompletion(salsiccia, noSausage, "recipe");
    expect(r.status).toBe("FAILED");
    if (r.status === "FAILED") {
      expect(r.reason).toBe("MISSING_REQUIRED_INGREDIENT");
      expect(r.failures.some((f) => f.reason === "UNDERSEARED")).toBe(false);
    }
  });

  it("order policy (Lunch Rush / Dinner, where sear UI is not offered) does not gate on sear", () => {
    const r = evaluatePizzaCompletion(salsiccia, idealRecipePizza("salsiccia"), "order");
    expect(r.status).toBe("PASS");
  });

  it("other sausage recipes (e.g. meat-lovers) are NOT gated on sear", () => {
    const meatLovers = getRecipe("meat-lovers")!;
    expect(evaluatePizzaCompletion(meatLovers, idealRecipePizza("meat-lovers"), "recipe").status).toBe("PASS");
  });
});
