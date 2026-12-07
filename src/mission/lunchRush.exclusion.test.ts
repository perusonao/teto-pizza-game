import { describe, expect, it } from "vitest";
import { participatesInLunchRush, RECIPES, type Recipe } from "../data/recipes";
import { discoverAll } from "../logic/testSupport/branchingFixture";
import { STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { missionOrderRecipeIds, pickMissionOrder } from "./lunchRush";
import { MENU_CATALOG } from "../data/menuCatalog";
import { shopAt } from "../logic/testSupport/shopReach";
import { ordinaryRecipes } from "../logic/catalog/testSupport/lateIds";

/**
 * Discovery 3.0 PR-4b-A (D-4): `lunchRush: false` keeps a recipe out of every Lunch Rush order pool
 * at the one merge point (`missionOrderRecipeIds`), and can be lifted later by removing the field.
 */

const allOwned = [...new Set([...STARTER_INGREDIENT_IDS, ...RECIPES.flatMap((r) => r.requiredIngredients.map((q) => q.ingredientId))])];
/** Shop model: the pool is the menu (adopted recipes, stages open), so the top stage opens every adopted recipe. */
const inputs = { dex: discoverAll(RECIPES.map((r) => r.id)), ownedIngredientIds: allOwned, inventory: {}, shop: shopAt(340) };
const ADOPTED: ReadonlySet<string> = new Set(MENU_CATALOG.map((e) => e.recipeId));
/** An adopted recipe that takes part in Lunch Rush (the opt-out subject of the cases below). */
const SUBJECT = RECIPES.find((r) => ADOPTED.has(r.id) && r.id !== "margherita" && participatesInLunchRush(r.id))!.id;
const optOut = (id: string): Recipe[] => RECIPES.map((r) => (r.id === id ? { ...r, lunchRush: false as const } : r));

describe("lunchRush: false foundation", () => {
  it("the 25 original production recipes all participate; only brazilian-calabresa (PR-4b-B), No.27 pesto-pollo and Expansion Slice 1 pesto-gamberi opt out (and, since TQ-1D, aussie)", () => {
    expect((ordinaryRecipes(RECIPES) as readonly Recipe[]).filter((r) => r.lunchRush === false).map((r) => r.id)).toEqual([
      "brazilian-calabresa",
      "pesto-pollo",
      "pesto-gamberi",
      "vongole",
      "pesto-vegetariana",
      "ratatouille-pizza",
      "aussie",
      "pesto-trapanese",
      "baba-ganoush-pizza",
      "prosciutto-funghi",
      "veggie-supreme-pizza",
      "jamon-serrano-pizza",
      "calabresa-argentina",
      "rucola-e-grana",
      "vegan-cashew-cheese-pizza",
      "pesto-salmone",
      "bacalhau",
      "full-english-pizza",
      "palmito-pizza",
      "polish-kielbasa",
      "porchetta-pizza",
      "salsiccia-e-friarielli",
      "brazilian-catupiry-corn-pizza",
      "jalapeno-popper-pizza",
      "pizza-feta-eliniki",
      "pizza-moscow",
      "pizza-bianca-ricotta",
      "pizza-overload",
      "california-style-pizza",
      "spinach-artichoke-pizza",
      "eggplant-ricotta-pizza",
      "new-zealand-lamb-pizza",
      "chilean-napolitana",
      "spanish-chorizo-pizza",
      "frango-catupiry",
      "shirasu-pizza",
      "flammkuchen",
      "sichuan-eggplant-pizza",
      "grandma-pizza",
      "curry-pizza-japan",
      "rendang-pizza",
      "tandoori-paneer-pizza",
      "currywurst",
      "cuban-pizza",
      "boscaiola",
      "porcini-pizza",
      "pescatore",
      "jamaican-jerk-chicken-pizza",
      "supreme-pizza",
      "pizza-alla-norma",
      "potato-mayo-pizza",
      "moussaka-style-pizza",
      "nigerian-suya-pizza",
      "ume-shiso-pizza",
      "goulash-pizza",
      "baingan-bharta-pizza",
      "reina-pepiada-pizza",
      "pesto-burrata-pizza",
      "pizza-alla-crudaiola",
      "pesto-noci-pizza",
      "buffalo-chicken",
      "speck-e-brie",
      "apple-cinnamon-dessert",
      "diavola-pizza",
      "frutti-di-mare",
      "peruvian-aji-amarillo",
      "south-african-boerewors",
      "thai-chicken-pizza",
      "peking-duck-pizza",
      "buffalo-cauliflower-pizza", // Expansion Batch 25 (#780): the one ordinary T25 recipe, `lunchRush: false` by the train-spec default
    ]); // opt-out total = 69 (Expansion Batch 25 adds one; Expansion Batch 24 adds six, all `lunchRush: false` by the train-spec default); earlier: 62 (Expansion Batch 23 adds one); earlier: 61 (Expansion Batch 22 adds two; Expansion Batch 20-A adds one; Expansion Batch 19 adds two; Expansion Batch 18 adds two; Expansion Batch 17 adds one; Expansion Batch 16 adds one; Expansion Batch 15 adds one; Expansion Batch 13 adds one; B12 adds one; Expansion Batch 10 PR-1 adds five; B11 S1 adds three; Expansion Batch 12 adds two)
    const original = (RECIPES as readonly Recipe[]).filter((r) => r.lunchRush !== false);
    expect(original).toHaveLength(25);
    expect(original.every((r) => participatesInLunchRush(r.id))).toBe(true);
    expect(participatesInLunchRush("brazilian-calabresa")).toBe(false);
    expect(participatesInLunchRush("pesto-pollo")).toBe(false);
    expect(participatesInLunchRush("pesto-gamberi")).toBe(false);
    expect(participatesInLunchRush("vongole")).toBe(false);
    expect(participatesInLunchRush("pesto-vegetariana")).toBe(false);
    expect(participatesInLunchRush("ratatouille-pizza")).toBe(false);
    for (const id of ["baba-ganoush-pizza", "prosciutto-funghi", "veggie-supreme-pizza", "jamon-serrano-pizza", "calabresa-argentina", "rucola-e-grana", "vegan-cashew-cheese-pizza", "pesto-salmone", "bacalhau", "full-english-pizza", "palmito-pizza", "polish-kielbasa", "porchetta-pizza", "salsiccia-e-friarielli", "brazilian-catupiry-corn-pizza", "jalapeno-popper-pizza", "pizza-feta-eliniki", "pizza-moscow", "pizza-bianca-ricotta", "pizza-overload", "california-style-pizza", "spinach-artichoke-pizza", "eggplant-ricotta-pizza", "new-zealand-lamb-pizza", "chilean-napolitana", "spanish-chorizo-pizza", "frango-catupiry", "shirasu-pizza"]) expect(participatesInLunchRush(id), id).toBe(false); // Expansion Batches 1-5 + Batch 6 PR-2 + Batch 7a + Batch 8a
    expect(participatesInLunchRush("aussie")).toBe(false); // TQ-1D: Lunch Rush never serves a Technique recipe
    // Shop model: the pool is the adopted participants, not every participant.
    expect(missionOrderRecipeIds(inputs).sort()).toEqual(original.filter((r) => ADOPTED.has(r.id)).map((r) => r.id).sort());
  });

  it("brazilian-calabresa discovered + every ingredient owned + in stock still never enters the pool or a draw", () => {
    expect(inputs.ownedIngredientIds).toEqual(expect.arrayContaining(["tomato-sauce", "sausage", "onion", "black-olive", "oregano"]));
    const pool = missionOrderRecipeIds(inputs);
    expect(pool).not.toContain("brazilian-calabresa");
    for (let i = 0; i < 300; i += 1) {
      expect(pickMissionOrder(pool, pool, undefined)?.recipeId).not.toBe("brazilian-calabresa");
    }
  });

  it("an opted-out recipe never enters the mission order pool, even discovered + owned + in stock", () => {
    const pool = missionOrderRecipeIds(inputs, [], optOut(SUBJECT));
    expect(pool).not.toContain(SUBJECT);
    const participating = (RECIPES as readonly Recipe[]).filter((r) => r.lunchRush !== false && ADOPTED.has(r.id)).length; // derived: no per-batch pin
    expect(pool).toHaveLength(participating - 1); // - the opted-out subject
  });

  it("only the explicit false opts out: absent, unknown id and true-ish values participate", () => {
    expect(participatesInLunchRush("margherita", [{ id: "margherita" }])).toBe(true);
    expect(participatesInLunchRush("not-a-recipe", optOut("margherita"))).toBe(true);
    expect(participatesInLunchRush("margherita", optOut("margherita"))).toBe(false);
  });

  it("it can be lifted later: removing the field puts the recipe straight back", () => {
    expect(missionOrderRecipeIds(inputs, [], optOut(SUBJECT))).not.toContain(SUBJECT);
    expect(missionOrderRecipeIds(inputs, [], RECIPES)).toContain(SUBJECT);
  });

  it("an order is never drawn for an opted-out recipe (many draws)", () => {
    const pool = missionOrderRecipeIds(inputs, [], optOut("margherita"));
    for (let i = 0; i < 200; i += 1) {
      expect(pickMissionOrder(pool, pool, undefined)?.recipeId).not.toBe("margherita");
    }
  });
});
