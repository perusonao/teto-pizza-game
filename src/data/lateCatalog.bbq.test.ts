import { afterEach, describe, expect, it, vi } from "vitest";
import { discoveredRecipeIds } from "../state/dex";
import { gameReducer, type GameState } from "../state/gameReducer";
import { canStartGuidedRound } from "../state/recipeDiscoveryState";
import { createGuidedInitialState } from "../state/testSupport/guidedRound";
import { isAdoptedRecipe, shopEverythingOwnedState } from "../state/testSupport/shopResearch";
import { commit, ringBatch } from "../state/testSupport/sauceKindFixtures";
import { DOUGH_CENTER } from "../logic/pizzaCoordinates";
import { matchDiscovery } from "../logic/discovery/matcher";
import { researchCohortLetters } from "../logic/discovery/researchEntry";
import { signatureOfPizza } from "../logic/discovery/signature";
import { materialOffer } from "../logic/materialShop";
import { activeProgressionModel } from "../logic/progression/progressionModel";
import { getReferenceSlots } from "../logic/pizzaReferenceLayout";
import { interleavedReferenceOf, sortedSlots } from "../logic/testSupport/interleavedReference";
import { ordinaryLadderSteps } from "../logic/catalog/testSupport/lateIds";
import { BBQ_CHICKEN_BATCH } from "../logic/catalog/testSupport/recipeBatchManifest";
import { productionCatalogView, validateBatchManifest } from "../logic/catalog/testSupport/recipeBatchValidator";
import { getCookingProfile } from "./cookingProfiles";
import { RECIPE_DISCOVERY_CATALOG, discoveryIdentityOf } from "./discoveryCatalog";
import { DISCOVERY_LADDER } from "./discoveryLadder";
import { getIngredient, INGREDIENTS } from "./ingredients";
import { ingredientAttributeFamily } from "./ingredientTaxonomy";
import { LATE_ENTITLEMENT_FLOORS, LATE_LADDER_STEPS, lateCatalogEnabled } from "./lateCatalog";
import { findOrderForRecipe } from "./orders";
import { RECIPE_HINT_ROLES } from "./recipeHintRoles";
import { getRecipeSauceProfile } from "./recipeSauceProfiles";
import { getRecipe, RECIPES, type RecipeId } from "./recipes";
import { getReferencePizza } from "./referencePizza";
import { toppingSizeClass } from "./toppingSizeClass";
import { COMPOSED } from "../logic/catalog/testSupport/composedForBuild";

/**
 * BBQ Chicken (Issue #611, Owner Final Design Gate 2026-10-27): `bbq-chicken-pizza` + `bbq-sauce` + `cilantro`, a LATE-catalog recipe (the cilantro scattered after the bake in FINISH; mozzarella, onion and chicken placed before it)
 * with two late-only materials. The bbq-sauce PAINT-before-bake, the chicken / onion without pre-cooking, the cilantro AFTER the bake, every count and the colour are GAMEPLAY ASSUMPTIONS / PROVISIONAL (the original page was not
 * confirmed; the cilantro timing rests only on the matrix's `catalog_design_tag`), pinned here only as the shipped data. The late step number is always derived from the ladder; the entitlement floor is a FIXED constant.
 */
const BBQ = "bbq-chicken-pizza" as RecipeId;
const SAUCE = "bbq-sauce";
const CIL = "cilantro";

async function loadOff() {
  vi.resetModules();
  vi.doMock("./lateCatalog", async (importOriginal) => ({
    ...(await importOriginal<typeof import("./lateCatalog")>()),
    LATE_CATALOG_PRODUCTION: false,
    lateCatalogEnabled: () => false,
  }));
  await import("./lateCatalog");
  const recipes = await import("./recipes");
  const ingredients = await import("./ingredients");
  const ladder = await import("./discoveryLadder");
  const catalog = await import("./discoveryCatalog");
  const orders = await import("./orders");
  return { recipes, ingredients, ladder, catalog, orders };
}

afterEach(() => {
  vi.doUnmock("./lateCatalog");
  vi.resetModules();
});

describe("OFF (the rollback state) has no BBQ content", () => {
  it("with the late switch OFF, no recipe, ingredient, ladder step, discovery target or order mentions the BBQ content", async () => {
    const off = await loadOff();
    expect(off.recipes.RECIPES.some((r) => (r.id as string) === BBQ)).toBe(false);
    expect(off.ingredients.INGREDIENTS.some((i) => i.id === SAUCE)).toBe(false);
    expect(off.ladder.DISCOVERY_LADDER.steps.some((s) => s.ingredientIds.includes(SAUCE))).toBe(false);
    // Expansion Batch 18 (#748): `cilantro` is an ORDINARY material now, so it exists in the OFF build too (ordinary step 69), not as BBQ content.
    expect(off.ingredients.INGREDIENTS.some((i) => i.id === CIL)).toBe(true);
    expect(off.ladder.DISCOVERY_LADDER.steps.filter((s) => s.ingredientIds.includes(CIL)).map((s) => s.keyRecipeId)).toEqual(["baingan-bharta-pizza"]);
    expect(off.catalog.RECIPE_DISCOVERY_CATALOG.some((t) => (t.recipeId as string) === BBQ)).toBe(false);
    expect(off.orders.ORDERS.some((o) => (o.recipeId as string) === BBQ)).toBe(false);
  });
});

describe("the shipped data (late catalog ON, as in Production)", () => {
  it("the late catalog is on, so the recipe is part of the catalog", () => {
    expect(lateCatalogEnabled()).toBe(true);
    expect(RECIPES.some((r) => r.id === BBQ)).toBe(true);
  });

  it("recipe: bbq-sauce 1 (PAINT) / mozzarella 2 / onion 1 / chicken 3 / cilantro 2 POST_BAKE = 8 non-sauce pieces, bake 48-88, not in Lunch Rush, ladder-credited (no ladderCredit field)", () => {
    const recipe = getRecipe(BBQ)!;
    expect(recipe.nameJa).toBe("BBQチキンピザ");
    expect(recipe.requiredIngredients).toEqual([
      { ingredientId: SAUCE, minCount: 1 },
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "onion", minCount: 1 },
      { ingredientId: "chicken", minCount: 3 },
      { ingredientId: CIL, minCount: 2, applicationPhase: "POST_BAKE" },
    ]);
    const pieces = recipe.requiredIngredients.filter((r) => r.ingredientId !== SAUCE).reduce((n, r) => n + r.minCount, 0);
    expect(pieces).toBe(8);
    expect(recipe.requiredIngredients.filter((r) => r.applicationPhase === "POST_BAKE").map((r) => r.ingredientId)).toEqual([CIL]);
    expect(recipe.bakeTarget).toEqual({ start: 48, end: 88 });
    expect(recipe.lunchRush).toBe(false);
    expect("ladderCredit" in recipe).toBe(false);
    expect("doughKind" in recipe).toBe(false);
    expect(findOrderForRecipe(BBQ)?.recipeId).toBe(BBQ);
  });

  it("the description is the Owner-fixed sentence and names no moment (Anti-Oracle: it is shown before the recipe is discovered)", () => {
    const description = getRecipe(BBQ)!.description;
    expect(description).toBe("甘辛いソースのチキンに、香菜をそえた一枚。");
    expect(description).not.toMatch(/焼成|焼き上|焼いた|あと|仕上げ|後乗せ|振り/);
  });

  it("bbq-sauce: a late-only finite sauce (spread, ladder-gated, no topping family), provisional colour #5c3018 (was #7a2f1c; changed at the iPhone HV for the doubanjiang contrast)", () => {
    const ingredient = getIngredient(SAUCE)!;
    expect(ingredient).toMatchObject({ category: "sauce", placement: "spread", color: "#5c3018", nameJa: "バーベキューソース" });
    expect(ingredient.unlockCondition).toBeDefined();
    expect(ingredientAttributeFamily(SAUCE)).toBeNull();
  });

  it("cilantro: an ORDINARY finite topping since Expansion Batch 18 (promoted from the late catalog; scatter, ladder-gated), family herb, size class xs, its own sprig art (candidate A), unchanged by the move", () => {
    const ingredient = getIngredient(CIL)!;
    expect(ingredient).toMatchObject({ category: "topping", placement: "scatter", nameJa: "パクチー", pieceVisual: "cilantro-leaf" });
    expect(ingredient.unlockCondition).toBeDefined();
    expect(ingredientAttributeFamily(CIL)).toBe("herb");
    expect(toppingSizeClass(CIL)).toBe("xs");
  });

  it("the text fallbacks are unique: no other ingredient shares the bbq-sauce or cilantro emoji (G18)", () => {
    for (const id of [SAUCE, CIL]) {
      const own = getIngredient(id)!.emoji;
      expect(INGREDIENTS.filter((i) => i.emoji === own).map((i) => i.id)).toEqual([id]);
    }
  });

  it("catalog counts after PR-2 late4 (which follows this recipe): 90 recipes (89 with the Pinsa gate off), 97 ingredients, 76 ladder steps (7 late; Expansion Batch 18 added two recipes and ordinary step 69 with the promoted cilantro, no new ingredient id; B11 S1 added three recipes, two materials and ordinary steps 62-63; B12 added one recipe; Expansion Batch 12 added two recipes, one material and ordinary step 64; Expansion Batch 14 added one recipe, one material and ordinary step 66; Expansion Batch 15 added one recipe, no material and no step; Expansion Batch 16 added one recipe, one material and ordinary step 67; Expansion Batch 17 added one recipe, one material and ordinary step 68)", () => {
    expect(RECIPES.length).toBe(COMPOSED.recipeIds.length); // R-1 (#780): composed from the frozen baseline and the landed specs (composedCatalog.ts); a landing train needs no edit here.
    expect(INGREDIENTS.length).toBe(COMPOSED.ingredients.length);
    expect(DISCOVERY_LADDER.steps.length).toBe(COMPOSED.steps.length);
    expect(LATE_LADDER_STEPS.length).toBe(COMPOSED.lateSteps.length);
  });

  it("tables: PAINT bbq-sauce, key-free hint, a Reference of 8 pieces on the RT-01 layout, interleaved per ingredient (groups in requiredIngredients order, Scoring 3.0 finding 1 (a)), the dough centre used last, no shared slot, no piece-count limit asserted", () => {
    expect(getRecipeSauceProfile(BBQ)).toEqual({ recipeId: BBQ, ingredientId: SAUCE, interaction: "PAINT" });
    expect(RECIPE_HINT_ROLES[BBQ]).toEqual({ keyFree: true });
    const reference = getReferencePizza(BBQ)!;
    expect(reference.sauce).not.toBeNull();
    expect(reference.pieceGroups.map((g) => [g.ingredientId, g.positions.length])).toEqual([["mozzarella", 2], ["onion", 1], ["chicken", 3], [CIL, 2]]);
    expect(reference.pieceGroups.find((g) => g.ingredientId === CIL)!.interaction.landingStyle).toBe("LIGHT_LEAF");
    const placed = reference.pieceGroups.flatMap((g) => g.positions);
    expect(sortedSlots(placed)).toEqual(sortedSlots(getReferenceSlots(8))); // the 8 ring slots
    expect(reference.pieceGroups.map((g) => g.positions)).toEqual(interleavedReferenceOf(reference.pieceGroups)); // Scoring 3.0 finding 1 (a)
    expect(placed).toContainEqual({ x: 50, y: 52 }); // the dough centre is one of them
    const slots = placed.map((p) => `${p.x},${p.y}`);
    expect(new Set(slots).size).toBe(slots.length);
  });

  it("discovery identity: the ingredient set + sauce + dimensions are unique among the catalog, and the cilantro is on the late axis (chicken / onion / mozzarella are not)", () => {
    const key = (t: (typeof RECIPE_DISCOVERY_CATALOG)[number]) => JSON.stringify([t.items, t.sauceBase, t.identityDimensions]);
    const mine = RECIPE_DISCOVERY_CATALOG.find((t) => (t.recipeId as string) === BBQ)!;
    expect([...mine.items].sort()).toEqual([SAUCE, CIL, "chicken", "mozzarella", "onion"].sort());
    expect(mine.sauceBase).toEqual([SAUCE]);
    expect(mine.capabilities).toEqual(["LATE_ADDITION"]);
    expect(mine.identityDimensions.late).toEqual([["POST_BAKE", [CIL]]]);
    expect(RECIPE_DISCOVERY_CATALOG.filter((t) => key(t) === key(mine)).map((t) => t.recipeId)).toEqual([BBQ]);
    expect(discoveryIdentityOf(getRecipe(BBQ)!).capabilities).toEqual(["LATE_ADDITION"]);
  });
});

describe("ladder, Shop, Research and the entitlement floor", () => {
  const stepOf = (ingredientId: string) => DISCOVERY_LADDER.steps.find((s) => s.ingredientIds.includes(ingredientId))!;

  it("one late step carries the sauce alone (Expansion Batch 18: the cilantro moved to ordinary step 69; the sauce = the Research cohort key), keyed to the recipe, after the tahini step, with no star gate, a derived number, as the tail", () => {
    const steps = DISCOVERY_LADDER.steps;
    const mine = stepOf(SAUCE);
    expect(mine).toMatchObject({ ingredientIds: [SAUCE], keyRecipeId: BBQ });
    expect(stepOf(CIL)).not.toBe(mine); // the promoted cilantro is an ORDINARY step now (keyed to baingan-bharta-pizza)
    expect(stepOf(CIL)).toMatchObject({ ingredientIds: [CIL], keyRecipeId: "baingan-bharta-pizza" });
    expect(stepOf(CIL).step).toBeLessThan(mine.step);
    expect(mine.starGates).toBeUndefined();
    expect(mine.step).toBe(stepOf("tahini").step + 1);
    expect(steps.indexOf(mine)).toBe(COMPOSED.stepOfKey("bbq-chicken-pizza")! - 1); // R-1 (#780): the composed position (the PR-2 late4 and later late steps follow it)
    expect(mine.step).toBe(ordinaryLadderSteps(steps).length + 5); // the derived rule: ordinary length + the 5th late step (ikura, yuzu, dengaku, tahini, then this one)
    expect(LATE_LADDER_STEPS.map((s) => s.keyRecipeId)).toEqual(["ikura-salmon-pizza", "yuzu-shrimp-pizza", "eggplant-dengaku-pizza", "eggplant-tahini-pizza", BBQ, "wasabi-beef-pizza", "tarako-cream-pizza", "taco-pizza", "okonomiyaki-style-pizza", "pizza-finocchi-salad", "pizza-cavolo-carote", "pizza-radicchio-noci", "black-truffle-pizza", "nutella-dessert-pizza", "smore-dessert-pizza", "swedish-kebab-pizza", "banh-mi-pizza", "mexican-elote-pizza", "pizza-asparagi-limone", "pizza-salad"]);
  });

  it("Shop: both materials are T4 (the sauce pack 120 / refill 60); the sauce from the BBQ late step, the cilantro from its ordinary step 69", () => {
    expect(materialOffer(getIngredient(SAUCE)!)!).toMatchObject({ tier: "T4", packPrice: 120, refillPrice: 60, step: stepOf(SAUCE).step });
    expect(materialOffer(getIngredient(CIL)!)!).toMatchObject({ tier: "T4", step: stepOf(CIL).step });
  });

  it("Research: the recipe's cohort is itself alone (no letter), and no other recipe's letter moves", () => {
    const owned = INGREDIENTS.map((i) => i.id);
    const withIt = researchCohortLetters(owned, RECIPES);
    const without = researchCohortLetters(owned, RECIPES.filter((r) => r.id !== BBQ));
    expect(withIt.has(BBQ)).toBe(false);
    expect([...withIt.entries()]).toEqual([...without.entries()]);
  });

  it("the batch manifest validates on the full catalog: the new recipe is the tail (before Pinsa), one credited late step, key ingredient cilantro, no Research letter or chapter shift", () => {
    expect(validateBatchManifest(BBQ_CHICKEN_BATCH, productionCatalogView())).toEqual([]);
  });

  it("the compatibility floors are FIXED at 66 for both materials (never later than the step the ladder derives; the cilantro keeps its floor on purpose after its Batch 18 promotion); the earlier floors are unchanged", () => {
    expect(LATE_ENTITLEMENT_FLOORS).toEqual(COMPOSED.floors); // R-1 (#780): composed from the frozen baseline and the landed specs (composedCatalog.ts); a landing train needs no edit here.
    for (const id of [SAUCE, CIL]) expect(LATE_ENTITLEMENT_FLOORS[id]).toBeLessThanOrEqual(stepOf(id).step);
  });
});

// ---- the real Production reducer (nothing mocked): the late catalog and FINISH are ON ----
const pre = (state: GameState, ingredientId: string, n: number, k: number): GameState => {
  let next = state;
  for (let i = 0; i < n; i += 1) {
    next = gameReducer(next, { type: "PLACE_TOPPING", ingredientId, x: DOUGH_CENTER - 28 + (((k + i) * 17) % 56), y: DOUGH_CENTER - 24 + (((k + i) * 11) % 48) });
  }
  return next;
};
const painted = (state: GameState): GameState => gameReducer(state, commit(SAUCE, ringBatch(DOUGH_CENTER, DOUGH_CENTER, 22, 40, 0.03)));

/** A Free Cooking round under the shop model (every stage open, every finite material owned and stocked): bbq-sauce painted (optional), mozzarella (CHEESE) and the toppings placed, baked, `post` placed in FINISH, 完成, registered. */
function freeRound(opts: { sauce: boolean; preBake: Record<string, number>; post: Record<string, number> }): GameState {
  let s = shopEverythingOwnedState();
  s = [{ type: "START_FREE_COOK", now: 0 }, { type: "BEGIN_PREPARE", now: 0 }].reduce((a, x) => gameReducer(a, x as never), s);
  s = { ...s, makingStep: "SAUCE" };
  if (opts.sauce) s = painted(s);
  let k = 0;
  for (const [id, n] of Object.entries(opts.preBake)) {
    s = { ...s, makingStep: getIngredient(id)?.category === "cheese" ? "CHEESE" : "TOPPING" };
    s = pre(s, id, n, k);
    k += n;
  }
  s = { ...s, makingStep: "TOPPING" };
  s = gameReducer(s, { type: "START_BAKE", now: 20_000 });
  s = gameReducer(s, { type: "CONFIRM_BAKE", value: 68, now: 25_000 });
  expect([s.phase, s.makingStep]).toEqual(["POST_BAKE", "FINISH"]);
  for (const [id, n] of Object.entries(opts.post)) {
    for (let i = 0; i < n; i += 1) s = gameReducer(s, { type: "PLACE_TOPPING", ingredientId: id, x: DOUGH_CENTER - 20 + i * 14, y: DOUGH_CENTER + 6 });
  }
  s = gameReducer(s, { type: "CONFIRM_MAKING_STEP", now: 40_000 });
  return gameReducer(s, { type: "REGISTER_TO_DEX" });
}
const PRE = { mozzarella: 2, onion: 1, chicken: 3 };

describe("Free Cooking through the real reducer (K14=(a): unadopted under the shop model)", () => {
  it("bbq-sauce painted, mozzarella 2 + onion 1 + chicken 3 before the bake, cilantro 2 in FINISH: K14 (a) keeps it ORIGINAL under shop (never in Dex), while catalog identity stays UNIQUE_MATCH and 後乗せ records", () => {
    expect(isAdoptedRecipe(BBQ)).toBe(false);
    const r = freeRound({ sauce: true, preBake: PRE, post: { [CIL]: 2 } });
    expect(r.phase).toBe("DISCOVERED");
    expect(r.completion?.status).toBe("PASS");
    expect(r.score).toBeNull();
    expect(r.lastDiscovery).toEqual({ kind: "ORIGINAL", blockedTargetIds: [] });
    expect(discoveredRecipeIds(r.dex)).not.toContain(BBQ);
    expect(r.discoveredTechniqueIds).toContain("late-addition");
    expect(matchDiscovery(signatureOfPizza(r.pizza), RECIPE_DISCOVERY_CATALOG)).toMatchObject({ kind: "UNIQUE_MATCH", target: { recipeId: BBQ } });
  });

  it("the cilantro placed BEFORE the bake, no bbq-sauce, or nothing placed in FINISH is a different pizza (ORIGINAL): the moment is part of the pizza and is never announced", () => {
    for (const round of [
      freeRound({ sauce: true, preBake: { ...PRE, [CIL]: 2 }, post: {} }),
      freeRound({ sauce: false, preBake: PRE, post: { [CIL]: 2 } }),
      freeRound({ sauce: true, preBake: PRE, post: {} }),
    ]) {
      expect(matchDiscovery(signatureOfPizza(round.pizza), RECIPE_DISCOVERY_CATALOG).kind).toBe("NO_MATCH");
      expect(round.lastDiscovery?.kind).toBe("ORIGINAL");
      expect(discoveredRecipeIds(round.dex)).not.toContain(BBQ);
    }
  });

  it("a chicken placed AFTER the bake (or a missing onion / chicken) is a different pizza (ORIGINAL), not the recipe: the chicken is a pre-bake piece", () => {
    for (const round of [
      freeRound({ sauce: true, preBake: { mozzarella: 2, onion: 1 }, post: { [CIL]: 2, chicken: 3 } }),
      freeRound({ sauce: true, preBake: { mozzarella: 2, chicken: 3 }, post: { [CIL]: 2 } }),
      freeRound({ sauce: true, preBake: { mozzarella: 2, onion: 1 }, post: { [CIL]: 2 } }),
    ]) {
      expect(matchDiscovery(signatureOfPizza(round.pizza), RECIPE_DISCOVERY_CATALOG).kind).toBe("NO_MATCH");
      expect(round.lastDiscovery?.kind).toBe("ORIGINAL");
    }
  });
});

describe("Guided replay under the shop model (K14=(a): unadopted recipe stays off the menu)", () => {
  it("keeps its FINISH cooking profile data, while the shop model refuses Guided start even when present in an old Dex", () => {
    expect(getCookingProfile(BBQ).steps).toEqual(["DOUGH", "SAUCE", "CHEESE", "TOPPING", "FINISH"]); // the cheese step is there (mozzarella), no CUT
    const initial: GameState = { ...createGuidedInitialState(BBQ, {}), shop: shopEverythingOwnedState().shop };
    expect(activeProgressionModel().isOnMenu(BBQ, initial)).toBe(false);
    expect(canStartGuidedRound(BBQ, initial)).toBe(false);
    expect(gameReducer(initial, { type: "BEGIN_PREPARE", now: 0 })).toBe(initial);
    expect(gameReducer(initial, { type: "SELECT_RECIPE", recipeId: BBQ, now: 0 })).toBe(initial);
  });
});
