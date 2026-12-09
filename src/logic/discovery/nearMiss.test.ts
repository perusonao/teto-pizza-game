import { describe, expect, it } from "vitest";
import { RECIPE_DISCOVERY_CATALOG } from "../../data/discoveryCatalog";
import { W1_25_DISCOVERY_LADDER } from "../../data/discoveryLadder";
import { getIngredient, INGREDIENTS, STARTER_INGREDIENT_IDS } from "../../data/ingredients";
import { RECIPES, type Recipe, type RecipeId } from "../../data/recipes";
import { discoveredRecipeIds, EMPTY_DEX, registerScoreToDex, type DexState } from "../../state/dex";
import { resolveShopEntitlement } from "../testSupport/legacyLadderEntitlement";
import { createEmptyPizza, type PizzaState } from "../../state/pizzaState";
import type { RecipeDiscoveryInputs } from "../../state/recipeDiscoveryState";
import { shopResearchState } from "../../state/testSupport/shopResearch";
import { activeShopCatalog, catalogRecipes } from "../progression/shopProgression";
import { buildHintSteps } from "./hintSteps";
import { discoverableHintCandidates, selectHintTarget } from "./hintTarget";
import { evaluateDiscovery, matchDiscovery } from "./matcher";
import { classifyNearMiss, type NearMiss } from "./nearMiss";
import { signatureOfPizza } from "./signature";
import { defaultSearLookForRecipe } from "../sear/searWindow";

const recipe = (id: string): Recipe => RECIPES.find((r) => r.id === id)!;
const LADDER_ORDER = ["margherita", ...W1_25_DISCOVERY_LADDER.steps.map((s) => s.keyRecipeId)];
const isSauce = (id: string) => getIngredient(id)?.category === "sauce";

/** A pizza holding exactly `ids` (sauces spread, everything else placed once). */
function pizzaOf(ids: readonly string[]): PizzaState {
  return {
    ...createEmptyPizza(),
    sauceIds: ids.filter(isSauce),
    toppings: ids.filter((id) => !isSauce(id)).map((ingredientId, i) => ({ id: `p${i}`, ingredientId, x: 30 + i * 2, y: 50 })),
    bakeResult: 70,
  };
}
const near = (ids: readonly string[], candidates: readonly string[]): NearMiss | null =>
  classifyNearMiss(signatureOfPizza(pizzaOf(ids)), candidates.map(recipe));

function discover(ids: readonly string[]): DexState {
  let dex = EMPTY_DEX;
  for (const id of ids) {
    dex = registerScoreToDex(dex, id, { matchScore: 100, ingredientScore: 100, placementScore: 100, bakeScore: 100, total: 60, stars: 3 }).dex;
  }
  return dex;
}

function fake(id: string, ingredientIds: string[]): Recipe {
  return { ...recipe("bismarck"), id: id as RecipeId, requiredIngredients: ingredientIds.map((ingredientId) => ({ ingredientId, minCount: 1 })) };
}
const catalogOf = (recipes: readonly Recipe[]) =>
  recipes.map((r) => {
    const items = [...new Set(r.requiredIngredients.map((q) => q.ingredientId))].sort();
    return { recipeId: r.id, items, sauceBase: items.filter(isSauce) };
  });

describe("classifyNearMiss -- classes (T-6 / T-7 / T-8)", () => {
  it("d=0 (exact) -> null: discovery always wins", () => {
    expect(near(["tomato-sauce", "mozzarella", "egg"], ["bismarck"])).toBeNull();
  });

  it("T-6 bismarck set vs breakfast-pizza -> ADD_ONE", () => {
    expect(near(["tomato-sauce", "mozzarella", "egg"], ["breakfast-pizza"])).toEqual({ kind: "ADD_ONE", distance: 1 });
  });

  it("T-7 margherita + egg vs bismarck -> REMOVE_ONE", () => {
    expect(near(["tomato-sauce", "mozzarella", "basil", "egg"], ["bismarck"])).toEqual({ kind: "REMOVE_ONE", distance: 1 });
  });

  it("T-8 tomato + mozzarella + cherry tomato vs genovese -> SAUCE_ONLY", () => {
    expect(near(["tomato-sauce", "mozzarella", "cherry-tomato"], ["genovese"])).toEqual({ kind: "SAUCE_ONLY", distance: 1, sauceStep: "CHANGE" });
    // No sauce at all is a sauce mismatch too (P2: its step is ADD, so the line never says "change").
    expect(near(["mozzarella", "cherry-tomato"], ["genovese"])).toEqual({ kind: "SAUCE_ONLY", distance: 1, sauceStep: "ADD" });
  });

  it("d=2 -> CLOSE (two missing / swap / sauce + one)", () => {
    expect(near(["tomato-sauce", "mozzarella"], ["breakfast-pizza"])).toEqual({ kind: "CLOSE", distance: 2 });
    expect(near(["tomato-sauce", "mozzarella", "egg", "ham"], ["breakfast-pizza"])).toEqual({ kind: "CLOSE", distance: 2 });
    expect(near(["pesto", "mozzarella", "egg"], ["breakfast-pizza"])).toEqual({ kind: "CLOSE", distance: 2 });
  });

  it("d>=3 -> FAR, with a key-unused flag only", () => {
    expect(near(["tomato-sauce", "mozzarella", "basil"], ["meat-lovers"])).toEqual({ kind: "FAR", distance: 5, keyUnused: true });
    expect(near(["tomato-sauce", "mozzarella", "ham"], ["meat-lovers"])).toEqual({ kind: "FAR", distance: 3, keyUnused: false });
  });

  it("no candidate -> null", () => {
    expect(near(["tomato-sauce", "mozzarella"], [])).toBeNull();
  });
});

describe("classifyNearMiss -- candidates, ties and parity (T-10 / T-11)", () => {
  it("the nearest DISCOVERABLE candidate decides", () => {
    // bambino: extra egg (d=1); breakfast-pizza: missing bacon + extra ham, corn (d=3).
    expect(near(["tomato-sauce", "mozzarella", "ham", "corn", "egg"], ["breakfast-pizza", "bambino"])).toEqual({ kind: "REMOVE_ONE", distance: 1 });
  });

  it("an exact match to any candidate wins over a nearer-looking other one", () => {
    expect(near(["tomato-sauce", "mozzarella", "egg"], ["breakfast-pizza", "bismarck"])).toBeNull();
  });

  it("ties follow the hint-target order and ignore the caller's array order", () => {
    const early = fake("fake-early", ["tomato-sauce", "mozzarella", "egg"]); // key step 1
    const late = fake("fake-late", ["pesto", "mozzarella"]); // key step 17
    const recipes = [late, early];
    const options = { catalog: catalogOf(recipes), recipes };
    const sig = signatureOfPizza(pizzaOf(["tomato-sauce", "mozzarella"]));
    expect(classifyNearMiss(sig, [early, late], options)).toEqual({ kind: "ADD_ONE", distance: 1 });
    expect(classifyNearMiss(sig, [late, early], options)).toEqual({ kind: "ADD_ONE", distance: 1 });
  });

  it("catalog-only injection keeps the generic ordering when a candidate reuses a shipped id", () => {
    const modifiedMargherita: Recipe = {
      ...recipe("margherita"),
      requiredIngredients: [
        { ingredientId: "pesto", minCount: 1 },
        { ingredientId: "mozzarella", minCount: 1 },
      ],
    };
    const candidates = [modifiedMargherita, recipe("bismarck")];
    const catalog = catalogOf(candidates);
    const sig = signatureOfPizza(pizzaOf(["tomato-sauce", "mozzarella"]));

    // Omitting `options.recipes` historically compares the actual candidate objects against the
    // default recipe declaration order. A cached rank for the shipped margherita object must not
    // override the modified candidate's later pesto key step.
    expect(classifyNearMiss(sig, candidates, { catalog })).toEqual(
      classifyNearMiss(sig, candidates, { catalog, recipes: RECIPES }),
    );
    expect(classifyNearMiss(sig, candidates, { catalog })).toEqual({ kind: "ADD_ONE", distance: 1 });
  });

  it("T-10 synthetic duplicate identity (AMBIGUOUS for the matcher): exact -> null, near -> null (P2: unreachable, never a line)", () => {
    const a = fake("dup-a", ["tomato-sauce", "mozzarella", "egg"]);
    const b = fake("dup-b", ["tomato-sauce", "egg", "mozzarella"]);
    const options = { catalog: catalogOf([a, b]), recipes: [a, b] };
    const exact = signatureOfPizza(pizzaOf(["tomato-sauce", "mozzarella", "egg"]));
    expect(matchDiscovery(exact, options.catalog.map((t) => ({ ...t, targetId: t.recipeId, capabilities: [], identityDimensions: RECIPE_DISCOVERY_CATALOG[0].identityDimensions, eligibility: { status: "ELIGIBLE" as const } }))).kind).toBe("AMBIGUOUS");
    expect(classifyNearMiss(exact, [a, b], options)).toBeNull();
    // P2 hardening: "add one" toward a colliding pair would end as AMBIGUOUS again, so it is no candidate.
    expect(classifyNearMiss(signatureOfPizza(pizzaOf(["tomato-sauce", "mozzarella"])), [a, b], options)).toBeNull();
  });

  it("T-11 a DISCOVERED recipe is never a candidate: its exact set reads as near-miss to the DISCOVERABLE one", () => {
    const dex = discover(["margherita", "bismarck"]);
    const owned = [...STARTER_INGREDIENT_IDS, "egg", "bacon"];
    const inputs: RecipeDiscoveryInputs = {
      dex,
      ownedIngredientIds: owned,
      unlockedForShopIngredientIds: resolveShopEntitlement(dex, owned, []).unlockedForShopIngredientIds,
      inventory: { egg: 10, bacon: 10 },
    };
    const candidates = discoverableHintCandidates(inputs);
    expect(candidates.map((r) => r.id)).toEqual(["breakfast-pizza"]);
    const sig = signatureOfPizza(pizzaOf(["tomato-sauce", "mozzarella", "egg"]));
    expect(evaluateDiscovery(sig, RECIPE_DISCOVERY_CATALOG, discoveredRecipeIds(dex)).kind).toBe("ALREADY_DISCOVERED");
    expect(classifyNearMiss(sig, candidates)).toEqual({ kind: "ADD_ONE", distance: 1 });
  });

  it("anti-spoiler: a result carries only kind / distance / keyUnused -- no recipe, no ingredient", () => {
    const strings = [...RECIPES.flatMap((r) => [r.id, r.nameJa]), ...INGREDIENTS.flatMap((i) => [i.id, i.nameJa])];
    const pizzas = [
      ["tomato-sauce", "mozzarella", "egg"],
      ["tomato-sauce", "mozzarella", "basil", "egg"],
      ["tomato-sauce", "mozzarella", "cherry-tomato"],
      ["tomato-sauce", "mozzarella"],
      ["tomato-sauce", "mozzarella", "basil"],
    ];
    for (const ids of pizzas) {
      for (const r of RECIPES) {
        const result = near(ids, [r.id]);
        if (!result) continue;
        expect(Object.keys(result).every((k) => ["kind", "distance", "keyUnused", "sauceStep"].includes(k))).toBe(true);
        const json = JSON.stringify(result);
        for (const s of strings) expect(json).not.toContain(`"${s}"`);
      }
    }
  });
});

describe("T-20 25-ladder reachability: H4 + near-miss reach every target, with the real matcher", () => {
  function ladderInputs(count: number): RecipeDiscoveryInputs {
    const dex = discover(LADDER_ORDER.slice(0, count));
    const materials = W1_25_DISCOVERY_LADDER.steps.filter((s) => s.step <= count).flatMap((s) => s.ingredientIds);
    const owned = [...STARTER_INGREDIENT_IDS, ...materials];
    return {
      dex,
      ownedIngredientIds: owned,
      unlockedForShopIngredientIds: resolveShopEntitlement(dex, owned, []).unlockedForShopIngredientIds,
      inventory: Object.fromEntries(materials.map((m) => [m, 10])),
    };
  }

  // Phase 5 (Q11 wave 2): the shop model's walk. Onboarding (Dex 0) is the first menu's margherita; every other adopted recipe is
  // checked as the lone research entry at the reputation that opens it, every other open-stage recipe developed (the legacy
  // "the other pool members were found first, so each member ends at a pool of 1"). Derived from the catalog.
  it("Dex 0 (onboarding): every ingredient is named, the named pizza is the discovery", () => {
    const inputs = ladderInputs(0);
    const [r] = discoverableHintCandidates(inputs);
    expect(r.id).toBe(LADDER_ORDER[0]);
    expect(selectHintTarget(inputs)).toMatchObject({ kind: "TARGET", recipeId: r.id });
    const named = buildHintSteps(r, { discoveredCount: 0 }).flatMap((s) => (s.namedIngredientId ? [s.namedIngredientId] : []));
    expect(evaluateDiscovery(signatureOfPizza(pizzaOf(named)), RECIPE_DISCOVERY_CATALOG, discoveredRecipeIds(inputs.dex))).toMatchObject({ kind: "NEW_DISCOVERY", recipeId: r.id });
  });

  // The population is the one the legacy walk covered: recipes with no POST_BAKE ingredient (the W1 walk had none). For a recipe
  // whose unnamed ingredient is POST_BAKE, production counts the miss twice (missing + the `late` axis), so "named all but one ->
  // distance 1" does not hold (ikura-salmon-pizza / yuzu-shrimp-pizza): reported to the Owner in PR #1054, not asserted here.
  const ADOPTED = catalogRecipes(activeShopCatalog())
    .filter((r) => r.id !== "margherita" && !r.requiredIngredients.some((q) => q.applicationPhase === "POST_BAKE"))
    .map((r) => r.id as string);
  it.each(ADOPTED)("%s", (id) => {
    const inputs: RecipeDiscoveryInputs = shopResearchState(id);
    const r = recipe(id);
    const candidates = discoverableHintCandidates(inputs);
    expect(candidates.map((c) => c.id)).toEqual([r.id]);
    const target = selectHintTarget(inputs);
    expect(target).toMatchObject({ kind: "TARGET", recipeId: r.id });
    const discovered = discoveredRecipeIds(inputs.dex);
    const steps = buildHintSteps(r, { discoveredCount: discovered.length });
    const named = steps.flatMap((s) => (s.namedIngredientId ? [s.namedIngredientId] : []));
    const notTomato = steps.some((s) => s.textJa === "ソースはトマトじゃないみたい");
    // Square Dough E-2: a square-pan recipe (grandma-pizza) is only reachable cooked on the tray, so its walk is the tray walk.
    // Cooking Sear (#941): a sear-required recipe (salsiccia) is only reachable when its required ingredient is seared within the window.
    const onPan = (ids: readonly string[]) => ({ ...pizzaOf(ids), ...(r.panShape === "square" ? { pan: "tray" as const } : {}) });
    const searedLook = defaultSearLookForRecipe(r);
    const outcome = (ids: readonly string[]) => evaluateDiscovery(signatureOfPizza(onPan(ids), searedLook), RECIPE_DISCOVERY_CATALOG, discovered);

    // Everything but one is named: the named-only pizza is one step away, with a direction.
    const first = classifyNearMiss(signatureOfPizza(onPan(named), searedLook), candidates);
    expect(first?.distance).toBe(1);
    expect(["ADD_ONE", "SAUCE_ONLY"]).toContain(first?.kind);

    // Trying each owned ingredient of the hinted kind finds exactly one discovery: the target.
    const sauceMissing = first?.kind === "SAUCE_ONLY";
    const pool = inputs.ownedIngredientIds.filter(
      (m) => !named.includes(m) && isSauce(m) === sauceMissing && !(sauceMissing && notTomato && m === "tomato-sauce"),
    );
    const hits = pool.filter((m) => {
      const o = outcome([...named, m]);
      return o.kind === "NEW_DISCOVERY" && o.recipeId === r.id;
    });
    expect(hits, r.id).toHaveLength(1);
    expect(pool.length).toBeLessThanOrEqual(inputs.ownedIngredientIds.length);
    for (const m of pool.filter((p) => !hits.includes(p))) {
      expect(classifyNearMiss(signatureOfPizza(onPan([...named, m]), searedLook), candidates)?.kind).not.toBe("ADD_ONE");
    }
  });
});
