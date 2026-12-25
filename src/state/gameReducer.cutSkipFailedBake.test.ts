import { describe, expect, it } from "vitest";
import { createInitialGameState, gameReducer, type GameState } from "./gameReducer";
import { EMPTY_DEX, registerScoreToDex } from "./dex";
import { consumePizzaInventory } from "./inventory";
import { buildIdealMargheritaSauceFixture, MARGHERITA_REFERENCE } from "../data/referencePizza";
import { bakeCompletionFailure, compositionCompletionFailure } from "../logic/completionGate";
import { LUNCH_RUSH_RULESET_VERSION, calculateLunchRushMissionScore } from "../shared/lunchRushScoring";
import { walkPostBakeToResult } from "./testSupport/postBakeFlow";
import { createGuidedInitialState } from "./testSupport/guidedRound";
import { referencePizzaFor } from "./testSupport/confirmBakeMatrix";

/**
 * Issue #256 (OD-CUT256-1..6) as revised by Issue #482 (OD-B1): a pizza the Completion Gate fails for
 * its bake (UNDERBAKED / OVERBAKED anywhere in `failures`) skips CUT and lands on RESULT at
 * CONFIRM_BAKE, in Guided and Lunch Rush alike. The Gate's bake window IS the window (margin 0), so
 * 生焼け / 焦げ is always FAILED; 惜しい / ジャスト (inside the window, both edges) and a
 * composition-only failure keeps CUT in Lunch Rush; Guided skips it too since #320. Margherita: bakeTarget 50-90, Completion Gate window 50-90.
 * The Dinner half is in gameReducer.dinner.test.ts / dinnerResultDetection.test.ts.
 */

const [MOZZARELLA_GROUP, BASIL_GROUP] = MARGHERITA_REFERENCE.pieceGroups;

const MARGHERITA_DISCOVERED_DEX = registerScoreToDex(EMPTY_DEX, "margherita", {
  total: 80,
  stars: 4,
  matchScore: 80,
  ingredientScore: 80,
  placementScore: 80,
  bakeScore: 80,
}).dex;

interface Cook {
  bake: number;
  /** "ideal" (Reference sauce), "thin" (one deposit: INSUFFICIENT_SAUCE) or "none". */
  sauce?: "ideal" | "thin" | "none";
  basil?: boolean;
  lunchRush?: boolean;
  /** A PRACTICE round (Pizza Select: SELECT_RECIPE) instead of the guided ORDER round. */
  practice?: boolean;
  now?: number;
}

/** PREPARE -> BAKE for margherita, returning the BAKE state (before CONFIRM_BAKE). */
function atBake({ sauce = "ideal", basil = true, lunchRush = false, practice = false, now }: Omit<Cook, "bake">): GameState {
  let state: GameState = lunchRush
    ? gameReducer(createInitialGameState(MARGHERITA_DISCOVERED_DEX), { type: "MISSION_RESET_ORDER" })
    : createGuidedInitialState();
  const t = (ms: number) => (now === undefined ? undefined : now + ms);
  // SELECT_RECIPE lands on PREPARE itself (a PRACTICE round); the ORDER rounds start PREPARE with BEGIN_PREPARE.
  state = practice
    ? gameReducer(state, { type: "SELECT_RECIPE", recipeId: "margherita", now: t(0) })
    : gameReducer(state, { type: "BEGIN_PREPARE", now: t(0) });
  state = gameReducer(state, { type: "CONFIRM_MAKING_STEP", now: t(1_000) }); // DOUGH -> SAUCE
  if (sauce !== "none") {
    const deposits = buildIdealMargheritaSauceFixture();
    state = gameReducer(state, {
      type: "COMMIT_SAUCE_DISPENSE",
      ingredientId: "tomato-sauce",
      deposits: sauce === "thin" ? deposits.slice(0, 1) : deposits,
    });
  }
  state = gameReducer(state, { type: "CONFIRM_MAKING_STEP", now: t(2_000) }); // SAUCE -> CHEESE
  for (const p of MOZZARELLA_GROUP.positions) {
    state = gameReducer(state, { type: "PLACE_TOPPING", ingredientId: "mozzarella", x: p.x, y: p.y });
  }
  state = gameReducer(state, { type: "CONFIRM_MAKING_STEP", now: t(3_000) }); // CHEESE -> TOPPING
  if (basil) {
    for (const p of BASIL_GROUP.positions) {
      state = gameReducer(state, { type: "PLACE_TOPPING", ingredientId: "basil", x: p.x, y: p.y });
    }
  }
  return gameReducer(state, { type: "START_BAKE", now: t(4_000) });
}

function cook(options: Cook): { before: GameState; after: GameState } {
  const before = atBake(options);
  const after = gameReducer(before, {
    type: "CONFIRM_BAKE",
    value: options.bake,
    now: options.now === undefined ? undefined : options.now + 5_000,
  });
  return { before, after };
}

const failureReasons = (s: GameState) =>
  s.completion?.status === "FAILED" ? s.completion.failures.map((f) => f.reason) : [];

describe("#256 G-1: bakeCompletionFailure reads the full failures list", () => {
  it("null / PASS -> null", () => {
    expect(bakeCompletionFailure(null)).toBeNull();
    expect(bakeCompletionFailure(undefined)).toBeNull();
    expect(bakeCompletionFailure({ status: "PASS" })).toBeNull();
  });
  it("a bake failure anywhere in failures, never only the primary reason", () => {
    expect(bakeCompletionFailure({ status: "FAILED", reason: "UNDERBAKED", failures: [{ reason: "UNDERBAKED" }] })).toBe("UNDERBAKED");
    expect(bakeCompletionFailure({ status: "FAILED", reason: "OVERBAKED", failures: [{ reason: "OVERBAKED" }] })).toBe("OVERBAKED");
    expect(
      bakeCompletionFailure({
        status: "FAILED",
        reason: "MISSING_REQUIRED_INGREDIENT",
        failures: [{ reason: "MISSING_REQUIRED_INGREDIENT", ingredientId: "basil" }, { reason: "UNDERBAKED" }],
      }),
    ).toBe("UNDERBAKED");
  });
  it("composition-only failures -> null", () => {
    expect(
      bakeCompletionFailure({ status: "FAILED", reason: "MISSING_REQUIRED_INGREDIENT", failures: [{ reason: "MISSING_REQUIRED_INGREDIENT" }] }),
    ).toBeNull();
    expect(bakeCompletionFailure({ status: "FAILED", reason: "INSUFFICIENT_SAUCE", failures: [{ reason: "INSUFFICIENT_SAUCE" }] })).toBeNull();
    expect(
      bakeCompletionFailure({ status: "FAILED", reason: "INSUFFICIENT_REQUIRED_AMOUNT", failures: [{ reason: "INSUFFICIENT_REQUIRED_AMOUNT" }] }),
    ).toBeNull();
  });
});

describe("#256 C-1 / C-2: a Completion-Gate bake failure skips CUT (Guided)", () => {
  it.each([
    [5, "UNDERBAKED"],
    [39, "UNDERBAKED"],
    [40, "UNDERBAKED"],
    [45, "UNDERBAKED"],
    [49.99, "UNDERBAKED"],
    [90.01, "OVERBAKED"],
    [93, "OVERBAKED"],
    [95, "OVERBAKED"],
    [98, "OVERBAKED"],
    [100, "OVERBAKED"],
  ] as const)("bake %d -> RESULT at CONFIRM_BAKE (%s)", (bake, reason) => {
    const { before, after } = cook({ bake, now: 10_000 });
    expect(after.phase).toBe("RESULT");
    expect(after.completion?.status).toBe("FAILED");
    expect(failureReasons(after)).toContain(reason);
    // Nothing of the CUT step started: same step, no lines, no CUT timing.
    expect(after.makingStep).toBe(before.makingStep);
    expect(after.cutState.lines).toHaveLength(0);
    expect(after.cutState.evaluation).toBeNull();
    expect(after.cookingTiming?.activeStep ?? null).toBeNull();
    expect(after.cookingTiming?.perStepElapsedMs.CUT).toBeUndefined();
    // Consumed exactly once, from the pre-bake stock.
    expect(after.inventory).toEqual(consumePizzaInventory(after.pizza, before.inventory));
  });
});

describe("#320: compositionCompletionFailure reads the full failures list", () => {
  it("null / PASS / bake-only -> null", () => {
    expect(compositionCompletionFailure(null)).toBeNull();
    expect(compositionCompletionFailure({ status: "PASS" })).toBeNull();
    expect(compositionCompletionFailure({ status: "FAILED", reason: "UNDERBAKED", failures: [{ reason: "UNDERBAKED" }] })).toBeNull();
  });
  it.each(["MISSING_REQUIRED_INGREDIENT", "INSUFFICIENT_REQUIRED_AMOUNT", "INSUFFICIENT_SAUCE"] as const)("%s anywhere in failures", (reason) => {
    expect(compositionCompletionFailure({ status: "FAILED", reason: "UNDERBAKED", failures: [{ reason: "UNDERBAKED" }, { reason }] })).toBe(reason);
  });
});

describe("#256 C-3 / #482: a servable pizza (惜しい / ジャスト, inside the window) keeps CUT", () => {
  it.each([
    [50, "perfect"], // window edge (惜しい: 焼き不足)
    [55, "perfect"],
    [70, "perfect"], // ジャスト
    [85, "perfect"],
    [90, "perfect"], // window edge (惜しい: 焼きすぎ)
  ] as const)("bake %d (badge %s, Completion Gate PASS) -> POST_BAKE / CUT", (bake, badge) => {
    const { after } = cook({ bake });
    expect(after.bakeState).toBe(badge);
    expect(after.completion?.status).toBe("PASS");
    expect(after.phase).toBe("POST_BAKE");
    expect(after.makingStep).toBe("CUT");
  });
});

describe("#482 F1: Guided judges by the recipe's own window, not the generic one", () => {
  it("margherita (50-90) at 89 is servable with CUT although 89 is past the generic window (48-88)", () => {
    const { after } = cook({ bake: 89 });
    expect(after.completion?.status).toBe("PASS");
    expect(after.phase).toBe("POST_BAKE");
    expect(after.makingStep).toBe("CUT");
  });
  it("and at 49 it is FAILED although 49 is inside the generic window (48-88)", () => {
    const { after } = cook({ bake: 49 });
    expect(failureReasons(after)).toEqual(["UNDERBAKED"]);
    expect(after.phase).toBe("RESULT");
  });
});

describe("#482: a bake FAILED is never paid, scored into the Dex, or credited", () => {
  it.each([45, 95])("bake %d (生焼け / 焦げ): REGISTER_TO_DEX is a no-op -- no Dex entry, no Pitz, no ★ credit", (bake) => {
    const { after } = cook({ bake });
    expect(after.completion?.status).toBe("FAILED");
    expect(after.bakeState).toBe(bake < 50 ? "raw" : "burnt");
    const registered = gameReducer(after, { type: "REGISTER_TO_DEX" });
    expect(registered).toBe(after);
    expect(registered.lastPitzCredit).toBeNull();
    expect(registered.pitzBalance).toBe(after.pitzBalance);
    expect(registered.dex).toEqual(after.dex);
    expect(registered.phase).toBe("RESULT");
  });
});

describe("#256 C-4 / C-5 + #320: a Guided composition failure skips CUT too (Owner decision 2026-12-16)", () => {
  it("MISSING only (no basil, bake 70) skips CUT and lands on RESULT, still FAILED", () => {
    const { before, after } = cook({ bake: 70, basil: false, now: 10_000 });
    expect(failureReasons(after)).toEqual(["MISSING_REQUIRED_INGREDIENT"]);
    expect(after.phase).toBe("RESULT");
    expect(after.makingStep).toBe(before.makingStep);
    expect(after.cutState.lines).toHaveLength(0);
    expect(after.cookingTiming?.perStepElapsedMs.CUT).toBeUndefined();
    expect(after.inventory).toEqual(consumePizzaInventory(after.pizza, before.inventory));
    expect(after.completion?.status).toBe("FAILED");
    expect(after.score).not.toBeNull();
  });

  it("thin sauce only (INSUFFICIENT_SAUCE, bake 70) skips CUT", () => {
    const { after } = cook({ bake: 70, sauce: "thin" });
    expect(failureReasons(after)).toEqual(["INSUFFICIENT_SAUCE"]);
    expect(after.phase).toBe("RESULT");
  });

  it("a Lunch Rush composition failure keeps CUT (Owner: Lunch Rush is out of scope, ruleset unchanged)", () => {
    const { after } = cook({ bake: 70, basil: false, lunchRush: true });
    expect(failureReasons(after)).toEqual(["MISSING_REQUIRED_INGREDIENT"]);
    expect(after.phase).toBe("POST_BAKE");
    expect(after.makingStep).toBe("CUT");
  });

  it("a servable Guided pizza (PASS) still keeps CUT", () => {
    const { after } = cook({ bake: 70 });
    expect(after.completion?.status).toBe("PASS");
    expect(after.phase).toBe("POST_BAKE");
  });

  it("MISSING + UNDERBAKED skips CUT although the primary reason is MISSING", () => {
    const { after } = cook({ bake: 5, basil: false });
    expect(after.completion?.status === "FAILED" && after.completion.reason).toBe("MISSING_REQUIRED_INGREDIENT");
    expect(failureReasons(after)).toContain("UNDERBAKED");
    expect(after.phase).toBe("RESULT");
  });

  it("MISSING + OVERBAKED skips CUT", () => {
    const { after } = cook({ bake: 98, sauce: "none" });
    expect(failureReasons(after)).toContain("MISSING_REQUIRED_INGREDIENT");
    expect(failureReasons(after)).toContain("OVERBAKED");
    expect(after.phase).toBe("RESULT");
  });
});

describe("#320: a PRACTICE round (Pizza Select) follows the Guided rule", () => {
  it("SELECT_RECIPE starts the round as PRACTICE", () => {
    expect(atBake({ practice: true }).roundKind).toBe("PRACTICE");
  });

  it("MISSING only (no basil, bake 70) skips CUT and lands on RESULT, still FAILED and never registered", () => {
    const { before, after } = cook({ bake: 70, basil: false, practice: true, now: 10_000 });
    expect(after.roundKind).toBe("PRACTICE");
    expect(failureReasons(after)).toEqual(["MISSING_REQUIRED_INGREDIENT"]);
    expect(after.phase).toBe("RESULT");
    expect(after.cutState.lines).toHaveLength(0);
    expect(after.cookingTiming?.perStepElapsedMs.CUT).toBeUndefined();
    expect(after.inventory).toEqual(consumePizzaInventory(after.pizza, before.inventory));
    expect(after.score).not.toBeNull();
    expect(gameReducer(after, { type: "REGISTER_TO_DEX" })).toBe(after);
  });

  it("thin sauce only (INSUFFICIENT_SAUCE, bake 70) skips CUT", () => {
    const { after } = cook({ bake: 70, sauce: "thin", practice: true });
    expect(failureReasons(after)).toEqual(["INSUFFICIENT_SAUCE"]);
    expect(after.phase).toBe("RESULT");
  });

  it("a servable PRACTICE pizza (PASS) keeps CUT", () => {
    const { after } = cook({ bake: 70, practice: true });
    expect(after.completion?.status).toBe("PASS");
    expect(after.phase).toBe("POST_BAKE");
    expect(after.makingStep).toBe("CUT");
  });
});

describe("#320: a Guided recipe with a late (FINISH) requirement", () => {
  // bbq-chicken-pizza: bbq-sauce, mozzarella 2, onion 1, chicken 3 before the bake; cilantro 2 in FINISH (applicationPhase POST_BAKE).
  const RECIPE = "bbq-chicken-pizza" as const;

  /** A Guided bbq-chicken round baked in band with its Reference composition, minus the pieces of `drop`. */
  function cookBbq(drop: readonly string[]): { before: GameState; after: GameState } {
    // createGuidedInitialState re-targets the initial round to RECIPE but keeps that round's kind, so the kind is set to GUIDED here.
    const prepared: GameState = { ...gameReducer(createGuidedInitialState(RECIPE), { type: "BEGIN_PREPARE" }), roundKind: "GUIDED" };
    const reference = referencePizzaFor(RECIPE);
    const pizza = {
      ...prepared.pizza,
      sauceIds: reference.sauceIds,
      sauceDeposits: reference.sauceDeposits,
      toppings: reference.toppings.filter((t) => !drop.includes(t.ingredientId)),
    };
    const before = gameReducer({ ...prepared, pizza }, { type: "START_BAKE" });
    const { start, end } = before.recipe.bakeTarget;
    return { before, after: gameReducer(before, { type: "CONFIRM_BAKE", value: Math.round((start + end) / 2) }) };
  }

  it("the late garnish not placed yet is not a composition failure: CONFIRM_BAKE still enters FINISH", () => {
    const { before, after } = cookBbq(["cilantro"]);
    expect(before.roundKind).toBe("GUIDED");
    expect(after.recipe.id).toBe(RECIPE);
    // The PROVISIONAL Completion Gate leaves the late requirement out, so nothing here reads as missing.
    expect(compositionCompletionFailure(after.completion)).toBeNull();
    expect(after.phase).toBe("POST_BAKE");
    expect(after.makingStep).toBe("FINISH");
  });

  it("a pre-bake requirement missing (no chicken) skips FINISH and CUT: RESULT at CONFIRM_BAKE, the late stock untouched", () => {
    const { before, after } = cookBbq(["cilantro", "chicken"]);
    expect(failureReasons(after)).toContain("MISSING_REQUIRED_INGREDIENT");
    expect(after.completion?.status === "FAILED" && after.completion.failures.map((f) => f.ingredientId)).toContain("chicken");
    expect(after.phase).toBe("RESULT");
    expect(after.makingStep).not.toBe("FINISH");
    expect(after.cutState.lines).toHaveLength(0);
    expect(after.inventory.cilantro).toBe(before.inventory.cilantro);
    expect(after.score).not.toBeNull();
    expect(gameReducer(after, { type: "REGISTER_TO_DEX" })).toBe(after);
  });
});

describe("#256 C-6: Lunch Rush follows the same rule; serve semantics unchanged", () => {
  it("bake failure -> RESULT with the same FAILED completion and a score (the serve CTA's precondition)", () => {
    const { after } = cook({ bake: 98, lunchRush: true });
    expect(after.isMissionRound).toBe(true);
    expect(after.phase).toBe("RESULT");
    expect(after.completion?.status).toBe("FAILED");
    // handleMissionServeNext requires state.score; a FAILED guided / Lunch Rush round keeps one.
    expect(after.score).not.toBeNull();
    // The next order proceeds from RESULT exactly as it does after a CUT confirm.
    const next = gameReducer(after, { type: "MISSION_NEXT_ORDER" });
    expect(next.dex).toEqual(after.dex); // #234: a scored failure must not count toward timesMade or BEST.
    expect(next.phase).toBe("ORDER");
    expect(next.cutState.lines).toHaveLength(0);
  });

  it("#234: a missing ingredient leaves the Dex unchanged after CUT and next order", () => {
    const { after } = cook({ bake: 70, basil: false, lunchRush: true });
    const result = walkPostBakeToResult(after);
    expect(failureReasons(result)).toEqual(["MISSING_REQUIRED_INGREDIENT"]);
    expect(result.score).not.toBeNull();
    const next = gameReducer(result, { type: "MISSION_NEXT_ORDER" });
    expect(next.phase).toBe("ORDER");
    expect(next.dex).toEqual(result.dex);
  });

  it("servable Lunch Rush pizza keeps CUT", () => {
    const { after } = cook({ bake: 70, lunchRush: true });
    expect(after.phase).toBe("POST_BAKE");
    expect(after.makingStep).toBe("CUT");
  });

  it("OD-CUT256-5: score formula and ruleset version are unchanged", () => {
    expect(LUNCH_RUSH_RULESET_VERSION).toBe("lunch-rush-v1");
    expect(
      calculateLunchRushMissionScore([
        { recipeId: "margherita", qualityTotal: 80, completionStatus: "PASS" },
        { recipeId: "margherita", qualityTotal: 0, completionStatus: "FAILED" },
      ]).score,
    ).toBe(180);
  });
});

describe("#256 C-8: nothing of CUT can run after a skip", () => {
  it("ADD_CUT_LINE / CONFIRM_MAKING_STEP / a second CONFIRM_BAKE are no-ops at RESULT", () => {
    const { after } = cook({ bake: 5 });
    expect(gameReducer(after, { type: "ADD_CUT_LINE", line: { start: { x: 0, y: 0 }, end: { x: 100, y: 100 } } })).toBe(after);
    expect(gameReducer(after, { type: "CONFIRM_MAKING_STEP" })).toBe(after);
    expect(gameReducer(after, { type: "CONFIRM_BAKE", value: 70 })).toBe(after);
  });

  it("REGISTER_TO_DEX stays a no-op for the skipped FAILED round (same as after CUT)", () => {
    const { after } = cook({ bake: 5 });
    expect(gameReducer(after, { type: "REGISTER_TO_DEX" })).toBe(after);
  });
});
