import "../test/legacyProgression";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DISCOVERY_LADDER } from "../data/discoveryLadder";
import { STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { hint5SheetView } from "./discoveryHint";
import { createInitialGameState, gameReducer, type GameAction, type GameState } from "./gameReducer";
import { createEmptyPizza, type PizzaState } from "./pizzaState";
import { discoveredDex } from "./testSupport/guidedRound";

/**
 * Phase 5 (Q11 wave 2): the case of `gameReducer.researchRows.test.ts` that BUYS a Pitz Hint 5.0 rung (`PURCHASE_HINT5_RUNG`),
 * removed under K7 (Owner 2026-12-06): split out unchanged on the legacy model for the K7 removal PR. Its shop counterpart
 * (a PURCHASE_SHOP_HINT reveal excluded from the judgment) does not hold today and is reported to the Owner in PR #1054.
 *
 * Contract 2.1 S4: RESULT-based membership through the real reducer (REGISTER_TO_DEX, free-cook ORIGINAL /
 * AMBIGUOUS / INCOMPLETE_MATCH branch). Production data: ladder step 25 = one Research Entry, pesto-pollo
 * (pesto, mozzarella, fresh-tomato, chicken; the unlock fact is chicken); step 12 = two entries.
 */
const forced = vi.hoisted(() => ({ ambiguous: false }));
vi.mock("../logic/discovery/freeCook", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../logic/discovery/freeCook")>();
  return {
    ...actual,
    resolveFreeCookPizza: (...args: Parameters<typeof actual.resolveFreeCookPizza>) => {
      const real = actual.resolveFreeCookPizza(...args);
      return forced.ambiguous && real.kind === "ORIGINAL" ? { kind: "ORIGINAL", outcome: { kind: "AMBIGUOUS" } } : real;
    },
  };
});
afterEach(() => {
  forced.ambiguous = false;
});

const act = (s: GameState, ...actions: GameAction[]) => actions.reduce(gameReducer, s);
const ladderOwned = (step: number) => [
  ...STARTER_INGREDIENT_IDS,
  ...DISCOVERY_LADDER.steps.filter((s) => s.step <= step).flatMap((s) => s.ingredientIds),
];
const keysBefore = (step: number) => ["margherita", ...DISCOVERY_LADDER.steps.filter((s) => s.step < step).map((s) => s.keyRecipeId)];
function save(step: number, extra: readonly string[] = [], stock = 10): GameState {
  const owned = ladderOwned(step);
  const base = createInitialGameState(discoveredDex([...keysBefore(step), ...extra]), owned, 1000);
  return { ...base, inventory: Object.fromEntries(owned.map((id) => [id, stock])) };
}
const single = (stock = 10) => save(25, ["brazilian-calabresa", "aussie", "chilean-napolitana", "grandma-pizza"], stock);
const T = "pesto-pollo";
const start = (s: GameState, id: string | undefined = T) => act(s, { type: "START_FREE_COOK", researchTargetId: id });
const spot = (i: number) => ({ x: 30 + (i % 8) * 5, y: 40 + Math.floor(i / 8) * 8 });
function toResult(s: GameState, pizza: PizzaState, value: number): GameState {
  let t: GameState = { ...s, pizza: { ...pizza, bakeResult: value } };
  t = act(t, { type: "START_BAKE" }, { type: "CONFIRM_BAKE", value });
  for (let i = 0; i < 6 && t.phase !== "RESULT"; i += 1) t = act(t, { type: "CONFIRM_MAKING_STEP" });
  return t;
}
const register = (s: GameState) => act(s, { type: "REGISTER_TO_DEX" });
const mk = (sauce: string | null, ...tops: string[]): PizzaState => ({
  ...createEmptyPizza(),
  sauceIds: sauce ? [sauce] : [],
  toppings: tops.map((ingredientId, i) => ({ id: `t${i}`, ingredientId, ...spot(i) })),
});
/** Pesto + fresh tomato + egg: an ORIGINAL (no recipe). */
const original = (...extra: string[]) => mk("pesto", "fresh-tomato", "egg", ...extra);
const finish = (s: GameState, pizza: PizzaState, v = 68) => register(toResult(s, pizza, v));
const facts = (s: GameState) => s.discoveryHintFacts[T] ?? [];
const view = (s: GameState) => (s.lastResearchRows?.rows ?? []).map((r) => `${r.category}:${r.ingredientId}:${r.verdict}`);

describe("rows, persistence and Notebook (flag ON, explicit registered target)", () => {
  it("an ingredient made known by a Hint purchase during PREPARE is excluded from this attempt's judgment", () => {
    const sheet = act(start(single()), { type: "SHOW_HINT" });
    const next = hint5SheetView(sheet)!.next!;
    expect(next.kind).toBe("SAUCE");
    const bought = act(sheet, { type: "PURCHASE_HINT5_RUNG", expectedRungIndex: next.rungIndex });
    expect(facts(bought)).toContain("ing:pesto");
    const done = finish({ ...bought, hintSheetOpen: false }, original());
    expect(view(done)).toEqual(["topping:fresh-tomato:POSITIVE", "topping:egg:NEGATIVE"]);
    expect(facts(done).filter((f) => f === "ing:pesto")).toHaveLength(1);
  });
});
