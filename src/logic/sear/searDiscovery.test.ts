import { describe, expect, it } from "vitest";
import { getRecipe } from "../../data/recipes";
import { buildIdealSauceFixture, getReferencePizza } from "../../data/referencePizza";
import { computeScoringV2 } from "../scoringV2";
import { EMPTY_DEX } from "../../state/dex";
import { createInitialGameState, gameReducer, type GameState } from "../../state/gameReducer";
import { buildPendingRound } from "../../state/pendingRound";
import { settlePendingRound } from "../../state/pendingRoundSettle";
import { SEAR_OVERSEARED_NOTICE_JA, SEAR_UNDERSEARED_NOTICE_JA, SEAR_UNSEARED_NOTICE_JA, searNoticeJa } from "../../state/searNotice";
import { createGuidedInitialState } from "../../state/testSupport/guidedRound";

function cookSalsiccia(kind: "GUIDED" | "FREE_COOK", searAmount: number | null, reAdjustTo?: number): GameState {
  const init =
    kind === "FREE_COOK"
      ? createInitialGameState(EMPTY_DEX, ["tomato-sauce", "mozzarella", "sausage"], 0, { sausage: 10 })
      : createGuidedInitialState("salsiccia", {
          ownedIngredientIds: ["tomato-sauce", "mozzarella", "sausage"],
          inventory: { sausage: 10 },
        });
  let s = kind === "GUIDED" ? gameReducer(init, { type: "BEGIN_PREPARE" }) : gameReducer(init, { type: "START_FREE_COOK" });
  s = gameReducer(s, { type: "COMMIT_DOUGH_STRETCH", shape: { radii: Array(8).fill(48) } as never });
  s = gameReducer(s, { type: "CONFIRM_MAKING_STEP" }); // -> SAUCE
  s = gameReducer(s, { type: "COMMIT_SAUCE_DISPENSE", ingredientId: "tomato-sauce", deposits: buildIdealSauceFixture() });
  s = gameReducer(s, { type: "CONFIRM_MAKING_STEP" }); // -> CHEESE
  const ref = getReferencePizza("salsiccia")!;
  for (const p of ref.pieceGroups.find((g) => g.ingredientId === "mozzarella")!.positions) {
    s = gameReducer(s, { type: "PLACE_TOPPING", ingredientId: "mozzarella", x: p.x, y: p.y });
  }
  s = gameReducer(s, { type: "CONFIRM_MAKING_STEP" }); // -> TOPPING
  for (const p of ref.pieceGroups.find((g) => g.ingredientId === "sausage")!.positions) {
    s = gameReducer(s, { type: "PLACE_TOPPING", ingredientId: "sausage", x: p.x, y: p.y });
  }
  if (searAmount !== null) {
    s = gameReducer(s, { type: "SEAR_INGREDIENT", ingredientId: "sausage", amount: searAmount });
  }
  if (reAdjustTo !== undefined) {
    s = gameReducer(s, { type: "SEAR_INGREDIENT", ingredientId: "sausage", amount: reAdjustTo, replace: true });
  }
  s = gameReducer(s, { type: "START_BAKE" });
  s = gameReducer(s, { type: "CONFIRM_BAKE", value: 70, roundId: "r-sear-1", now: 1000 });
  if (s.phase === "POST_BAKE" && s.makingStep === "FINISH") {
    s = gameReducer(s, { type: "CONFIRM_MAKING_STEP" });
  }
  if (s.phase === "POST_BAKE" && s.makingStep === "CUT") {
    for (let i = 0; i < 3; i += 1) {
      const angle = (i * Math.PI) / 3;
      s = gameReducer(s, {
        type: "ADD_CUT_LINE",
        line: {
          start: { x: 50 + Math.cos(angle) * 48, y: 50 + Math.sin(angle) * 48 },
          end: { x: 50 - Math.cos(angle) * 48, y: 50 - Math.sin(angle) * 48 },
        },
      });
    }
    s = gameReducer(s, { type: "CONFIRM_MAKING_STEP" });
  }
  return s;
}

describe("Issue #941 end-to-end reducer flow: salsiccia sear gate, discovery identity & re-adjustment", () => {
  it("Free Cooking (メニュー開発): unseared / underseared / overseared salsiccia is ORIGINAL (identity mismatch) with cooking-method clue", () => {
    const raw = gameReducer(cookSalsiccia("FREE_COOK", null), { type: "REGISTER_TO_DEX" });
    expect(raw.lastDiscovery?.kind).toBe("ORIGINAL");
    expect(searNoticeJa(raw.pizza, raw.searedLook)).toBe(SEAR_UNSEARED_NOTICE_JA);

    const light = gameReducer(cookSalsiccia("FREE_COOK", 0.2), { type: "REGISTER_TO_DEX" });
    expect(light.lastDiscovery?.kind).toBe("ORIGINAL");
    expect(searNoticeJa(light.pizza, light.searedLook)).toBe(SEAR_UNDERSEARED_NOTICE_JA);

    const charred = gameReducer(cookSalsiccia("FREE_COOK", 0.95), { type: "REGISTER_TO_DEX" });
    expect(charred.lastDiscovery?.kind).toBe("ORIGINAL");
    expect(searNoticeJa(charred.pizza, charred.searedLook)).toBe(SEAR_OVERSEARED_NOTICE_JA);
  });

  it("Free Cooking (メニュー開発): seared within window [0.30, 0.90) discovers salsiccia", () => {
    const golden = gameReducer(cookSalsiccia("FREE_COOK", 0.5), { type: "REGISTER_TO_DEX" });
    expect(golden.recipe.id).toBe("salsiccia");
    expect(golden.completion?.status).toBe("PASS");
    expect(golden.lastDiscovery).toMatchObject({ kind: "NEW_DISCOVERY", recipeId: "salsiccia" });
  });

  it("Guided mode: raw / underseared -> FAILED UNDERSEARED, charred -> FAILED OVERSEARED, in-window -> PASS with unchanged Scoring 2.0", () => {
    const raw = cookSalsiccia("GUIDED", null);
    expect(raw.completion).toMatchObject({ status: "FAILED", reason: "UNDERSEARED", ingredientId: "sausage" });

    const charred = cookSalsiccia("GUIDED", 0.95);
    expect(charred.completion).toMatchObject({ status: "FAILED", reason: "OVERSEARED", ingredientId: "sausage" });

    const golden = cookSalsiccia("GUIDED", 0.5);
    const deep = cookSalsiccia("GUIDED", 0.75);
    expect(golden.completion?.status).toBe("PASS");
    expect(deep.completion?.status).toBe("PASS");
    // Scoring 2.0 is NOT affected by sear amount (sear is gate-only, never a score axis).
    expect(golden.score?.total).toBe(deep.score?.total);
    expect(golden.scoringV2Result?.totalScore).toBe(deep.scoringV2Result?.totalScore);
    expect(golden.scoringV2Result?.totalScore).toBe(computeScoringV2(getRecipe("salsiccia")!, golden.pizza).totalScore);
  });

  it("SEAR_INGREDIENT with replace: true allows re-adjusting before baking and resetting to raw at 0", () => {
    const fixed = cookSalsiccia("GUIDED", 0.95, 0.5);
    expect(fixed.searedLook).toEqual({ sausage: 0.5 });
    expect(fixed.completion?.status).toBe("PASS");

    const resetToRaw = cookSalsiccia("GUIDED", 0.5, 0);
    expect("searedLook" in resetToRaw).toBe(false);
    expect(resetToRaw.completion).toMatchObject({ status: "FAILED", reason: "UNDERSEARED", ingredientId: "sausage" });
  });

  it("pendingRound preserves searedLook so settling a CUT-interrupted salsiccia registers cleanly", () => {
    const init = createGuidedInitialState("salsiccia", {
      ownedIngredientIds: ["tomato-sauce", "mozzarella", "sausage"],
      inventory: { sausage: 10 },
    });
    let s = gameReducer(init, { type: "BEGIN_PREPARE" });
    s = gameReducer(s, { type: "COMMIT_DOUGH_STRETCH", shape: { radii: Array(8).fill(48) } as never });
    s = gameReducer(s, { type: "CONFIRM_MAKING_STEP" });
    s = gameReducer(s, { type: "COMMIT_SAUCE_DISPENSE", ingredientId: "tomato-sauce", deposits: buildIdealSauceFixture() });
    s = gameReducer(s, { type: "CONFIRM_MAKING_STEP" });
    const ref = getReferencePizza("salsiccia")!;
    for (const p of ref.pieceGroups.find((g) => g.ingredientId === "mozzarella")!.positions) {
      s = gameReducer(s, { type: "PLACE_TOPPING", ingredientId: "mozzarella", x: p.x, y: p.y });
    }
    s = gameReducer(s, { type: "CONFIRM_MAKING_STEP" });
    for (const p of ref.pieceGroups.find((g) => g.ingredientId === "sausage")!.positions) {
      s = gameReducer(s, { type: "PLACE_TOPPING", ingredientId: "sausage", x: p.x, y: p.y });
    }
    s = gameReducer(s, { type: "SEAR_INGREDIENT", ingredientId: "sausage", amount: 0.5 });
    s = gameReducer(s, { type: "START_BAKE" });
    const round = buildPendingRound(s, "r-sear-cut", 70, 1000);
    expect(round.pizza.searedLook).toEqual({ sausage: 0.5 });
    const settled = settlePendingRound(s, round);
    expect(settled?.settled.settled?.outcome).toBe("REGISTERED");
  });
});
