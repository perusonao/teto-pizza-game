import { describe, expect, it } from "vitest";
import { RECIPE_DISCOVERY_CATALOG } from "../../data/discoveryCatalog";
import { getIngredient } from "../../data/ingredients";
import { RECIPES, type Recipe } from "../../data/recipes";
import { researchEntryViews } from "../../state/discoveryHint";
import { registerScoreToDex, type DexState } from "../../state/dex";
import { createEmptyPizza, type PizzaState } from "../../state/pizzaState";
import { recipeDiscoveryState, type RecipeDiscoveryInputs } from "../../state/recipeDiscoveryState";
import { discoveredDex } from "../../state/testSupport/guidedRound";
import { isAdoptedRecipe, shopEverythingOwnedState, shopResearchState } from "../../state/testSupport/shopResearch";
import { activeShopCatalog, catalogRecipes } from "../progression/shopProgression";
import type { ScoreBreakdown } from "../../logic/scoring";
import { discoverableHintCandidates, selectHintTarget } from "./hintTarget";
import { classifyNearMiss, type NearMiss } from "./nearMiss";
import { signatureOfPizza } from "./signature";

/**
 * Phase 5 (Q11 wave 2, K14 (a), Owner 2026-12-06): ume-shiso-pizza is outside the 60, so under the shop model it is never
 * developable -- its data is kept for a later catalog. The legacy "what ume-shiso changes at step 67" becomes "ume-shiso changes
 * nothing": with umeboshi-paste owned (and every material in A / C) it never joins the pool, never moves the Hint target, never
 * alters an おしい reading and is never a Research entry, while its neighbour shirasu-pizza (adopted) behaves as before.
 *
 * Expansion Batch 16 (Issue #736): the effect of ume-shiso-pizza on "おしい" (near-miss) classification, the Hint target and the Research display at ordinary ladder step 67, measured over the REAL discoverable pool
 * of that moment (every recipe the player can cook right after buying umeboshi-paste), with shirasu-pizza (its Jaccard 0.60 neighbour, a B16-only exception) both discovered and undiscovered. Production data only; nothing is saved.
 */
const ME = "ume-shiso-pizza";
const SHIRASU = "shirasu-pizza";
const SCORE: ScoreBreakdown = { matchScore: 100, ingredientScore: 100, placementScore: 100, bakeScore: 100, total: 60, stars: 3 };
const isSauce = (id: string) => getIngredient(id)?.category === "sauce";
const pizzaOf = (ids: readonly string[]): PizzaState =>
  ({
    ...createEmptyPizza(),
    sauceIds: ids.filter(isSauce),
    toppings: ids.filter((id) => !isSauce(id)).map((ingredientId, i) => ({ id: `p${i}`, ingredientId, x: 30 + i * 2, y: 50 })),
    bakeResult: 70,
  }) as PizzaState;

const recipesWithout = RECIPES.filter((r) => r.id !== ME);
const catalogWithout = RECIPE_DISCOVERY_CATALOG.filter((t) => t.recipeId !== ME);
const scene = (s: { dex: DexState; shop: RecipeDiscoveryInputs["shop"]; ownedIngredientIds: readonly string[]; unlockedForShopIngredientIds: readonly string[]; inventory: Record<string, number> }): RecipeDiscoveryInputs =>
  ({ dex: s.dex, shop: s.shop, ownedIngredientIds: s.ownedIngredientIds, unlockedForShopIngredientIds: s.unlockedForShopIngredientIds, inventory: s.inventory });
// A: every stage open, every material owned (umeboshi-paste included), nothing developed but margherita;
// B: shirasu-pizza the lone research entry, umeboshi-paste bought as well; C: A with every adopted recipe developed.
const everything = shopEverythingOwnedState();
const sceneA = scene(everything);
const shirasuOnly = shopResearchState(SHIRASU);
const sceneB = scene({ ...shirasuOnly, ownedIngredientIds: [...shirasuOnly.ownedIngredientIds, "umeboshi-paste"], unlockedForShopIngredientIds: [...shirasuOnly.unlockedForShopIngredientIds, "umeboshi-paste"], inventory: { ...shirasuOnly.inventory, "umeboshi-paste": 10 } });
const sceneC = scene({ ...everything, dex: discoveredDex(catalogRecipes(activeShopCatalog()).map((r) => r.id as string)) });
const mk = (i: RecipeDiscoveryInputs) => i;
const dexA = sceneA;
const dexB = sceneB;
const dexC = sceneC;
const poolIds = (dex: RecipeDiscoveryInputs, recipes: readonly Recipe[]) => discoverableHintCandidates(mk(dex), recipes).map((r) => r.id as string).sort();
const show = (n: NearMiss | null) => (n === null ? "null" : `${n.kind}${n.sauceStep ? "/" + n.sauceStep : ""}(d${n.distance})`);

describe("step 67 (right after buying umeboshi-paste): the real discoverable pool", () => {
  it("scenario A (every material owned, nothing developed): K14 -- ume-shiso-pizza is outside the 60 and never joins the pool; nothing else changes", () => {
    expect(isAdoptedRecipe(ME)).toBe(false);
    expect(isAdoptedRecipe(SHIRASU)).toBe(true);
    expect(sceneA.ownedIngredientIds).toContain("umeboshi-paste");
    const before = poolIds(dexA, recipesWithout);
    expect(before.length).toBeGreaterThan(1); // other undeveloped recipes are makeable: the pool is open
    expect(poolIds(dexA, RECIPES)).toEqual(before);
    expect(before).not.toContain(ME);
  });

  it("scenario B (shirasu-pizza the lone entry, umeboshi-paste bought): {shirasu-pizza} stays {shirasu-pizza}; scenario C (every adopted recipe developed): {} stays {} although ume-shiso is makeable", () => {
    expect(poolIds(dexB, recipesWithout)).toEqual([SHIRASU]);
    expect(poolIds(dexB, RECIPES)).toEqual([SHIRASU]);
    expect(recipeDiscoveryState(RECIPES.find((r) => r.id === ME)!, dexC)).toBe("DISCOVERABLE");
    expect(poolIds(dexC, recipesWithout)).toEqual([]);
    expect(poolIds(dexC, RECIPES)).toEqual([]);
  });

  it("Hint target: A is OPEN_POOL with or without ume-shiso; B keeps auto-targeting shirasu-pizza (ume-shiso never opens a pool, a Research Target on it is ignored); C never targets ume-shiso", () => {
    expect(selectHintTarget(mk(dexA), { recipes: recipesWithout }).kind).toBe("OPEN_POOL");
    expect(selectHintTarget(mk(dexA)).kind).toBe("OPEN_POOL");
    expect(selectHintTarget(mk(dexB), { recipes: recipesWithout })).toMatchObject({ kind: "TARGET", recipeId: SHIRASU });
    const after = selectHintTarget(mk(dexB));
    expect(after).toEqual({ kind: "TARGET", recipeId: SHIRASU, source: "auto" });
    expect(JSON.stringify(after)).not.toMatch(/ume-shiso|umeboshi/);
    expect(selectHintTarget(mk(dexB), { researchTargetId: ME })).toEqual({ kind: "TARGET", recipeId: SHIRASU, source: "auto" });
    expect(selectHintTarget(mk(dexB), { researchTargetId: SHIRASU })).toMatchObject({ kind: "TARGET", recipeId: SHIRASU, source: "research" });
    expect(selectHintTarget(mk(dexC))).not.toMatchObject({ recipeId: ME });
  });
});

describe("'おしい' over the whole step-67 pool", () => {
  const ME_SET = ["mozzarella", "shiso", "umeboshi-paste", "whitebait"].join("|");
  for (const [name, dex] of [["A (everything owned)", dexA], ["B (shirasu the lone entry)", dexB]] as const) {
    const candAfter = discoverableHintCandidates(mk(dex));
    const candBefore = discoverableHintCandidates(mk(dex), recipesWithout);
    const poolIngredients = [...new Set(candAfter.flatMap((r) => r.requiredIngredients.map((q) => q.ingredientId as string)))].sort();
    const nonSauce = poolIngredients.filter((id) => !isSauce(id));
    const sauces: (string | null)[] = [null, "umeboshi-paste", "tomato-sauce", "curry-ketchup", "olive-oil"];
    // (1) exhaustive over the neighbourhood: every subset of {mozzarella, whitebait, shiso, lemon} x every sauce option
    const core = ["mozzarella", "whitebait", "shiso", "lemon"];
    const attempts: string[][] = [];
    for (let m = 1; m < 16; m += 1) for (const sa of sauces) attempts.push([...core.filter((_, i) => m & (1 << i)), ...(sa ? [sa] : [])]);
    // (2) seeded random attempts over EVERY ingredient of the pool, so a neighbour elsewhere is covered too
    let seed = 20261103;
    const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    for (let n = 0; n < 1500; n += 1) {
      const size = Math.min(nonSauce.length, 2 + Math.floor(rnd() * 5));
      const ids = new Set<string>();
      while (ids.size < size) ids.add(nonSauce[Math.floor(rnd() * nonSauce.length)]);
      const sa = sauces[Math.floor(rnd() * sauces.length)];
      attempts.push([...ids, ...(sa ? [sa] : [])]);
    }
    const read = (ids: string[], after: boolean) => {
      const sig = signatureOfPizza(pizzaOf(ids));
      return after ? classifyNearMiss(sig, candAfter) : classifyNearMiss(sig, candBefore, { catalog: catalogWithout, recipes: recipesWithout });
    };

    it(`${name}: the universe is meaningful (more than the neighbourhood)`, () => {
      expect(candAfter.length).toBeGreaterThan(0);
      expect(nonSauce).toEqual(expect.arrayContaining(["mozzarella", "whitebait", "shiso"]));
      expect(attempts.length).toBeGreaterThan(1500);
    });

    it(`${name}: K14 -- ume-shiso changes no attempt at all (it is no shop candidate), not even its own exact pizza`, () => {
      expect(candAfter.map((r) => r.id as string)).not.toContain(ME);
      expect(attempts.some((ids) => [...ids].sort().join("|") === ME_SET)).toBe(true);
      for (const ids of attempts) expect(show(read(ids, true)), ids.join("+")).toBe(show(read(ids, false)));
    }, 120_000);

    it(`${name}: shirasu-pizza's neighbourhood (its pizza, and the lemon-less d=1 tie going to shirasu's ADD_ONE line) is untouched`, () => {
      for (const ids of [
        ["mozzarella", "lemon", "shiso", "whitebait"],
        ["mozzarella", "shiso", "whitebait"],
        ["mozzarella", "lemon", "whitebait"],
        ["lemon", "shiso", "whitebait"],
      ]) {
        const before = read(ids, false);
        const after = read(ids, true);
        // ume-shiso is no shop candidate, so shirasu-pizza's neighbourhood is untouched in both scenes.
        expect(show(after), ids.join("+")).toBe(show(before));
      }
    }, 120_000);

    it(`${name}: the result still carries only kind / distance / sauceStep / keyUnused (no recipe, no ingredient) for every attempt`, () => {
      for (const ids of attempts) {
        const n = read(ids, true);
        if (n) expect(Object.keys(n).every((k) => ["kind", "distance", "sauceStep", "keyUnused"].includes(k))).toBe(true);
      }
    }, 120_000);
  }
});

describe("Research display at step 67", () => {
  const views = (i: RecipeDiscoveryInputs) => researchEntryViews({ dex: i.dex, shop: i.shop, ownedIngredientIds: i.ownedIngredientIds });
  it("K14: no '？？？ピザ（梅肉）' entry even with umeboshi-paste owned and every adopted recipe developed; registering it changes nothing", () => {
    expect(views(dexC)).toEqual([]);
    for (const v of views(dexA)) expect(v.recipeId).not.toBe(ME);
    for (const v of views(dexA)) expect(v.label).not.toMatch(/梅肉|梅しそ|ume-shiso/);
    const registered = { ...dexC, dex: registerScoreToDex(dexC.dex, ME, SCORE).dex };
    expect(views(registered)).toEqual([]);
  });

  it("with shirasu-pizza undiscovered and umeboshi-paste bought, shirasu's entry keeps its own label (cohort key whitebait) and stands alone: nothing is lettered", () => {
    expect(views(dexB).map((v) => v.label)).toEqual(["？？？ピザ（しらす）"]);
  });
});
