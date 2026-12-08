import { describe, expect, it } from "vitest";
import { W1_25_DISCOVERY_LADDER } from "../../data/discoveryLadder";
import { STARTER_INGREDIENT_IDS } from "../../data/ingredients";
import { RECIPES, countsTowardLadder, type Recipe, type RecipeId } from "../../data/recipes";
import { EMPTY_DEX, registerScoreToDex, type DexState } from "../../state/dex";
import { resolveShopEntitlement } from "../testSupport/legacyLadderEntitlement";
import { recipeKeyStep } from "../../state/recipeChapters";
import { recipeDiscoveryState, type RecipeDiscoveryInputs } from "../../state/recipeDiscoveryState";
import { lastOwnedFiniteOf, shopPoolState, shopResearchState } from "../../state/testSupport/shopResearch";
import { POST_W1_RECIPE_IDS } from "../catalog/testSupport/catalogDerived";
import { activeShopCatalog, catalogRecipes } from "../progression/shopProgression";
import { compareHintCandidates, discoverableHintCandidates, selectHintTarget } from "./hintTarget";

const recipe = (id: string): Recipe => RECIPES.find((r) => r.id === id)!;
/** The credited (W1) population: what the single-path W1 walk means. A non-credit branching recipe
 *  is a different population (see "branching pool" below), never an exception hidden in this one.
 *  No.27 pesto-pollo and Expansion Slice 1 pesto-gamberi (credited, but the appended steps 25 / 26's key recipes) are outside the W1 walk; it is
 *  pinned by the No.27 vertical-slice tests. */
// The W1 population: the appended-step recipes (steps 25-28) are outside it.
const POST_W1_IDS = POST_W1_RECIPE_IDS; // derived: no per-batch list
const W1_RECIPES = RECIPES.filter((r) => countsTowardLadder(r.id) && !POST_W1_IDS.includes(r.id));
const W1 = { recipes: W1_RECIPES };
const LADDER_ORDER = ["margherita", ...W1_25_DISCOVERY_LADDER.steps.map((s) => s.keyRecipeId)];

function discover(ids: readonly string[]): DexState {
  let dex = EMPTY_DEX;
  for (const id of ids) {
    dex = registerScoreToDex(dex, id, { matchScore: 100, ingredientScore: 100, placementScore: 100, bakeScore: 100, total: 60, stars: 3 }).dex;
  }
  return dex;
}

function inputsOf(dex: DexState, owned: readonly string[], inventory: Record<string, number>): RecipeDiscoveryInputs {
  return {
    dex,
    ownedIngredientIds: owned,
    unlockedForShopIngredientIds: resolveShopEntitlement(dex, owned, []).unlockedForShopIngredientIds,
    inventory,
  };
}

/** The 25-ladder played in order: `count` recipes discovered, every entitled material bought
 *  with stock 10, except the newest step's materials when `newest` says otherwise. */
function ladderState(count: number, newest: "bought" | "not-bought" | "stock-0" = "bought"): RecipeDiscoveryInputs {
  const dex = discover(LADDER_ORDER.slice(0, count));
  const steps = W1_25_DISCOVERY_LADDER.steps.filter((s) => s.step <= count);
  const newestIds = new Set(steps.filter((s) => s.step === count).flatMap((s) => s.ingredientIds));
  const materials = steps.flatMap((s) => s.ingredientIds);
  const owned = [...STARTER_INGREDIENT_IDS, ...materials.filter((m) => newest !== "not-bought" || !newestIds.has(m))];
  const inventory = Object.fromEntries(materials.map((m) => [m, newest === "stock-0" && newestIds.has(m) ? 0 : 10]));
  return inputsOf(dex, owned, inventory);
}

/**
 * Phase 5 (Q11 wave 2): the shop model's equivalent of "the ladder played in order": every adopted recipe (margherita is
 * developed from the start), at the reputation that opens its stage and reaches its materials, every other open-stage recipe
 * developed -- the lone research entry, as the legacy "Dex N, the next key recipe" was. Derived from the catalog.
 */
const ADOPTED = catalogRecipes(activeShopCatalog())
  .map((r) => r.id as string)
  .filter((id) => id !== "margherita");
/** A 3-recipe pool (several DISCOVERABLE at once) of the first launch's stage: the legacy 15-ladder save's role. */
const pool3 = (): RecipeDiscoveryInputs => shopPoolState(3);

function fake(id: string, ingredientIds: string[]): Recipe {
  return { ...recipe("bismarck"), id: id as RecipeId, requiredIngredients: ingredientIds.map((ingredientId) => ({ ingredientId, minCount: 1 })) };
}

describe("selectHintTarget -- 25-recipe ladder (T-3 / T-4)", () => {
  it.each(ADOPTED)("%s: at the reputation that opens it, every other open recipe developed, it is the only target", (id) => {
    const inputs = shopResearchState(id);
    expect(discoverableHintCandidates(inputs).map((r) => r.id)).toEqual([id]);
    expect(selectHintTarget(inputs)).toEqual({ kind: "TARGET", recipeId: id, source: "auto" });
    expect(recipeDiscoveryState(recipe(id), inputs)).toBe("DISCOVERABLE");
  });

  it("every target on the ladder is DISCOVERABLE; DISCOVERED / KBMM / UNKNOWN never are", () => {
    for (let count = 0; count <= 25; count += 1) {
      for (const newest of ["bought", "not-bought", "stock-0"] as const) {
        const inputs = ladderState(count, newest);
        const result = selectHintTarget(inputs, W1);
        if (result.kind === "TARGET") expect(recipeDiscoveryState(recipe(result.recipeId), inputs)).toBe("DISCOVERABLE");
        for (const r of discoverableHintCandidates(inputs)) expect(recipeDiscoveryState(r, inputs)).toBe("DISCOVERABLE");
      }
    }
  });

  it.each(ADOPTED.filter((id) => lastOwnedFiniteOf(id, shopResearchState(id).ownedIngredientIds) !== null))(
    "%s without its newest material: SHOP_NEW; bought but stock 0: REFILL",
    (id) => {
      const s = shopResearchState(id);
      const newest = lastOwnedFiniteOf(id, s.ownedIngredientIds)!;
      expect(selectHintTarget({ ...s, ownedIngredientIds: s.ownedIngredientIds.filter((m) => m !== newest) })).toEqual({ kind: "SHOP_NEW" });
      expect(selectHintTarget({ ...s, inventory: { ...s.inventory, [newest]: 0 } })).toEqual({ kind: "REFILL" });
    },
  );

  it("all 25 discovered: COMPLETE", () => {
    expect(selectHintTarget(ladderState(25), W1)).toEqual({ kind: "COMPLETE" });
  });

  it("a result names no recipe unless it is a target (HintEmpty carries only its kind)", () => {
    for (const newest of ["not-bought", "stock-0"] as const) {
      const result = selectHintTarget(ladderState(8, newest), W1);
      expect(Object.keys(result)).toEqual(["kind"]);
    }
  });
});

describe("selectHintTarget -- order, pinned and sticky (T-4)", () => {
  it("several DISCOVERABLE: sorted by recipeKeyStep, then distinct ingredient count, then RECIPES index", () => {
    const candidates = discoverableHintCandidates(pool3());
    expect(candidates).toHaveLength(3);
    for (let i = 1; i < candidates.length; i += 1) {
      expect(compareHintCandidates(candidates[i - 1], candidates[i])).toBeLessThan(0);
      expect(recipeKeyStep(candidates[i - 1])).toBeLessThanOrEqual(recipeKeyStep(candidates[i]));
    }
    // The order is a list order only: with 2+ candidates nothing is auto-targeted (PR-4b-A D-1).
    expect(selectHintTarget(pool3())).toEqual({ kind: "OPEN_POOL" });
  });

  it("tie-breaks: fewer distinct ingredients first, then declaration order", () => {
    const recipes = [
      fake("fake-a", ["tomato-sauce", "mozzarella", "egg", "basil"]),
      fake("fake-c", ["tomato-sauce", "mozzarella", "egg"]),
      fake("fake-d", ["tomato-sauce", "basil", "egg"]),
      fake("fake-b", ["tomato-sauce", "egg"]),
      fake("fake-starter", ["tomato-sauce", "mozzarella", "basil", "basil"]),
    ];
    // The comparator itself (the shop pool only ever holds adopted recipes, so the synthetic ones are sorted directly).
    expect([...recipes].sort((a, b) => compareHintCandidates(a, b, recipes)).map((r) => r.id)).toEqual(["fake-starter", "fake-b", "fake-c", "fake-d", "fake-a"]);
    // ... and a recipe outside the adopted catalog is never a shop candidate, even when makeable.
    const inputs = inputsOf(EMPTY_DEX, [...STARTER_INGREDIENT_IDS, "egg"], { egg: 5 });
    expect(discoverableHintCandidates(inputs, recipes)).toEqual([]);
  });

  it("identical state -> identical target, independent of Dex / owned / inventory ordering", () => {
    const a = pool3();
    expect(discoverableHintCandidates(a).length).toBeGreaterThan(1);
    const b: RecipeDiscoveryInputs = {
      ...a,
      dex: [...a.dex].reverse(),
      ownedIngredientIds: [...a.ownedIngredientIds].reverse(),
      unlockedForShopIngredientIds: [...a.unlockedForShopIngredientIds].reverse(),
      inventory: Object.fromEntries(Object.entries(a.inventory).reverse()),
    };
    expect(discoverableHintCandidates(b).map((r) => r.id)).toEqual(discoverableHintCandidates(a).map((r) => r.id));
    expect(selectHintTarget(b)).toEqual(selectHintTarget(a));
    expect(selectHintTarget(a)).toEqual(selectHintTarget(a));
  });

  it("a pinned Dex card that is DISCOVERABLE becomes the target with source dex when it is the only candidate (PR-4b-A)", () => {
    const inputs = ladderState(3);
    const only = discoverableHintCandidates(inputs, W1.recipes);
    expect(only).toHaveLength(1);
    expect(selectHintTarget(inputs, { ...W1, pinnedRecipeId: only[0].id })).toEqual({ kind: "TARGET", recipeId: only[0].id, source: "dex" });
  });

  it("PR-4b-A: with several candidates a pin is honoured only when it is the sticky target; a sticky target is kept over a pin of another", () => {
    const inputs = pool3();
    const [first, second] = discoverableHintCandidates(inputs);
    expect(selectHintTarget(inputs, { pinnedRecipeId: second.id })).toEqual({ kind: "OPEN_POOL" });
    expect(selectHintTarget(inputs, { pinnedRecipeId: second.id, stickyRecipeId: second.id })).toEqual({ kind: "TARGET", recipeId: second.id, source: "dex" });
    expect(selectHintTarget(inputs, { pinnedRecipeId: second.id, stickyRecipeId: first.id })).toEqual({ kind: "TARGET", recipeId: first.id, source: "auto" });
  });

  it("an invalid pin (DISCOVERED / KBMM / UNKNOWN / unknown id) is ignored -> automatic order", () => {
    const inputs = ladderState(3);
    const auto = { kind: "TARGET", recipeId: LADDER_ORDER[3], source: "auto" };
    for (const pinnedRecipeId of ["margherita", "hawaiian", "no-such-recipe", ""]) {
      expect(selectHintTarget(inputs, { pinnedRecipeId })).toEqual(auto);
    }
    const kbmm = ladderState(3, "stock-0");
    expect(recipeDiscoveryState(recipe(LADDER_ORDER[3]), kbmm)).toBe("KNOWN_BUT_MISSING_MATERIAL");
    expect(selectHintTarget(kbmm, { pinnedRecipeId: LADDER_ORDER[3] })).toEqual({ kind: "REFILL" });
  });

  it("sticky keeps a revealed target while DISCOVERABLE, and lets go once it is not", () => {
    const inputs = pool3();
    const found = (state: RecipeDiscoveryInputs, id: string): RecipeDiscoveryInputs => ({
      ...state,
      dex: registerScoreToDex(state.dex, id, { matchScore: 100, ingredientScore: 100, placementScore: 100, bakeScore: 100, total: 60, stars: 3 }).dex,
    });
    const candidates = discoverableHintCandidates(inputs);
    expect(candidates).toHaveLength(3);
    const [first, second, ...rest] = candidates;
    expect(selectHintTarget(inputs, { stickyRecipeId: second.id })).toEqual({ kind: "TARGET", recipeId: second.id, source: "auto" });
    // Once sticky is found, 2+ candidates remain: nothing is chosen for the player (D-1).
    const afterSecond = found(inputs, second.id);
    expect(selectHintTarget(afterSecond, { stickyRecipeId: second.id })).toEqual({ kind: "OPEN_POOL" });
    // Down to a single candidate the lone one is the automatic target again.
    const lone = rest.reduce((state, r) => found(state, r.id), afterSecond);
    expect(selectHintTarget(lone, { stickyRecipeId: second.id })).toEqual({ kind: "TARGET", recipeId: first.id, source: "auto" });
  });

});
