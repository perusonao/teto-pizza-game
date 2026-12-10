import { describe, expect, it } from "vitest";
import { createInitialGameState, gameReducer, type GameAction, type GameState } from "./gameReducer";
import { EMPTY_DEX, getDexEntry, registerScoreToDex, registerUnratedToDex, isRatedDexEntry, type DexState } from "./dex";
import { STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { buildIdealMargheritaSauceFixture, buildIdealSauceFixture, getReferencePizza, MARGHERITA_REFERENCE } from "../data/referencePizza";
import { getRecipe } from "../data/recipes";
import { requiredCutCount } from "../logic/cut/evaluation";
import { resolveRequestedSliceCount, type CutLine } from "../logic/cut/types";
import { DOUGH_CENTER, DOUGH_RADIUS } from "../logic/pizzaCoordinates";
import { createIdealDoughShape } from "../logic/doughShape";
import { walkPostBakeToResult } from "./testSupport/postBakeFlow";
import { createGuidedInitialState } from "./testSupport/guidedRound";
import { usesScoringV3 } from "./finalizeRound";
import { menuDevelopmentServiceQuality, MENU_DEVELOPMENT_QUALITY_TOTAL, serviceQualityOf } from "../logic/progression/serviceQuality";
import { SCORING_V3_RULESET_VERSION, toScoreBreakdownV3, withCutDeductionV3 } from "../logic/scoringV3";
import { evaluatePizzaCompletion } from "../logic/completionGate";
import { totalStars } from "../logic/mastery";

/**
 * Scoring 3.0 S2 (Issue #176): the wiring, end to end through the real reducer.
 * - order rounds (guided) score with Scoring 3.0 and carry the result on `GameState.scoringV3Result`;
 * - CUT is a deduction inside `total`, applied when CUT is confirmed (O-10, cap 10);
 * - menu development registers an unrated Dex entry and rewards at the fixed rate (O-11 M-1 / O-12);
 * - an ingredient outside the recipe fails an order at the Completion Gate (O-13);
 * - Lunch Rush and the square pan stay on Scoring 2.0 (O-15 / O-6).
 */

const NOW = 1_000_000;
const [MOZZARELLA_GROUP, BASIL_GROUP] = MARGHERITA_REFERENCE.pieceGroups;

function line(angle: number, offset = 0): CutLine {
  const dx = Math.cos(angle) * DOUGH_RADIUS;
  const dy = Math.sin(angle) * DOUGH_RADIUS;
  const ox = -Math.sin(angle) * offset;
  const oy = Math.cos(angle) * offset;
  return {
    start: { x: DOUGH_CENTER - dx + ox, y: DOUGH_CENTER - dy + oy },
    end: { x: DOUGH_CENTER + dx + ox, y: DOUGH_CENTER + dy + oy },
  };
}

function bakedMargheritaAtCut(extraTopping?: string): GameState {
  let state: GameState = createGuidedInitialState("margherita", extraTopping ? { ownedIngredientIds: [...STARTER_INGREDIENT_IDS, extraTopping] } : {});
  state = gameReducer(state, { type: "BEGIN_PREPARE" });
  state = gameReducer(state, { type: "COMMIT_DOUGH_STRETCH", shape: createIdealDoughShape() });
  state = gameReducer(state, { type: "CONFIRM_MAKING_STEP" });
  state = gameReducer(state, { type: "COMMIT_SAUCE_DISPENSE", ingredientId: "tomato-sauce", deposits: buildIdealMargheritaSauceFixture() });
  state = gameReducer(state, { type: "CONFIRM_MAKING_STEP" });
  for (const p of MOZZARELLA_GROUP.positions) state = gameReducer(state, { type: "PLACE_TOPPING", ingredientId: "mozzarella", x: p.x, y: p.y });
  state = gameReducer(state, { type: "CONFIRM_MAKING_STEP" });
  for (const p of BASIL_GROUP.positions) state = gameReducer(state, { type: "PLACE_TOPPING", ingredientId: "basil", x: p.x, y: p.y });
  state = gameReducer(state, { type: "START_BAKE" });
  state = gameReducer(state, { type: "CONFIRM_BAKE", value: 70 });
  return state;
}

function cutAndConfirm(state: GameState, lines: readonly CutLine[]): GameState {
  let next = state;
  for (const l of lines) next = gameReducer(next, { type: "ADD_CUT_LINE", line: l });
  return gameReducer(next, { type: "CONFIRM_MAKING_STEP" });
}

function requiredLines(state: GameState): number {
  return requiredCutCount(resolveRequestedSliceCount(state.cutState.config));
}

describe("order rounds score with Scoring 3.0", () => {
  it("CONFIRM_BAKE stores the v3 result and the legacy score mirrors it", () => {
    const state = bakedMargheritaAtCut();
    expect(state.phase).toBe("POST_BAKE");
    const v3 = state.scoringV3Result;
    expect(v3).not.toBeNull();
    expect(v3!.rulesetVersion).toBe(SCORING_V3_RULESET_VERSION);
    expect(v3!.available).toBe(true);
    expect(state.score).toEqual(toScoreBreakdownV3(v3!, state.bakeState));
    // A copy of the reference with an ideal sauce and bake is a ★5 pizza under 3.0 (finding 1 resolved).
    expect(state.score!.total).toBeGreaterThanOrEqual(90);
  });

  it("an ideal CUT deducts nothing: total equals the base score", () => {
    const baked = bakedMargheritaAtCut();
    const n = requiredLines(baked);
    const done = cutAndConfirm(baked, Array.from({ length: n }, (_, i) => line((Math.PI * i) / n)));
    expect(done.phase).toBe("RESULT");
    expect(done.scoringV3Result!.cut.points).toBe(0);
    expect(done.score!.total).toBe(done.scoringV3Result!.baseScore);
  });

  it("an uneven CUT is a deduction inside total, capped at 10 (O-10)", () => {
    const baked = bakedMargheritaAtCut();
    const n = requiredLines(baked);
    // every line through the centre but squeezed into a narrow fan: very uneven slices
    const done = cutAndConfirm(baked, Array.from({ length: n }, (_, i) => line(0.2 * i)));
    const v3 = done.scoringV3Result!;
    expect(v3.cut.points, JSON.stringify(done.cutState.evaluation)).toBeGreaterThan(0);
    expect(v3.cut.points).toBeLessThanOrEqual(10);
    expect(done.score!.total).toBe(Math.max(0, Math.min(100, v3.baseScore! - v3.cut.points)));
    expect(done.score).toEqual(toScoreBreakdownV3(v3, done.bakeState));
    expect(done.score!.total).toBeLessThan(baked.score!.total);
  });

  it("the Dex BEST and the reward read the CUT-deducted total", () => {
    const done = walkPostBakeToResult(bakedMargheritaAtCut());
    const registered = gameReducer(done, { type: "REGISTER_TO_DEX" });
    const entry = getDexEntry(registered.dex, "margherita")!;
    expect(entry.bestScore).toBe(done.score!.total);
    expect(entry.unrated).toBeUndefined();
    expect(serviceQualityOf(done.score!, done.cutState.evaluation).total).toBe(done.score!.total);
  });
});

describe("withCutDeductionV3 / toScoreBreakdownV3", () => {
  it("re-applying the deduction is idempotent over the same evaluation (never compounds)", () => {
    const baked = bakedMargheritaAtCut();
    const n = requiredLines(baked);
    const done = cutAndConfirm(baked, Array.from({ length: n }, (_, i) => line(0.2 * i)));
    const again = withCutDeductionV3(done.scoringV3Result!, done.cutState.evaluation);
    expect(again.totalScore).toBe(done.scoringV3Result!.totalScore);
  });

  it("an unavailable result maps to total 0 / ★1", () => {
    const v3 = bakedMargheritaAtCut().scoringV3Result!;
    const broken = { ...v3, available: false, totalScore: null, stars: null };
    const legacy = toScoreBreakdownV3(broken, null);
    expect(legacy.total).toBe(0);
    expect(legacy.stars).toBe(1);
    expect(legacy.ingredientScore).toBe(0);
  });
});

describe("usesScoringV3: which rounds are scored by 3.0 (O-15 / O-6)", () => {
  const margherita = getRecipe("margherita")!;
  it("order board, special orders and practice use 3.0; Lunch Rush stays on 2.0", () => {
    const pizza = bakedMargheritaAtCut().pizza;
    expect(usesScoringV3("GUIDED", margherita, pizza)).toBe(true);
    expect(usesScoringV3("PRACTICE", margherita, pizza)).toBe(true);
    expect(usesScoringV3("DINNER", margherita, pizza)).toBe(true);
    expect(usesScoringV3("LUNCH_RUSH", margherita, pizza)).toBe(false);
  });
  it("a square-pan pizza stays on 2.0 until the square axis exists", () => {
    const grandma = getRecipe("grandma-pizza");
    if (!grandma) return;
    const pizza = { ...bakedMargheritaAtCut().pizza, panShape: "square" as const };
    expect(usesScoringV3("GUIDED", grandma, pizza)).toBe(false);
  });
});

describe("O-13: an ingredient outside the recipe fails an order at the gate", () => {
  const margherita = getRecipe("margherita")!;
  it("rejects an extra topping only when asked (orders), and names it", () => {
    const pizza = bakedMargheritaAtCut().pizza;
    const extra = { ...pizza, toppings: [...pizza.toppings, { ...pizza.toppings[0], ingredientId: "mushroom" }] };
    const lenient = evaluatePizzaCompletion(margherita, extra);
    const strict = evaluatePizzaCompletion(margherita, extra, "recipe", { rejectUnexpectedIngredients: true });
    expect(lenient.status).toBe("PASS");
    expect(strict.status).toBe("FAILED");
    if (strict.status !== "FAILED") return;
    expect(strict.reason).toBe("UNEXPECTED_INGREDIENT");
    expect(strict.ingredientId).toBe("mushroom");
  });
  it("the recipe's own pizza passes the strict gate", () => {
    const pizza = bakedMargheritaAtCut().pizza;
    expect(evaluatePizzaCompletion(margherita, pizza, "recipe", { rejectUnexpectedIngredients: true }).status).toBe("PASS");
  });
});

describe("menu development: unrated Dex, fixed reward (O-11 M-1 / O-12)", () => {
  function freeCookMargherita(dex: DexState = EMPTY_DEX): GameState {
    const actions: GameAction[] = [];
    let s = gameReducer(createInitialGameState(dex, STARTER_INGREDIENT_IDS, 0, {}, []), { type: "START_FREE_COOK", now: NOW });
    s = gameReducer(s, { type: "COMMIT_DOUGH_STRETCH", shape: createIdealDoughShape() });
    s = gameReducer(s, { type: "CONFIRM_MAKING_STEP" });
    s = gameReducer(s, { type: "COMMIT_SAUCE_DISPENSE", ingredientId: "tomato-sauce", deposits: buildIdealSauceFixture() });
    s = gameReducer(s, { type: "CONFIRM_MAKING_STEP" });
    const ref = getReferencePizza("margherita")!;
    for (const g of ref.pieceGroups.filter((g) => g.ingredientId === "mozzarella"))
      for (const p of g.positions) s = gameReducer(s, { type: "PLACE_TOPPING", ingredientId: g.ingredientId, x: p.x, y: p.y });
    s = gameReducer(s, { type: "CONFIRM_MAKING_STEP" });
    for (const g of ref.pieceGroups.filter((g) => g.ingredientId === "basil"))
      for (const p of g.positions) s = gameReducer(s, { type: "PLACE_TOPPING", ingredientId: g.ingredientId, x: p.x, y: p.y });
    s = actions.reduce(gameReducer, s);
    s = gameReducer(s, { type: "START_BAKE", now: NOW + 60_000 });
    s = gameReducer(s, { type: "CONFIRM_BAKE", value: 70 });
    return walkPostBakeToResult(s);
  }

  it("a menu-development discovery registers an unrated entry (no ★/BEST)", () => {
    const done = freeCookMargherita();
    expect(done.phase).toBe("RESULT");
    const registered = gameReducer(done, { type: "REGISTER_TO_DEX" });
    const entry = getDexEntry(registered.dex, "margherita");
    expect(entry?.discovered).toBe(true);
    expect(entry?.unrated).toBe(true);
    expect(isRatedDexEntry(entry!)).toBe(false);
  });

  it("an existing rated BEST is kept by a later menu-development round", () => {
    const rated = registerScoreToDex(EMPTY_DEX, "margherita", { total: 82, stars: 4, matchScore: 0, ingredientScore: 0, placementScore: 0, bakeScore: 0 }).dex;
    const done = freeCookMargherita(rated);
    const registered = gameReducer(done, { type: "REGISTER_TO_DEX" });
    const entry = getDexEntry(registered.dex, "margherita")!;
    expect(entry.bestScore).toBe(82);
    expect(entry.bestStars).toBe(4);
    expect(entry.unrated).toBeUndefined();
  });

  it("the fixed reward quality is the 75-89 band (★4), with no CUT input", () => {
    expect(menuDevelopmentServiceQuality()).toEqual({ total: MENU_DEVELOPMENT_QUALITY_TOTAL, stars: 4, cutScore: null });
    expect(MENU_DEVELOPMENT_QUALITY_TOTAL).toBeGreaterThanOrEqual(75);
    expect(MENU_DEVELOPMENT_QUALITY_TOTAL).toBeLessThan(90);
  });
});

describe("unrated Dex entries", () => {
  it("the first rated order replaces the unrated placeholder", () => {
    const unrated = registerUnratedToDex(EMPTY_DEX, "margherita").dex;
    const next = registerScoreToDex(unrated, "margherita", { total: 41, stars: 2, matchScore: 0, ingredientScore: 0, placementScore: 0, bakeScore: 0 });
    const entry = getDexEntry(next.dex, "margherita")!;
    expect(entry.bestScore).toBe(41);
    expect(entry.unrated).toBeUndefined();
    expect(next.isNewBest).toBe(true);
  });

  it("unrated entries add no stars to mastery", () => {
    const unrated = registerUnratedToDex(EMPTY_DEX, "margherita").dex;
    expect(totalStars(unrated)).toBe(0);
  });

  it("registering unrated again only counts the make", () => {
    const once = registerUnratedToDex(EMPTY_DEX, "margherita").dex;
    const twice = registerUnratedToDex(once, "margherita");
    expect(getDexEntry(twice.dex, "margherita")!.timesMade).toBe(getDexEntry(once, "margherita")!.timesMade + 1);
    expect(twice.wasNewDiscovery).toBe(false);
  });
});
