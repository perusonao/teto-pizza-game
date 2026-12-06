import { describe, expect, it } from "vitest";
import { RECIPE_DISCOVERY_CATALOG } from "../../data/discoveryCatalog";
import { getIngredient } from "../../data/ingredients";
import { RECIPES, type Recipe } from "../../data/recipes";
import { researchEntryViews } from "../../state/discoveryHint";
import { registerScoreToDex } from "../../state/dex";
import { createEmptyPizza, type PizzaState } from "../../state/pizzaState";
import { recipeDiscoveryState, type RecipeDiscoveryInputs } from "../../state/recipeDiscoveryState";
import { discoveredDex } from "../../state/testSupport/guidedRound";
import { isAdoptedRecipe, shopEverythingOwnedState } from "../../state/testSupport/shopResearch";
import { activeShopCatalog, catalogRecipes } from "../progression/shopProgression";
import type { ScoreBreakdown } from "../../logic/scoring";
import { discoverableHintCandidates, selectHintTarget } from "./hintTarget";
import { researchCohortLetters } from "./researchEntry";
import { classifyNearMiss, type NearMiss } from "./nearMiss";
import { signatureOfPizza } from "./signature";

/**
 * Phase 5 (Q11 wave 2, K14 (a), Owner 2026-12-06): nigerian-suya-pizza and its neighbour rendang-pizza are both outside the 60, so
 * under the shop model neither is ever developable -- their data is kept for a later catalog. The legacy "what suya changes at
 * step 58" becomes "suya changes nothing": with beef (and every material) owned neither joins the pool, moves the Hint target,
 * alters an おしい reading of the adopted pool or shows a Research entry, even where both are makeable.
 *
 * Expansion Batch 15 (Issue #728): the effect of nigerian-suya-pizza on "おしい" (near-miss) classification, the Hint target and the Research display at ordinary ladder step 58, measured over the REAL
 * discoverable pool of that moment (every recipe the player can cook right after buying beef), not just the rendang / suya pair. Production data only; nothing is saved.
 */
const SUYA = "nigerian-suya-pizza";
const SCORE: ScoreBreakdown = { matchScore: 100, ingredientScore: 100, placementScore: 100, bakeScore: 100, total: 60, stars: 3 };
const isSauce = (id: string) => getIngredient(id)?.category === "sauce";
const pizzaOf = (ids: readonly string[]): PizzaState =>
  ({
    ...createEmptyPizza(),
    sauceIds: ids.filter(isSauce),
    toppings: ids.filter((id) => !isSauce(id)).map((ingredientId, i) => ({ id: `p${i}`, ingredientId, x: 30 + i * 2, y: 50 })),
    bakeResult: 70,
  }) as PizzaState;

const RENDANG = "rendang-pizza";
const recipesWithout = RECIPES.filter((r) => r.id !== SUYA);
const catalogWithout = RECIPE_DISCOVERY_CATALOG.filter((t) => t.recipeId !== SUYA);
const scene = (s: ReturnType<typeof shopEverythingOwnedState>): RecipeDiscoveryInputs => ({
  dex: s.dex,
  shop: s.shop,
  ownedIngredientIds: s.ownedIngredientIds,
  unlockedForShopIngredientIds: s.unlockedForShopIngredientIds,
  inventory: s.inventory,
});
// A: every stage open, every material owned (beef included), nothing developed but margherita; B: A with every adopted recipe
// developed (the legacy "everything else discovered, only rendang and suya remain").
const everything = shopEverythingOwnedState();
const sceneA = scene(everything);
const sceneB = scene({ ...everything, dex: discoveredDex(catalogRecipes(activeShopCatalog()).map((r) => r.id as string)) });
const poolIds = (i: RecipeDiscoveryInputs, recipes: readonly Recipe[]) => discoverableHintCandidates(i, recipes).map((r) => r.id as string).sort();
const show = (n: NearMiss | null) => (n === null ? "null" : `${n.kind}${n.sauceStep ? "/" + n.sauceStep : ""}(d${n.distance})`);

describe("step 58 (right after buying beef): the real discoverable pool", () => {
  it("scenario A (every material owned, nothing developed): K14 -- suya and rendang are outside the 60; neither joins the pool, and adding suya changes nothing", () => {
    expect(isAdoptedRecipe(SUYA)).toBe(false);
    expect(isAdoptedRecipe(RENDANG)).toBe(false);
    expect(sceneA.ownedIngredientIds).toContain("beef");
    const before = poolIds(sceneA, recipesWithout);
    expect(before.length).toBeGreaterThan(1); // other undeveloped recipes are makeable: the pool is open
    expect(poolIds(sceneA, RECIPES)).toEqual(before);
    expect(before).not.toContain(RENDANG);
    expect(before).not.toContain(SUYA);
  });

  it("scenario B (every adopted recipe developed): the pool stays {} with or without suya, although rendang and suya are both makeable", () => {
    for (const id of [SUYA, RENDANG]) expect(recipeDiscoveryState(RECIPES.find((r) => r.id === id)!, sceneB), id).toBe("DISCOVERABLE");
    expect(poolIds(sceneB, recipesWithout)).toEqual([]);
    expect(poolIds(sceneB, RECIPES)).toEqual([]);
  });

  it("Hint target: scenario A is OPEN_POOL with or without suya; scenario B never targets rendang or suya, and a Research Target on either is ignored", () => {
    expect(selectHintTarget(sceneA, { recipes: recipesWithout }).kind).toBe("OPEN_POOL");
    expect(selectHintTarget(sceneA).kind).toBe("OPEN_POOL");
    for (const options of [{}, { recipes: recipesWithout }, { researchTargetId: SUYA }, { researchTargetId: RENDANG }]) {
      const result = selectHintTarget(sceneB, options);
      expect(result.kind).not.toBe("TARGET");
      expect(JSON.stringify(result)).not.toMatch(/rendang|nigerian|suya/);
    }
    for (const researchTargetId of [SUYA, RENDANG]) expect(selectHintTarget(sceneA, { researchTargetId }).kind).toBe("OPEN_POOL");
  });
});

describe("'おしい' over the whole step-58 pool", () => {
  const SUYA_SET = ["beef", "green-pepper", "mozzarella", "onion"].join("|");
  const candAfter = discoverableHintCandidates(sceneA);
  const candBefore = discoverableHintCandidates(sceneA, recipesWithout);
  const poolIngredients = [...new Set(candAfter.flatMap((r) => r.requiredIngredients.map((q) => q.ingredientId as string)))].sort();
  const nonSauce = poolIngredients.filter((id) => !isSauce(id));
  const sauces: (string | null)[] = [null, "tomato-sauce", "curry-ketchup", "olive-oil", "pesto"];
  // (1) exhaustive over the rendang / suya neighbourhood: every subset of {beef, mozzarella, onion, green-pepper} x every sauce option
  const core = ["beef", "mozzarella", "onion", "green-pepper"];
  const attempts: string[][] = [];
  for (let m = 1; m < 16; m += 1) for (const sa of sauces) attempts.push([...core.filter((_, i) => m & (1 << i)), ...(sa ? [sa] : [])]);
  // (2) seeded random attempts over EVERY ingredient of the pool (sizes 2-6, a random sauce option), so a neighbour elsewhere in the pool is covered too
  let seed = 20261102;
  const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let n = 0; n < 1500; n += 1) {
    const size = 2 + Math.floor(rnd() * 5);
    const ids = new Set<string>();
    while (ids.size < size) ids.add(nonSauce[Math.floor(rnd() * nonSauce.length)]);
    const sa = sauces[Math.floor(rnd() * sauces.length)];
    attempts.push([...ids, ...(sa ? [sa] : [])]);
  }
  const read = (ids: string[], after: boolean) => {
    const sig = signatureOfPizza(pizzaOf(ids));
    return after ? classifyNearMiss(sig, candAfter) : classifyNearMiss(sig, candBefore, { catalog: catalogWithout, recipes: recipesWithout });
  };

  it("covers the pool: it holds many adopted recipes (never rendang or suya), and the universe includes their ingredients", () => {
    expect(candAfter.length).toBeGreaterThan(2);
    expect(candAfter.map((r) => r.id as string)).not.toEqual(expect.arrayContaining([SUYA]));
    expect(candAfter.map((r) => r.id as string)).not.toEqual(expect.arrayContaining([RENDANG]));
    expect(nonSauce).toEqual(expect.arrayContaining(core));
    expect(nonSauce.length).toBeGreaterThan(6);
    expect(attempts.length).toBeGreaterThan(1500);
  });

  it("K14: suya changes no attempt at all (it is no shop candidate), not even its own exact pizza", () => {
    expect(attempts.some((ids) => [...ids].sort().join("|") === SUYA_SET)).toBe(true);
    for (const ids of attempts) expect(show(read(ids, true)), ids.join("+")).toBe(show(read(ids, false)));
  }, 120_000);

  it("K14: the exact suya and rendang pizzas are no match for any shop candidate (they read as a miss, never as a developed recipe)", () => {
    const rendangSet = RECIPES.find((r) => r.id === RENDANG)!.requiredIngredients.map((q) => q.ingredientId as string);
    expect(read(SUYA_SET.split("|"), true)).not.toBeNull();
    expect(read(rendangSet, true)).not.toBeNull();
  });

  it("rendang's own neighbourhood reads exactly as before (suya adds nothing to it)", () => {
    for (const ids of [
      ["mozzarella", "beef", "onion"],
      ["mozzarella", "beef", "onion", "tomato-sauce"],
      ["mozzarella", "beef", "onion", "curry-ketchup"],
      ["mozzarella", "beef", "onion", "green-pepper", "curry-ketchup"],
      ["mozzarella", "beef", "curry-ketchup"],
      ["beef", "onion", "curry-ketchup"],
    ]) expect(show(read(ids, true)), ids.join("+")).toBe(show(read(ids, false)));
  });

  it("the result still carries only kind / distance / sauceStep / keyUnused (no recipe, no ingredient) for every attempt", () => {
    for (const ids of attempts) {
      const n = read(ids, true);
      if (n) expect(Object.keys(n).every((k) => ["kind", "distance", "sauceStep", "keyUnused"].includes(k))).toBe(true);
    }
  }, 120_000);
});

describe("Research display at step 58", () => {
  const views = (i: RecipeDiscoveryInputs) => researchEntryViews({ dex: i.dex, shop: i.shop, ownedIngredientIds: i.ownedIngredientIds });
  const ADOPTED = catalogRecipes(activeShopCatalog());

  it("K14: no （牛肉） entry for rendang or suya with beef owned; the cohort letters of the adopted catalog never include them, so no adopted letter moves", () => {
    const letters = researchCohortLetters(sceneA.ownedIngredientIds, ADOPTED);
    expect(letters.has(SUYA)).toBe(false);
    expect(letters.has(RENDANG)).toBe(false);
    expect(views(sceneB)).toEqual([]);
    for (const v of views(sceneA)) {
      expect([SUYA, RENDANG]).not.toContain(v.recipeId);
      expect(v.label).not.toMatch(/ナイジェリア|スヤ|ルンダン|suya|rendang/i);
    }
  });

  it("registering rendang-pizza (e.g. from an old save) opens no entry for suya", () => {
    const withRendang = { ...sceneB, dex: registerScoreToDex(sceneB.dex, RENDANG, SCORE).dex };
    expect(views(withRendang)).toEqual([]);
  });
});
