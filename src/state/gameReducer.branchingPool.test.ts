import { describe, expect, it, vi } from "vitest";

/**
 * Discovery 3.0 PR-4a post-merge hardening (gap in #327, the canonical PR-4a): #327's branching-pool suite is pure-layer, so the
 * REAL reducer (Free Cooking matcher -> REGISTER_TO_DEX -> entitlement) was never run over a pool of 2. This does that, for
 * both discovery orders, with the synthetic non-credit recipe B of `branchingFixture`.
 *
 * Phase 5 (Q11 wave 2, K14 (a), Owner 2026-12-06): under the shop model the synthetic B is outside the adopted catalog, so it is
 * never developable -- cooking it exactly is an ORIGINAL (K14: "shop では開発できない（ORIGINAL）"). The legacy ladder-count /
 * entitlement half has no shop counterpart (the shop entitles by reputation, not by discoveries); the "real reducer over a pool of 2,
 * both orders" half is checked on the adopted catalog's own pair (the zucchini cohort, derived).
 *
 * Production data is untouched: the population is extended inside THIS file's module graph only (`vi.mock`). The base is the
 * credited recipes, so the meaning does not change if a production non-credit recipe is added later. `B_LITERAL` is a copy of
 * `SYNTHETIC_BRANCH_B` (a factory cannot import the fixture: it imports the module being mocked); the first test pins them equal.
 */
const B_LITERAL = {
  id: "synthetic-branch-b",
  nameJa: "合成ブランチB",
  description: "test fixture",
  requiredIngredients: [
    { ingredientId: "tomato-sauce", minCount: 1 },
    { ingredientId: "sausage", minCount: 2 },
    { ingredientId: "onion", minCount: 2 },
    { ingredientId: "black-olive", minCount: 2 },
    { ingredientId: "oregano", minCount: 1 },
  ],
  bakeTarget: { start: 58, end: 78 },
  baseRewardPitz: 100,
  ladderCredit: false,
} as const;

vi.mock("../data/recipes", async (importOriginal) => {
  const m = await importOriginal<typeof import("../data/recipes")>();
  // E5: the late recipes (when the late catalog is on) stay LAST -- discoveryCatalog checks the ordinary part as "everything before them" -- so the
  // synthetic branch B joins the ordinary recipes, in front of them.
  const { LATE_RECIPES, lateCatalogEnabled } = await import("../data/lateCatalog");
  const lateIds = new Set<string>(lateCatalogEnabled() ? LATE_RECIPES.map((r) => r.id) : []);
  const credited = m.RECIPES.filter((r) => (r as { ladderCredit?: false }).ladderCredit !== false);
  const RECIPES = [
    ...credited.filter((r) => !lateIds.has(r.id)),
    B_LITERAL,
    ...credited.filter((r) => lateIds.has(r.id)),
  ] as unknown as typeof m.RECIPES;
  return {
    ...m,
    RECIPES,
    getRecipe: (id: string) => RECIPES.find((r) => r.id === id),
    getRecipeIndex: (id: string) => RECIPES.findIndex((r) => r.id === id),
    countsTowardLadder: (id: string, recipes: readonly { id: string; ladderCredit?: false }[] = RECIPES) =>
      recipes.find((r) => r.id === id)?.ladderCredit !== false,
  };
});
vi.mock("../data/discoveryCatalog", async (importOriginal) => {
  const m = await importOriginal<typeof import("../data/discoveryCatalog")>();
  return {
    ...m,
    RECIPE_DISCOVERY_CATALOG: m.RECIPE_DISCOVERY_CATALOG.map((t) =>
      (t.recipeId as string) === B_LITERAL.id ? { ...t, targetId: `synthetic:${B_LITERAL.id}` } : t,
    ),
  };
});

const { getIngredient } = await import("../data/ingredients");
const { RECIPES } = await import("../data/recipes");
const { SYNTHETIC_BRANCH_B, SYNTHETIC_BRANCH_ID } = await import("../logic/testSupport/branchingFixture");
const { discoverableHintCandidates } = await import("../logic/discovery/hintTarget");
const { gameReducer } = await import("./gameReducer");
const { createEmptyPizza } = await import("./pizzaState");
const { isAdoptedRecipe, shopCohortState, shopEverythingOwnedState, shopResearchCohorts } = await import("./testSupport/shopResearch");
type GameAction = Parameters<typeof gameReducer>[1];
type GameState = ReturnType<typeof gameReducer>;

const B = SYNTHETIC_BRANCH_ID as string;
const BAKE = 68;
const isSauce = (id: string) => getIngredient(id)?.category === "sauce";
const act = (s: GameState, ...actions: GameAction[]) => actions.reduce(gameReducer, s);
const poolIds = (s: GameState) => discoverableHintCandidates(s).map((r) => r.id as string).sort();
const PAIR = shopResearchCohorts().find((c) => c.unlockId === "zucchini")!;
const [A, A2] = PAIR.members;

/** One Free Cooking round with exactly `recipeId`'s ingredients (each at its required count), baked and registered. */
function cook(s: GameState, recipeId: string): GameState {
  const r = RECIPES.find((x) => x.id === recipeId)!;
  const pizza = {
    ...createEmptyPizza(),
    sauceIds: r.requiredIngredients.filter((q) => isSauce(q.ingredientId)).map((q) => q.ingredientId).slice(0, 1),
    toppings: r.requiredIngredients
      .filter((q) => !isSauce(q.ingredientId))
      .flatMap((q) => Array.from({ length: Math.max(1, q.minCount) }, () => q.ingredientId))
      .map((ingredientId, i) => ({ id: `w${i}`, ingredientId, x: 30 + (i % 8) * 5, y: 40 + Math.floor(i / 8) * 8 })),
    bakeResult: BAKE,
  };
  s = { ...act(s, { type: "START_FREE_COOK" }), pizza };
  s = act(s, { type: "START_BAKE" }, { type: "CONFIRM_BAKE", value: BAKE });
  for (let i = 0; i < 6 && s.phase !== "RESULT"; i += 1) s = act(s, { type: "CONFIRM_MAKING_STEP" });
  expect(s.phase).toBe("RESULT");
  return act(s, { type: "REGISTER_TO_DEX" });
}
const discovered = (s: GameState) => s.dex.filter((e) => e.discovered).map((e) => e.recipeId as string).sort();

describe("real reducer over a pool of 2 (the shop model)", () => {
  it("the mocked B is the fixture's B; it is outside the adopted catalog, so it is no candidate even with every material owned (K14)", () => {
    expect(B_LITERAL).toEqual(SYNTHETIC_BRANCH_B);
    expect(RECIPES.map((r) => r.id)).toContain(B);
    expect(isAdoptedRecipe(B)).toBe(false);
    const s = shopEverythingOwnedState();
    for (const q of B_LITERAL.requiredIngredients) expect(s.ownedIngredientIds, q.ingredientId).toContain(q.ingredientId);
    expect(poolIds(s).length).toBeGreaterThan(1);
    expect(poolIds(s)).not.toContain(B);
  });

  it("K14: cooking B exactly is an ORIGINAL, never a discovery; the Dex and the pool do not change", () => {
    const s = shopEverythingOwnedState();
    const after = cook(s, B);
    expect(after.lastDiscovery).toMatchObject({ kind: "ORIGINAL" });
    expect(discovered(after)).toEqual(discovered(s));
    expect(poolIds(after)).toEqual(poolIds(s));
  });

  it("the adopted pair, one order then the other: the first is discovered and leaves the other the only target; then that one", () => {
    let s = shopCohortState(PAIR);
    expect(poolIds(s)).toEqual([A, A2].sort());
    s = cook(s, A);
    expect(s.lastDiscovery).toMatchObject({ kind: "NEW_DISCOVERY", recipeId: A });
    expect(poolIds(s)).toEqual([A2]);
    s = cook(s, A2);
    expect(s.lastDiscovery).toMatchObject({ kind: "NEW_DISCOVERY", recipeId: A2 });
    expect(poolIds(s)).toEqual([]);
  });

  it("both orders end in the same Dex and shop state (order is not authority)", () => {
    const run = (first: string, second: string) => cook(cook(shopCohortState(PAIR), first), second);
    const ab = run(A, A2);
    const ba = run(A2, A);
    expect(discovered(ab)).toEqual(discovered(ba));
    expect(discovered(ab)).toEqual(expect.arrayContaining([A, A2]));
    expect([...ab.unlockedForShopIngredientIds].sort()).toEqual([...ba.unlockedForShopIngredientIds].sort());
    expect(ab.shop.reputation).toBe(ba.shop.reputation);
  });
});
