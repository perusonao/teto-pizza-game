import { FREE_COOK_BAKE_TARGET } from "../data/freeCook";
import { describe, expect, it, vi } from "vitest";
import { createInitialGameState, gameReducer, type GameState } from "./gameReducer";
import { EMPTY_DEX, getDexEntry, registerScoreToDex, registerUnratedToDex, type DexState } from "./dex";
import { getRecipe, RECIPES, type RecipeId } from "../data/recipes";
import { findOrderForRecipe } from "../data/orders";
import { STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { getReferencePizza } from "../data/referencePizza";
import { idealSauceDepositsFor, panFieldsFor, requiredSauceIds } from "../logic/testSupport/requiredSauces";
import { createEmptyPizza, type PizzaState, type PlacedTopping } from "./pizzaState";
import { getCookingProfile } from "../data/cookingProfiles";
import { createCutState } from "../logic/cut/state";
import { totalStars } from "../logic/mastery";
import { loadSave, persistProgress, SAVE_STORAGE_KEY, type StorageLike } from "./persistence";
import { walkPostBakeToResult } from "./testSupport/postBakeFlow";
import { discoveredDex } from "./testSupport/guidedRound";
import { isAdoptedRecipe } from "./testSupport/shopResearch";
import { registerDiscoveryToDex } from "./discoveryRegistration";
import { evaluatePizzaCompletion } from "../logic/completionGate";
import { evaluateDiscovery } from "../logic/discovery/matcher";
import { signatureOfPizza } from "../logic/discovery/signature";
import { RECIPE_DISCOVERY_CATALOG } from "../data/discoveryCatalog";
import { ordinaryRecipes } from "../logic/catalog/testSupport/lateIds";
import { defaultSearLookForRecipe } from "../logic/sear/searWindow";



// 2026-12-13: 常連／店の規模は本番 ON。このテストは旧（OFF）経路の回帰として、両フラグを OFF に固定する。
vi.mock("./shopScaleFlag", () => import("../test/legacyShopScaleOff"));
vi.mock("./regularsFlag", () => import("../test/legacyRegularsOff"));

/**
 * Progression 2.0 Phase 3-1 (Issue #192): discovery at the REGISTER_TO_DEX integration layer --
 * idempotency, duplicate RESULT events, legacy BEST/★ compatibility, the cross-recipe write, and
 * old-save compatibility. Pure matcher coverage lives in ../logic/discovery/matcher.test.ts.
 */

const OWNED = [...STARTER_INGREDIENT_IDS, "egg", "bacon", "mushroom", "onion"];
const BAKE = 65; // inside every bake window used below

function referencePieces(recipeId: RecipeId): PlacedTopping[] {
  const reference = getReferencePizza(recipeId)!;
  return reference.pieceGroups.flatMap((group, gi) =>
    group.positions.map((p, i) => ({ id: `${recipeId}-${gi}-${i}`, ingredientId: group.ingredientId, ...p })),
  );
}

function idealPizzaFor(recipeId: RecipeId, bakeResult = BAKE): PizzaState {
  const recipe = getRecipe(recipeId);
  const searedLook = recipe ? defaultSearLookForRecipe(recipe) : undefined;
  return {
    ...createEmptyPizza(),
    sauceIds: requiredSauceIds(recipeId),
    ...panFieldsFor(recipeId), // Square Dough E-2: grandma-pizza is only itself cooked on the tray
    ...(searedLook ? { searedLook } : {}),
    sauceDeposits: idealSauceDepositsFor(recipeId),
    toppings: referencePieces(recipeId),
    bakeResult,
  };
}

/** Drives a guided FREE round for `recipeId` to RESULT with exactly `pizza` (same
 *  direct-injection pattern as gameReducer.completionGate.test.ts). Discovery 2.0: a guided
 *  round is only ever for an already-discovered recipe, so callers pass a Dex that has it. */
function playToResult(
  recipeId: RecipeId,
  pizza: PizzaState,
  dex: DexState = EMPTY_DEX,
  isMissionRound = false,
): GameState {
  const recipe = getRecipe(recipeId)!;
  const cookingProfile = getCookingProfile(recipeId);
  let state = createInitialGameState(dex, OWNED, 0, {}, []);
  state = {
    ...state,
    recipe,
    order: findOrderForRecipe(recipeId)!,
    pizza,
    searedLook: pizza.searedLook ?? {},
    cookingProfile,
    cutState: createCutState(cookingProfile.cutConfig),
    isMissionRound,
    freeCook: false,
  };
  state = gameReducer(state, { type: "START_BAKE" });
  state = gameReducer(state, { type: "CONFIRM_BAKE", value: pizza.bakeResult ?? BAKE });
  return walkPostBakeToResult(state);
}

/** Discovery 2.0: the discovery path -- a Free Cooking round (START_FREE_COOK) baked with exactly
 *  `pizza`; the matcher (CONFIRM_BAKE) decides which recipe it is. */
function freeCookToResult(pizza: PizzaState, dex: DexState = EMPTY_DEX): GameState {
  let state = gameReducer(createInitialGameState(dex, OWNED, 0, {}, []), { type: "START_FREE_COOK" });
  state = { ...state, pizza, searedLook: pizza.searedLook ?? {} };
  state = gameReducer(state, { type: "START_BAKE" });
  state = gameReducer(state, { type: "CONFIRM_BAKE", value: pizza.bakeResult ?? BAKE });
  return walkPostBakeToResult(state);
}

/** Bismarck already discovered (never made): the guided round the cross-recipe tests start from. */
const BISMARCK_DEX = discoveredDex(["bismarck"]);

function register(state: GameState): GameState {
  return gameReducer(state, { type: "REGISTER_TO_DEX" });
}

function withExtraPieces(pizza: PizzaState, ingredientId: string, count: number): PizzaState {
  const extra = Array.from({ length: count }, (_, i) => ({
    id: `extra-${ingredientId}-${i}`,
    ingredientId,
    x: 40 + i * 5,
    y: 62,
  }));
  return { ...pizza, toppings: [...pizza.toppings, ...extra] };
}

describe("REGISTER_TO_DEX discovery integration (P3-1)", () => {
  it("first Margherita: NEW_DISCOVERY, written unrated (Scoring 3.0 O-12: ★ / BEST come only from an order)", () => {
    const result = freeCookToResult(idealPizzaFor("margherita", 70));
    expect(result.completion?.status).toBe("PASS");
    const after = register(result);
    expect(after.lastDiscovery).toEqual({
      kind: "NEW_DISCOVERY",
      recipeId: "margherita",
      targetId: "shipped:margherita",
    });
    expect(after.dex).toEqual(registerUnratedToDex(EMPTY_DEX, "margherita").dex);
    expect(after.justDiscovered).toBe(true);
    expect(after.justGotNewBest).toBe(false);
  });

  it("9. already discovered: ALREADY_DISCOVERED, legacy BEST/timesMade rules unchanged", () => {
    const first = register(freeCookToResult(idealPizzaFor("margherita", 70)));
    const secondResult = playToResult("margherita", idealPizzaFor("margherita", 79), first.dex);
    const second = register(secondResult);
    expect(second.lastDiscovery).toEqual({
      kind: "ALREADY_DISCOVERED",
      recipeId: "margherita",
      targetId: "shipped:margherita",
    });
    expect(second.dex).toEqual(registerScoreToDex(first.dex, "margherita", secondResult.score!).dex);
    expect(getDexEntry(second.dex, "margherita")?.timesMade).toBe(2);
    expect(second.justDiscovered).toBe(false);
  });

  it("10. a duplicate REGISTER_TO_DEX (repeated RESULT event / re-render) never discovers twice", () => {
    const once = register(freeCookToResult(idealPizzaFor("margherita", 70)));
    const twice = register(once);
    expect(twice).toBe(once);
    expect(getDexEntry(twice.dex, "margherita")?.timesMade).toBe(1);
    expect(twice.pitzBalance).toBe(once.pitzBalance);
  });

  it("a FAILED pizza is never evaluated or registered", () => {
    const failed = playToResult("margherita", idealPizzaFor("margherita", 5));
    expect(failed.completion?.status).toBe("FAILED");
    const after = register(failed);
    expect(after.lastDiscovery).toBeNull();
    expect(after.dex).toEqual([]);
  });

  it("a Mission round never runs discovery (Lunch Rush unchanged)", () => {
    const after = register(playToResult("margherita", idealPizzaFor("margherita", 70), EMPTY_DEX, true));
    expect(after.lastDiscovery).toBeNull();
    const served = gameReducer(playToResult("margherita", idealPizzaFor("margherita", 70), EMPTY_DEX, true), {
      type: "MISSION_NEXT_ORDER",
    });
    expect(served.lastDiscovery).toBeNull();
  });

  it("every fresh round starts with lastDiscovery reset", () => {
    const after = register(freeCookToResult(idealPizzaFor("margherita", 70)));
    expect(after.lastDiscovery).not.toBeNull();
    expect(gameReducer(after, { type: "PLAY_AGAIN" }).lastDiscovery).toBeNull();
    expect(gameReducer(after, { type: "RETRY_SAME_RECIPE" }).lastDiscovery).toBeNull();
  });

  it("7. an order with an ingredient the recipe does not use FAILS at the Completion Gate (Scoring 3.0 O-13); nothing registers", () => {
    const result = playToResult("bismarck", withExtraPieces(idealPizzaFor("bismarck"), "mushroom", 3), BISMARCK_DEX);
    expect(result.completion).toMatchObject({ status: "FAILED", reason: "UNEXPECTED_INGREDIENT", ingredientId: "mushroom" });
    const after = register(result);
    expect(after.lastDiscovery).toBeNull();
    expect(after.dex).toEqual(BISMARCK_DEX);
  });

  describe("an exact match to a different recipe", () => {
    // Bismarck {tomato-sauce, mozzarella, egg} + 3 bacon = exactly Breakfast Pizza's signature. Scoring 3.0 O-13: bacon is not
    // Bismarck's, so the order FAILS at the Completion Gate -- the cross-recipe discovery can no longer happen inside an order.
    // The same composition is discovered in menu development (Free Cooking) instead, unrated (O-12).
    const breakfastOnBismarck = () => withExtraPieces(idealPizzaFor("bismarck"), "bacon", 3);
    const breakfastBake = Math.round((Math.max(46, FREE_COOK_BAKE_TARGET.start) + Math.min(86, FREE_COOK_BAKE_TARGET.end)) / 2);

    it("inside an order: FAILED UNEXPECTED_INGREDIENT, nothing discovered, nothing registered, no Pitz", () => {
      const result = playToResult("bismarck", breakfastOnBismarck(), BISMARCK_DEX);
      expect(result.completion).toMatchObject({ status: "FAILED", reason: "UNEXPECTED_INGREDIENT", ingredientId: "bacon" });
      const after = register(result);
      expect(after.lastDiscovery).toBeNull();
      expect(getDexEntry(after.dex, "breakfast-pizza")).toBeUndefined();
      expect(after.pitzBalance).toBe(result.pitzBalance);
    });

    it("Issue #215 OD-5's under-ideal case fails the order the same way (1 bacon)", () => {
      const result = playToResult("bismarck", withExtraPieces(idealPizzaFor("bismarck"), "bacon", 1), BISMARCK_DEX);
      expect(result.completion).toMatchObject({ status: "FAILED", reason: "UNEXPECTED_INGREDIENT", ingredientId: "bacon" });
    });

    it("in menu development the same composition discovers breakfast-pizza, unrated, and again only counts the make", () => {
      const pizza = { ...breakfastOnBismarck(), bakeResult: breakfastBake };
      const first = register(freeCookToResult(pizza, BISMARCK_DEX));
      expect(first.lastDiscovery).toMatchObject({ kind: "NEW_DISCOVERY", recipeId: "breakfast-pizza" });
      expect(getDexEntry(first.dex, "breakfast-pizza")).toMatchObject({ discovered: true, unrated: true, timesMade: 1 });
      const second = register(freeCookToResult(pizza, first.dex));
      expect(second.lastDiscovery).toMatchObject({ kind: "ALREADY_DISCOVERED", recipeId: "breakfast-pizza" });
      expect(getDexEntry(second.dex, "breakfast-pizza")).toEqual({ ...getDexEntry(first.dex, "breakfast-pizza")!, timesMade: 2 });
    });
  });

  it("12. every shipped recipe's reference pizza: Free Cooking discovers adopted recipes (unrated, O-12) and leaves K14=(a) unadopted recipes ORIGINAL", () => {
    // E5: the late recipe's pizza is finished in FINISH (post-bake pieces), covered end to end in lateCatalog.ikura.test.ts.
    let adoptedCount = 0;
    let unadoptedCount = 0;
    for (const recipe of ordinaryRecipes(RECIPES)) {
      // Issue #482 (OD-B6 F1): Free Cooking judges by the generic window its gauge shows, so the bake is the middle
      // of the part of the recipe's own window that the generic window covers (every recipe overlaps it).
      const bake = Math.round(
        (Math.max(recipe.bakeTarget.start, FREE_COOK_BAKE_TARGET.start) + Math.min(recipe.bakeTarget.end, FREE_COOK_BAKE_TARGET.end)) / 2,
      );
      const result = freeCookToResult(idealPizzaFor(recipe.id, bake));
      expect(result.completion?.status, recipe.id).toBe("PASS");
      const after = register(result);
      if (isAdoptedRecipe(recipe.id)) {
        adoptedCount += 1;
        expect(after.lastDiscovery, recipe.id).toMatchObject({ kind: "NEW_DISCOVERY", recipeId: recipe.id });
        expect(after.dex, recipe.id).toEqual(registerUnratedToDex(EMPTY_DEX, recipe.id).dex);
        expect(totalStars(after.dex)).toBe(0);
      } else {
        unadoptedCount += 1;
        expect(result.score, recipe.id).toBeNull();
        expect(after.lastDiscovery, recipe.id).toEqual({ kind: "ORIGINAL", blockedTargetIds: [] });
        expect(after.dex, recipe.id).toEqual(EMPTY_DEX);
      }
    }
    expect(adoptedCount).toBeGreaterThan(0);
    expect(unadoptedCount).toBeGreaterThan(0);
  });
});

function fakeStorage(initial: Record<string, string> = {}): StorageLike & { dump(): Record<string, string> } {
  const store = new Map(Object.entries(initial));
  return {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => void store.set(k, v),
    removeItem: (k) => void store.delete(k),
    dump: () => Object.fromEntries(store),
  };
}

describe("11. existing save compatibility (no schema change)", () => {
  const V2_SAVE = {
    schemaVersion: 2,
    dex: [{ recipeId: "margherita", discovered: true, bestScore: 88, bestStars: 4, timesMade: 7 }],
    pitzBalance: 120,
    ownedIngredientIds: [...STARTER_INGREDIENT_IDS],
    missionBest: { "lunch-rush": 300 },
    inventory: {},
    starterGrantClaimedRecipeIds: [],
  };

  it("an existing v2 save loads unchanged and an already-discovered recipe stays idempotent", () => {
    const storage = fakeStorage({ [SAVE_STORAGE_KEY]: JSON.stringify(V2_SAVE) });
    const save = loadSave(storage);
    expect(save.dex).toEqual(V2_SAVE.dex);

    const result = playToResult("margherita", idealPizzaFor("margherita", 65), save.dex);
    const after = register(result);
    expect(after.lastDiscovery?.kind).toBe("ALREADY_DISCOVERED");
    const entry = getDexEntry(after.dex, "margherita")!;
    expect(entry.timesMade).toBe(8);
    expect(entry.bestStars).toBeGreaterThanOrEqual(4);
    expect(after.dex).toEqual(registerScoreToDex(save.dex, "margherita", result.score!).dex);
  });

  it("a save written after a discovery keeps the v2 shape and reloads identically", () => {
    const storage = fakeStorage({ [SAVE_STORAGE_KEY]: JSON.stringify(V2_SAVE) });
    // Scoring 3.0 O-13: the cross-recipe discovery happens in menu development (Free Cooking) now; it is written unrated (O-12).
    const breakfast = { ...withExtraPieces(idealPizzaFor("bismarck"), "bacon", 3), bakeResult: 66 };
    const first = register(freeCookToResult(breakfast, discoveredDex(["bismarck"], loadSave(storage).dex)));
    persistProgress(
      {
        dex: first.dex,
        pitzBalance: first.pitzBalance,
        ownedIngredientIds: first.ownedIngredientIds,
        inventory: first.inventory,
        starterGrantClaimedRecipeIds: first.starterGrantClaimedRecipeIds,
      },
      storage,
    );
    const raw = JSON.parse(storage.dump()[SAVE_STORAGE_KEY]);
    // Still v2; the only keys a write adds are I4b-2's Shop entitlement ledger (read back as []),
    // Discovery Hint Economy 1.0's hint purchase ledger and Hint 3.0 H3-2's fact ledger (both {}),
    // and Cooking Techniques TQ-1A's technique ledger ([]; nothing writes it before TQ-1C).
    expect(Object.keys(raw).sort()).toEqual(
      [
        ...Object.keys(V2_SAVE),
        "unlockedForShopIngredientIds",
        "discoveryHintPurchases",
        "discoveryHintFacts",
        "discoveredTechniqueIds",
      ].sort(),
    );
    expect(raw.discoveryHintPurchases).toEqual({});
    expect(raw.discoveryHintFacts).toEqual({});
    expect(raw.discoveredTechniqueIds).toEqual([]);
    expect(raw.schemaVersion).toBe(2);
    expect(raw.missionBest).toEqual(V2_SAVE.missionBest);
    expect(loadSave(storage).dex).toEqual(first.dex);
    expect(first.dex.map((e) => e.recipeId)).toEqual(["margherita", "bismarck", "breakfast-pizza"]);
    // the unrated marker survives the save round trip
    expect(getDexEntry(loadSave(storage).dex, "breakfast-pizza")?.unrated).toBe(true);
  });
});

/**
 * Issue #482 (OD-B6 F1 extended to Guided): a Guided pizza is judged by the window the player actually saw -- the selected
 * recipe A's. When its composition is exactly another undiscovered recipe R, the discovery is decided by A's window too; R's
 * own window is Scoring 2.0's Bake component only.
 *
 * The end-to-end reachable (A, R) pairs are the ones where R's composition also satisfies A's own Gate (12 today, e.g. funghi
 * -> veggie-supreme-pizza); the unit tests below also pin the pair Margherita (50-90) -> marinara (35-75) at the registration layer.
 */
describe("Guided cross-recipe discovery is judged by the selected recipe's window (#482)", () => {
  const MARGHERITA_WINDOW = getRecipe("margherita")!.bakeTarget;
  const MARINARA = getRecipe("marinara")!;
  const dexOfMargherita = discoveredDex(["margherita"]);
  const marinaraPizza = (bake: number) => idealPizzaFor("marinara", bake);

  it("A = Margherita (50-90), R = marinara (35-75), bake 80: discovered although 80 is outside marinara's own window", () => {
    const pizza = marinaraPizza(80);
    expect(MARINARA.bakeTarget.end).toBeLessThan(80);
    const outcome = { kind: "NEW_DISCOVERY" as const, recipeId: "marinara" as RecipeId, targetId: "shipped:marinara" };
    const registered = registerDiscoveryToDex(dexOfMargherita, outcome, "margherita", pizza, MARGHERITA_WINDOW);
    expect(registered.outcome.kind).toBe("NEW_DISCOVERY");
    expect(getDexEntry(registered.dex, "marinara")?.discovered).toBe(true);
  });

  it("outside the selected recipe's window it is not discovered (bake 44 is inside marinara's window but outside Margherita's)", () => {
    const pizza = marinaraPizza(44);
    expect(44).toBeGreaterThanOrEqual(MARINARA.bakeTarget.start);
    expect(44).toBeLessThanOrEqual(MARINARA.bakeTarget.end);
    const outcome = { kind: "NEW_DISCOVERY" as const, recipeId: "marinara" as RecipeId, targetId: "shipped:marinara" };
    const registered = registerDiscoveryToDex(dexOfMargherita, outcome, "margherita", pizza, MARGHERITA_WINDOW);
    expect(registered.outcome.kind).toBe("INCOMPLETE_MATCH");
    expect(registered.dex).toBe(dexOfMargherita);
  });

  it("the discovered recipe is recorded unrated (Scoring 3.0 O-12): no score is read from the window at all", () => {
    const pizza = marinaraPizza(80);
    const outcome = { kind: "NEW_DISCOVERY" as const, recipeId: "marinara" as RecipeId, targetId: "shipped:marinara" };
    const registered = registerDiscoveryToDex(dexOfMargherita, outcome, "margherita", pizza, MARGHERITA_WINDOW);
    expect(registered.dex).toEqual(registerUnratedToDex(dexOfMargherita, "marinara").dex);
  });

  it("without a judged window the registration still gates by the discovered recipe's own window (pre-#482 default)", () => {
    const outcome = { kind: "NEW_DISCOVERY" as const, recipeId: "marinara" as RecipeId, targetId: "shipped:marinara" };
    expect(registerDiscoveryToDex(dexOfMargherita, outcome, "margherita", marinaraPizza(80)).outcome.kind).toBe("INCOMPLETE_MATCH");
  });

  describe("end to end through the reducer: funghi (48-88) round with the veggie-supreme-pizza (40-80) composition", () => {
    const dex = discoveredDex(["funghi"]);
    const veggie = getRecipe("veggie-supreme-pizza")!;

    it("bake 84 (inside funghi's window): Scoring 3.0 O-13 -- veggie's extra ingredients fail the funghi order, nothing discovered", () => {
      expect(84).toBeGreaterThan(veggie.bakeTarget.end);
      const result = playToResult("funghi", idealPizzaFor("veggie-supreme-pizza", 84), dex);
      expect(result.completion).toMatchObject({ status: "FAILED", reason: "UNEXPECTED_INGREDIENT" });
      const after = register(result);
      expect(getDexEntry(after.dex, "veggie-supreme-pizza")?.discovered ?? false).toBe(false);
    });

    it("bake 89 (outside funghi's window): the round itself FAILS, so nothing is discovered", () => {
      const result = playToResult("funghi", idealPizzaFor("veggie-supreme-pizza", 89), dex);
      expect(result.completion?.status).toBe("FAILED");
      const after = register(result);
      expect(getDexEntry(after.dex, "veggie-supreme-pizza")?.discovered ?? false).toBe(false);
    });

    it("bake 44 (inside veggie's window, outside funghi's): FAILED, nothing discovered", () => {
      const result = playToResult("funghi", idealPizzaFor("veggie-supreme-pizza", 44), dex);
      expect(result.completion?.status).toBe("FAILED");
      expect(getDexEntry(register(result).dex, "veggie-supreme-pizza")?.discovered ?? false).toBe(false);
    });
  });

  it("every reachable (A, R) pair discovers R when A's window centre is aimed at (the pre-#482 behaviour), across the whole shipped catalog", () => {
    let reachable = 0;
    for (const a of RECIPES) {
      for (const r of RECIPES) {
        if (a.id === r.id) continue;
        const bake = (a.bakeTarget.start + a.bakeTarget.end) / 2;
        const pizza = idealPizzaFor(r.id, bake);
        if (evaluatePizzaCompletion(a, pizza, "recipe").status !== "PASS") continue; // A's own Gate fails first: never reaches registration
        const outcome = evaluateDiscovery(signatureOfPizza(pizza), RECIPE_DISCOVERY_CATALOG, [a.id]);
        if (outcome.kind !== "NEW_DISCOVERY" || outcome.recipeId !== r.id) continue;
        reachable += 1;
        const registered = registerDiscoveryToDex(discoveredDex([a.id]), outcome, a.id, pizza, a.bakeTarget);
        expect(registered.outcome.kind, `${a.id} -> ${r.id}`).toBe("NEW_DISCOVERY");
      }
    }
    expect(reachable).toBeGreaterThan(0);
  });
});
