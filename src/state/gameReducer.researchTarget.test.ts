import { describe, expect, it } from "vitest";
import { getIngredient } from "../data/ingredients";
import { RECIPES } from "../data/recipes";
import { selectHintTarget } from "../logic/discovery/hintTarget";
import { gameReducer, type GameAction, type GameState } from "./gameReducer";
import { hintSheetView, isValidResearchTarget, researchEntryViews, researchTargetView } from "./discoveryHint";
import { createEmptyPizza } from "./pizzaState";
import { shopCohortState, shopResearchCohorts, shopResearchState } from "./testSupport/shopResearch";

/**
 * Discovery 3.0 Research Recipe (#346 S3): the session-only Research Target, its Hint wiring and its
 * independence from the matcher. Production data only (ladder step 12 = 2 entries, step 25 = 1 entry).
 */

const act = (s: GameState, ...actions: GameAction[]) => actions.reduce(gameReducer, s);
/** Phase 5 (Q11 wave 2): pesto-pollo the single entry at the reputation that opens it, every other open-stage recipe developed. */
const single = (pitz?: number) => shopResearchState("pesto-pollo", { pitzBalance: pitz });
/** The onion cohort (derived; legacy step 12): pizza-portuguesa + brazilian-calabresa + aussie are all entries. */
const multi = () => shopCohortState(shopResearchCohorts().find((c) => c.unlockId === "onion")!);

// The shop model lists the entries of open stages only (`researchEntryViews`, what the Research screen shows).
const entryIds = (s: GameState) => researchEntryViews(s).map((e) => e.recipeId as string);
const startResearch = (s: GameState, recipeId: string) => act(s, { type: "START_FREE_COOK", researchTargetId: recipeId });

describe("A. single entry: Research Target -> cooking -> Hint target", () => {
  it("the only entry is pesto-pollo, and selecting it makes it the Hint target", () => {
    const s = single();
    expect(entryIds(s)).toEqual(["pesto-pollo"]);
    const started = startResearch(s, "pesto-pollo");
    expect(started.phase).toBe("PREPARE");
    expect(started.freeCook).toBe(true);
    expect(started.researchTargetId).toBe("pesto-pollo");
    const opened = act(started, { type: "SHOW_HINT" });
    expect(opened.hintSession?.targetId).toBe("pesto-pollo");
    expect(hintSheetView(opened)).toEqual({ kind: "TARGET" });
  });

  it("selectHintTarget reports the explicit source `research`", () => {
    const s = single();
    expect(selectHintTarget(s, { researchTargetId: "pesto-pollo" })).toEqual({ kind: "TARGET", recipeId: "pesto-pollo", source: "research" });
  });
});

describe("B. multiple entries: only the selected target is the Hint subject", () => {
  it("the cooking context speaks only of the selected anonymous entry", () => {
    const s = multi();
    const [first, second] = entryIds(s);
    expect(researchTargetView(startResearch(s, first))?.label).toBe("？？？ピザ A（たまねぎ）");
    expect(researchTargetView(startResearch(s, second))?.label).toBe("？？？ピザ B（たまねぎ）");
    const text = JSON.stringify({ ...researchTargetView(startResearch(s, first)), recipeId: undefined });
    for (const r of RECIPES) expect(text).not.toContain(r.nameJa);
  });
});

describe("C. the Research Target is not matcher authority", () => {
  function cookExactly(s: GameState, recipeId: string): GameState {
    const r = RECIPES.find((x) => x.id === recipeId)!;
    const isSauce = (id: string) => getIngredient(id)?.category === "sauce";
    const pizza = {
      ...createEmptyPizza(),
      sauceIds: r.requiredIngredients.filter((q) => isSauce(q.ingredientId)).map((q) => q.ingredientId).slice(0, 1),
      toppings: r.requiredIngredients
        .filter((q) => !isSauce(q.ingredientId))
        .flatMap((q) => Array.from({ length: Math.max(1, q.minCount) }, () => q.ingredientId))
        .map((ingredientId, i) => ({ id: `w${i}`, ingredientId, x: 30 + (i % 8) * 5, y: 40 + Math.floor(i / 8) * 8 })),
      bakeResult: (r.bakeTarget.start + r.bakeTarget.end) / 2,
    };
    let t: GameState = { ...s, pizza };
    t = act(t, { type: "START_BAKE" }, { type: "CONFIRM_BAKE", value: (r.bakeTarget.start + r.bakeTarget.end) / 2 });
    for (let i = 0; i < 6 && t.phase !== "RESULT"; i += 1) t = act(t, { type: "CONFIRM_MAKING_STEP" });
    return act(t, { type: "REGISTER_TO_DEX" });
  }

  it("researching A and baking B exactly discovers B", () => {
    const s = multi();
    const [a, b] = entryIds(s);
    const started = startResearch(s, a);
    expect(started.researchTargetId).toBe(a);
    const done = cookExactly(started, b);
    expect(done.lastDiscovery).toMatchObject({ kind: "NEW_DISCOVERY", recipeId: b });
    expect(done.dex.find((e) => e.recipeId === b)?.discovered).toBe(true);
    expect(done.dex.find((e) => e.recipeId === a)?.discovered ?? false).toBe(false);
  });

  it("the matcher result is identical with and without a Research Target", () => {
    const s = multi();
    const [a, b] = entryIds(s);
    const withTarget = cookExactly(startResearch(s, a), b);
    const without = cookExactly(act(s, { type: "START_FREE_COOK" }), b);
    expect(withTarget.lastDiscovery).toEqual(without.lastDiscovery);
    expect(withTarget.dex).toEqual(without.dex);
  });
});

describe("D. no Research Target: OPEN_POOL is unchanged", () => {
  it("a pool of 2 still chooses nothing without a target", () => {
    const s = multi();
    expect(selectHintTarget(s)).toEqual({ kind: "OPEN_POOL" });
    const opened = act(act(s, { type: "START_FREE_COOK" }), { type: "SHOW_HINT" });
    expect(opened.researchTargetId).toBeNull();
    expect(opened.hintSession).toBeNull();
  });

  it("a Dex pin still never chooses among several candidates", () => {
    const s = multi();
    const [a] = entryIds(s);
    expect(selectHintTarget(s, { pinnedRecipeId: a })).toEqual({ kind: "OPEN_POOL" });
  });

  it("starting plain Free Cooking clears an earlier target; a retry keeps it", () => {
    const s = multi();
    const [a] = entryIds(s);
    const started = startResearch(s, a);
    expect(act(started, { type: "RETRY_SAME_RECIPE" }).researchTargetId).toBe(a);
    expect(act(started, { type: "START_FREE_COOK" }).researchTargetId).toBeNull();
  });
});

describe("selectHintTarget with a Research Target", () => {
  it("honours it over a pool of 2 and over a pin / sticky, only while DISCOVERABLE", () => {
    const s = multi();
    const [a, b] = entryIds(s);
    expect(selectHintTarget(s, { researchTargetId: b, pinnedRecipeId: a, stickyRecipeId: a })).toEqual({ kind: "TARGET", recipeId: b, source: "research" });
    expect(selectHintTarget({ ...s, inventory: {} }, { researchTargetId: b })).not.toMatchObject({ source: "research" });
  });

  it("ignores an unknown / discovered / null target (OPEN_POOL privacy intact)", () => {
    const s = multi();
    for (const researchTargetId of ["nope", "margherita", null, undefined]) {
      expect(selectHintTarget(s, { researchTargetId })).toEqual({ kind: "OPEN_POOL" });
    }
  });
});

describe("target validity", () => {
  it("rejects an id that is not a registered, cookable entry", () => {
    const s = multi();
    expect(startResearch(s, "margherita").researchTargetId).toBeNull();
    expect(startResearch(s, "not-a-recipe").researchTargetId).toBeNull();
    const [a] = entryIds(s);
    const empty: GameState = { ...s, inventory: {} };
    expect(isValidResearchTarget(empty, a)).toBe(false);
    expect(startResearch(empty, a).researchTargetId).toBeNull();
  });
});

describe("E. Hint knowledge persists in discoveryHintFacts only", () => {
  it("the Research Target itself is not part of any save field", () => {
    const s = startResearch(multi(), entryIds(multi())[0]);
    expect(s.researchTargetId).not.toBeNull();
    const src = JSON.stringify(Object.keys(s.discoveryHintFacts));
    expect(src).not.toContain("researchTarget");
  });
});

// Phase 5 (Q11 wave 2): the purchase cases of E / F / G are in `gameReducer.researchTarget.hint5.test.ts` (K7). Reading a stored
// fact (an old purchase record) stays under K7, so these two remain on the shop model.
describe("G. stored facts in the Research view (old purchase records)", () => {
  const opened = () => act(startResearch(single(), "pesto-pollo"), { type: "SHOW_HINT" });
  const view = (s: GameState) => researchEntryViews(s)[0];

  it("a class fact stored without STRUCTURE is not shown (the sheet's own rule)", () => {
    const o = opened();
    const forged = { ...o, discoveryHintFacts: { "pesto-pollo": ["cls:fresh-tomato"] } };
    expect(view(forged).classLinesJa).toEqual([]);
  });

  it("an attempt never adds knowledge: only the unlock fact without any purchase", () => {
    expect(view(opened()).knownExactIngredientIds).toEqual(["chicken"]);
  });
});
