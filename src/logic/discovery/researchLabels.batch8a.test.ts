import { describe, expect, it } from "vitest";
import { DISCOVERY_LADDER } from "../../data/discoveryLadder";
import { STARTER_INGREDIENT_IDS } from "../../data/ingredients";
import { countsTowardLadder, participatesInLunchRush, RECIPES } from "../../data/recipes";
import { isCutEligible } from "../../data/cookingProfiles";
import { RECIPE_HINT_ROLES } from "../../data/recipeHintRoles";
import { researchEntryViews } from "../../state/discoveryHint";
import { recipeChapter, recipeKeyStep } from "../../state/recipeChapters";
import { ordinaryLadderSteps, ordinaryRecipes } from "../catalog/testSupport/lateIds";
import {
  isAdoptedRecipe,
  shopCohortState,
  shopEverythingOwnedState,
  shopResearchCohorts,
  type ShopResearchCohort,
} from "../../state/testSupport/shopResearch";

/**
 * Batch 8a (Owner-approved 2026-10-18): chilean-napolitana (key step 20, fresh-tomato), spanish-chorizo-pizza (28, bell-pepper) and frango-catupiry
 * (44, catupiry) are non-credit, zero-material branching Research entries. This pins every visible classification / label change they cause, and that
 * the 57 earlier recipes keep their ladder credit, chapter, key step, Lunch Rush and Hint declarations. Production data only; nothing is saved.
 */
const BATCH = ["chilean-napolitana", "spanish-chorizo-pizza", "frango-catupiry"] as const;

describe("Batch 8a: classification of the three recipes", () => {
  it("are the tail (No.58-60), non-credit (frango-catupiry credited since #561), Lunch Rush opt-out, key-free, no CUT", () => {
    expect(RECIPES.slice(57, 60).map((r) => r.id)).toEqual([...BATCH]);
    for (const id of BATCH) {
      expect(countsTowardLadder(id), id).toBe(id === "frango-catupiry"); // #561: the one credited member
      expect(participatesInLunchRush(id), id).toBe(false);
      expect(isCutEligible(id), id).toBe(false);
      expect(RECIPE_HINT_ROLES[id], id).toEqual({ keyFree: true });
    }
  });

  it("add no ingredient and no ladder step (zero new materials)", () => {
    const stepIngredients = DISCOVERY_LADDER.steps.flatMap((s) => s.ingredientIds);
    for (const id of BATCH) {
      const recipe = RECIPES.find((r) => r.id === id)!;
      expect(DISCOVERY_LADDER.steps.some((s) => s.keyRecipeId === id), id).toBe(false);
      for (const q of recipe.requiredIngredients) {
        expect(STARTER_INGREDIENT_IDS.includes(q.ingredientId) || stepIngredients.includes(q.ingredientId), `${id} ${q.ingredientId}`).toBe(true);
      }
    }
  });

  it("key steps / chapters: chilean 20 / Ch.3, chorizo 28 / Ch.3, frango 44 / Ch.4", () => {
    const at = (id: string) => RECIPES.find((r) => r.id === id)!;
    expect([recipeKeyStep(at("chilean-napolitana")), recipeChapter(at("chilean-napolitana"))]).toEqual([20, 3]);
    expect([recipeKeyStep(at("spanish-chorizo-pizza")), recipeChapter(at("spanish-chorizo-pizza"))]).toEqual([28, 3]);
    expect([recipeKeyStep(at("frango-catupiry")), recipeChapter(at("frango-catupiry"))]).toEqual([44, 4]);
  });
});

describe("Batch 8a: the existing 57 recipes keep their progression declarations", () => {
  it("credit / Lunch Rush opt-out / ladder keys of the earlier recipes are unchanged (credited 56 -- Issue #561 promoted frango-catupiry --, non-credit only calabresa, aussie, chilean, chorizo)", () => {
    // E5: the late recipe (credited, appended after every ordinary one) is excluded; its progression is pinned in lateCatalog.ikura.test.ts.
    expect(ordinaryRecipes(RECIPES).filter((r) => !countsTowardLadder(r.id)).map((r) => r.id)).toEqual(["brazilian-calabresa", "aussie", ...BATCH.filter((id) => id !== "frango-catupiry"), "grandma-pizza", "porcini-pizza", "jamaican-jerk-chicken-pizza", "supreme-pizza", "nigerian-suya-pizza", "reina-pepiada-pizza", "pizza-alla-crudaiola"]); // (Expansion Batch 19 appends the non-credit pizza-alla-crudaiola; Expansion Batch 18 appends the non-credit reina-pepiada-pizza; Expansion Batch 15 appends the non-credit nigerian-suya-pizza; Square Dough E-2 appends the non-credit grandma-pizza; B12 appends the non-credit jamaican-jerk-chicken-pizza; Expansion Batch 12 appends the non-credit supreme-pizza)
    expect(ordinaryRecipes(RECIPES).filter((r) => countsTowardLadder(r.id))).toHaveLength(84); // (Expansion Batch 25 adds one credited ordinary recipe: buffalo-cauliflower-pizza, ordinary step 81; the five other T25 recipes are late) (Expansion Batch 24 adds six credited recipes: diavola-pizza, frutti-di-mare, peruvian-aji-amarillo, south-african-boerewors, thai-chicken-pizza, peking-duck-pizza) (Expansion Batch 23 adds one credited recipe, apple-cinnamon-dessert; Expansion Batch 20-A adds one credited recipe, pesto-noci-pizza; Expansion Batch 19 adds one credited recipe, pesto-burrata-pizza; Expansion Batch 18 adds one credited recipe, baingan-bharta-pizza; Expansion Batch 17 adds one credited recipe, goulash-pizza; Expansion Batch 16 adds one credited recipe, ume-shiso-pizza; Expansion Batch 14 adds one credited recipe, moussaka-style-pizza; Expansion Batch 13 adds one credited recipe, potato-mayo-pizza; Expansion Batch 12 adds one credited recipe, pizza-alla-norma; supreme-pizza is non-credit; grandma-pizza and B11 S1's porcini-pizza are non-credit; Expansion Batch 10 PR-1 adds five credited recipes, B11 S1 two) 56 after Batch 8a; Batch 8b's shirasu-pizza, New Sauces Phase A's flammkuchen and Phase B-1's sichuan-eggplant-pizza are credited (+1 each)
    expect(ordinaryRecipes(RECIPES).filter((r) => participatesInLunchRush(r.id))).toHaveLength(25);
    expect(ordinaryLadderSteps(DISCOVERY_LADDER.steps)).toHaveLength(81); // Expansion Batch 25 appended step 81 (buffalo-cauliflower-pizza); Expansion Batch 24 appended steps 75-80 (six steps, one per recipe); Expansion Batch 23 appended step 74; Expansion Batch 22 appended steps 72 and 73; Expansion Batch 20-A appended step 71; Expansion Batch 19 appended step 70; Expansion Batch 18 appended step 69; Expansion Batch 17 appended step 68; Expansion Batch 16 appended step 67; Expansion Batch 14 appended step 66; Expansion Batch 13 appended step 65; Expansion Batch 12 appended step 64; Batch 8a appended none (53); Batch 8b appended step 54; New Sauces Phase A appended step 55; Phase B-1 appended step 56; Expansion Batch 10 PR-1 appended steps 57-61
    expect(DISCOVERY_LADDER.steps.slice(0, 53).some((s) => (BATCH as readonly string[]).includes(s.keyRecipeId))).toBe(false);
    expect(ordinaryRecipes(RECIPES)).toHaveLength(95); // Expansion Batch 25 (+1: buffalo-cauliflower-pizza); Expansion Batch 24 (+6: diavola-pizza, frutti-di-mare, peruvian-aji-amarillo, south-african-boerewors, thai-chicken-pizza, peking-duck-pizza); Expansion Batch 23 (+1: apple-cinnamon-dessert); Expansion Batch 22 (+2: buffalo-chicken, speck-e-brie); Expansion Batch 20-A (+1: pesto-noci-pizza); Expansion Batch 19 (+2: pesto-burrata-pizza, pizza-alla-crudaiola); Expansion Batch 18 (+2: baingan-bharta-pizza, reina-pepiada-pizza); Expansion Batch 17 (+1: goulash-pizza); Expansion Batch 16 (+1: ume-shiso-pizza); Expansion Batch 15 (+1: nigerian-suya-pizza); Expansion Batch 14 (+1: moussaka-style-pizza); Expansion Batch 13 (+1: potato-mayo-pizza); B12 (+1: jamaican-jerk-chicken-pizza); + Expansion Batch 12 (supreme-pizza, pizza-alla-norma); 60 after Batch 8a; + B11 S1 (three: boscaiola, porcini-pizza, pescatore); + Expansion Batch 10 PR-1 (five); + Square Dough E-2's grandma-pizza; + Batch 8b's shirasu-pizza + New Sauces Phase A's flammkuchen + Phase B-1's sichuan-eggplant-pizza
  });
});

/**
 * Phase 5 (Q11 wave 2, Issue #901): the labels under the shop model. A cohort's scene opens its stages with every other open-stage
 * recipe developed (the legacy "step N, every earlier non-credit recipe found"). Of the three Batch 8a recipes only chilean-napolitana
 * is adopted; spanish-chorizo-pizza and frango-catupiry (and their cohort partners supreme-pizza and brazilian-catupiry-corn-pizza) are
 * outside the 60, so under K14 (a) their check is that the shop model never lists them as research entries.
 */
const labelsOf = (cohort: ShopResearchCohort, found: readonly string[] = []): Record<string, string> => {
  const s = shopCohortState(cohort, found);
  return Object.fromEntries(researchEntryViews({ dex: s.dex, shop: s.shop, ownedIngredientIds: s.ownedIngredientIds }).map((v) => [v.recipeId, v.label]));
};
const cohortWith = (recipeId: string) => shopResearchCohorts().find((c) => c.members.includes(recipeId))!;

describe("Batch 8a: Research labels (anonymous; the letter only)", () => {
  it("chilean joins pesto-caprese's tomato cohort -> two entries A / B", () => {
    const tomato = cohortWith("chilean-napolitana");
    expect([...tomato.members].sort()).toEqual(["chilean-napolitana", "pesto-caprese"]);
    const l = labelsOf(tomato);
    expect(Object.keys(l).sort()).toEqual(["chilean-napolitana", "pesto-caprese"]);
    expect(Object.values(l).sort()).toEqual(["？？？ピザ A（トマト）", "？？？ピザ B（トマト）"]);
  });

  it("the zucchini pair keeps A / B", () => {
    const l = labelsOf(cohortWith("ratatouille-pizza"));
    expect(l["ratatouille-pizza"]).toBe("？？？ピザ A（ズッキーニ）");
    expect(l["pesto-vegetariana"]).toBe("？？？ピザ B（ズッキーニ）");
  });

  it("K14: spanish-chorizo / supreme-pizza (bell pepper) and frango-catupiry / brazilian-catupiry-corn-pizza (catupiry) are outside the 60 and never a research entry, even with every material owned", () => {
    const outside = ["spanish-chorizo-pizza", "supreme-pizza", "frango-catupiry", "brazilian-catupiry-corn-pizza"];
    for (const id of outside) expect(isAdoptedRecipe(id), id).toBe(false);
    const s = shopEverythingOwnedState();
    const ids = researchEntryViews({ dex: s.dex, shop: s.shop, ownedIngredientIds: s.ownedIngredientIds }).map((v) => v.recipeId as string);
    expect(ids.length).toBeGreaterThan(0);
    for (const id of outside) expect(ids, id).not.toContain(id);
    // and the shop model's cohorts never pair an adopted recipe with them
    for (const c of shopResearchCohorts()) for (const id of outside) expect(c.members, id).not.toContain(id);
  });

  it("a sibling's discovery never moves the other letter (stable identity)", () => {
    const tomato = cohortWith("chilean-napolitana");
    const both = labelsOf(tomato);
    expect(labelsOf(tomato, ["chilean-napolitana"])["pesto-caprese"]).toBe(both["pesto-caprese"]);
    expect(labelsOf(tomato, ["pesto-caprese"])["chilean-napolitana"]).toBe(both["chilean-napolitana"]);
  });

  it("no label names a recipe, ingredient list or No.", () => {
    // (the legacy scenes: the tomato and zucchini cohorts)
    const labels = [...Object.values(labelsOf(cohortWith("chilean-napolitana"))), ...Object.values(labelsOf(cohortWith("ratatouille-pizza")))];
    expect(labels).toHaveLength(4);
    for (const label of labels) {
      expect(label).toMatch(/^？？？ピザ( [A-Z]+)?（[^（）]+）$/);
      for (const r of RECIPES) expect(label).not.toContain(r.nameJa);
    }
  });
});
