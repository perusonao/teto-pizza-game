import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Pinsa Romana P3-b-2/b-4 (#577): the REAL reducer end to end with the Pinsa gate (src/data/pinsaGate.ts) mocked ON --
 * under the shop model (Phase 5 Q11, K14=(a), Owner 2026-12-06), pinsa-romana and jamon-serrano-pizza are outside the curated 60
 * so neither can be developed or started as a Guided round, while the recipe / dough / journal / catalog / technique data stays intact.
 * The shipped (gate closed) state is in src/data/pinsaGate.test.ts.
 */
const PINSA = "pinsa-romana";
const JAMON = "jamon-serrano-pizza";
const DOUGH = "material-multigrain-long-ferment";

async function loadOn() {
  vi.resetModules();
  vi.doMock("../data/pinsaGate", () => ({ PINSA_PRODUCTION: true, pinsaEnabled: () => true }));
  await import("../data/pinsaGate");
  const reducer = await import("./gameReducer");
  const guided = await import("./testSupport/guidedRound");
  const dexLib = await import("./dex");
  const preview = await import("../preview/doughKindPreview");
  const journal = await import("./pendingRound");
  const ingredients = await import("../data/ingredients");
  const recipes = await import("../data/recipes");
  const catalog = await import("../data/discoveryCatalog");
  const matcher = await import("../logic/discovery/matcher");
  const signature = await import("../logic/discovery/signature");
  const techniques = await import("../logic/techniques/detection");
  const doughSelection = await import("./doughSelection");
  const progression = await import("../logic/progression/progressionModel");
  const shopResearch = await import("./testSupport/shopResearch");
  const pizzaState = await import("./pizzaState");
  const cooking = await import("../data/cookingProfiles");
  return { reducer, guided, dexLib, preview, journal, ingredients, recipes, catalog, matcher, signature, techniques, doughSelection, progression, shopResearch, pizzaState, cooking };
}
type On = Awaited<ReturnType<typeof loadOn>>;

function setSearch(on: On | null, search: string): void {
  window.history.replaceState(null, "", `/${search}`);
  on?.preview.resetDoughKindPreviewForTest();
}
beforeEach(() => window.history.replaceState(null, "", "/"));
afterEach(() => {
  window.history.replaceState(null, "", "/");
  vi.doUnmock("../data/pinsaGate");
  vi.resetModules();
});

/** Plays a round whose pre-bake pizza is `pizza`, places `post` in FINISH, confirms 完成 and registers to the Dex. */
function playFromBake(on: On, state: import("./gameReducer").GameState, pizza: import("./pizzaState").PizzaState, post: readonly string[]) {
  const { gameReducer } = on.reducer;
  let s = gameReducer({ ...state, pizza }, { type: "START_BAKE", now: 20_000 });
  s = gameReducer(s, { type: "CONFIRM_BAKE", value: 68, now: 25_000 });
  expect([s.phase, s.makingStep]).toEqual(["POST_BAKE", "FINISH"]);
  post.forEach((ingredientId, i) => {
    s = gameReducer(s, { type: "PLACE_TOPPING", ingredientId, x: 30 + i * 14, y: 52 });
  });
  s = gameReducer(s, { type: "CONFIRM_MAKING_STEP", now: 40_000 });
  expect(s.phase).toBe("RESULT");
  return gameReducer(s, { type: "REGISTER_TO_DEX" });
}

function prePizza(on: On, opts: { dough: boolean; pre?: readonly string[] }) {
  const toppings = (opts.pre ?? ["mozzarella", "mozzarella", "prosciutto-crudo", "prosciutto-crudo", "prosciutto-crudo"]).map((ingredientId, i) => ({
    id: `p${i}`,
    ingredientId,
    x: 34 + ((i * 11) % 34),
    y: 40 + ((i * 7) % 24),
  }));
  return { ...on.pizzaState.createEmptyPizza(), sauceIds: ["tomato-sauce"], toppings, ...(opts.dough ? { dough: DOUGH } : {}) } as import("./pizzaState").PizzaState;
}

describe("Guided Pinsa (gate ON, K14=(a) unadopted under shop)", () => {
  it("K14=(a): shop refuses Guided SELECT_RECIPE for unadopted Pinsa, while its starting dough and pending-round journal round-trip stay intact", async () => {
    const on = await loadOn();
    const { gameReducer } = on.reducer;
    expect(on.shopResearch.isAdoptedRecipe(PINSA)).toBe(false);
    const initial = { ...on.guided.createGuidedInitialState(PINSA as never), shop: on.shopResearch.shopEverythingOwnedState().shop };
    expect(on.progression.activeProgressionModel().isOnMenu(PINSA, initial)).toBe(false);
    expect(gameReducer(initial, { type: "SELECT_RECIPE", recipeId: PINSA as never, now: 0 })).toBe(initial);
    // Recipe data & pending-round journal contract still preserve the Pinsa dough kind.
    const recipe = on.recipes.getRecipe(PINSA as never)!;
    const pizza = on.doughSelection.startingPizzaFor(recipe);
    expect(pizza.dough).toBe(DOUGH);
    const round = on.journal.buildPendingRound({ recipe, roundKind: "GUIDED", pizza, researchTargetId: null, researchTargetValidAtStart: false, cookingProfile: on.cooking.getCookingProfile(PINSA as never) }, "r1", 70, 1);
    const read = on.journal.readStoredPendingRound(JSON.parse(JSON.stringify(round)));
    expect(read.kind).toBe("round");
    if (read.kind !== "round") throw new Error("unreachable");
    expect(on.journal.pizzaFromJournal(read.round.pizza).dough).toBe(DOUGH);
  });

  it("K14=(a): unadopted Pinsa cannot start a Guided round under shop, while its catalog target keeps both required techniques and countsTowardLadder=false", async () => {
    const on = await loadOn();
    const { gameReducer } = on.reducer;
    const initial = { ...on.guided.createGuidedInitialState(PINSA as never), shop: on.shopResearch.shopEverythingOwnedState().shop };
    expect(gameReducer(initial, { type: "SELECT_RECIPE", recipeId: PINSA as never, now: 0 })).toBe(initial);
    expect(gameReducer(initial, { type: "BEGIN_PREPARE", now: 0 })).toBe(initial);
    expect(on.recipes.countsTowardLadder(PINSA)).toBe(false);
    const target = on.catalog.RECIPE_DISCOVERY_CATALOG.find((t) => t.recipeId === PINSA)!;
    expect(on.techniques.requiredTechniquesOf(target)).toEqual(expect.arrayContaining(["dough-pinsa-romana", "late-addition"]));
    const finished = {
      ...prePizza(on, { dough: true }),
      toppings: [...prePizza(on, { dough: true }).toppings, { id: "post-0", ingredientId: "arugula", x: 30, y: 52, stage: "post" as const }],
      bakeResult: 68,
    };
    expect(on.matcher.evaluateDiscovery(on.signature.signatureOfPizza(finished), on.catalog.RECIPE_DISCOVERY_CATALOG, [PINSA], { supportedCapabilities: ["DOUGH_VARIANT", "LATE_ADDITION"] })).toMatchObject({ kind: "ALREADY_DISCOVERED", recipeId: PINSA });
  });
});

describe("Free Cooking (gate ON, K14=(a)): the chip, the dough and the moment stay in catalog identity while shop keeps unadopted recipes ORIGINAL", () => {
  function freeCook(on: On) {
    const { gameReducer } = on.reducer;
    const initial = on.shopResearch.shopEverythingOwnedState();
    return gameReducer(gameReducer(initial, { type: "START_FREE_COOK", now: 0 }), { type: "BEGIN_PREPARE", now: 0 });
  }

  it("with the chip open, Pinsa dough + arugula after bake stays ORIGINAL under shop (K14=(a)) while recording both techniques and matching Pinsa in the catalog; standard dough stays ORIGINAL everywhere", async () => {
    const on = await loadOn();
    setSearch(on, "?doughSwitch=open");
    const prepared = freeCook(on);
    const chosen = on.reducer.gameReducer(prepared, { type: "SELECT_DOUGH", dough: DOUGH as never });
    expect(chosen.pizza.dough).toBe(DOUGH);
    const pinsa = playFromBake(on, chosen, prePizza(on, { dough: true }), ["arugula", "arugula"]);
    expect(pinsa.lastDiscovery).toEqual({ kind: "ORIGINAL", blockedTargetIds: [] });
    expect(on.dexLib.discoveredRecipeIds(pinsa.dex)).not.toContain(PINSA);
    expect(pinsa.discoveredTechniqueIds).toEqual(expect.arrayContaining(["dough-pinsa-romana", "late-addition"]));
    expect(on.matcher.evaluateDiscovery(on.signature.signatureOfPizza(pinsa.pizza), on.catalog.RECIPE_DISCOVERY_CATALOG, [], { supportedCapabilities: ["DOUGH_VARIANT", "LATE_ADDITION"] })).toMatchObject({ kind: "NEW_DISCOVERY", recipeId: PINSA });

    const standard = playFromBake(on, prepared, prePizza(on, { dough: false }), ["arugula", "arugula"]);
    expect(standard.lastDiscovery?.kind).toBe("ORIGINAL");
    expect(on.dexLib.discoveredRecipeIds(standard.dex)).not.toContain(PINSA);
    expect(standard.discoveredTechniqueIds).not.toContain("dough-pinsa-romana"); // the standard dough never records the dough technique
    expect(on.matcher.evaluateDiscovery(on.signature.signatureOfPizza(standard.pizza), on.catalog.RECIPE_DISCOVERY_CATALOG, [], { supportedCapabilities: ["DOUGH_VARIANT", "LATE_ADDITION"] }).kind).toBe("ORIGINAL");
  });

  it("K14=(a): neither unadopted jamon nor Pinsa develops in shop Free Cooking, while catalog identity still matches jamon only on standard dough", async () => {
    const on = await loadOn();
    expect(on.shopResearch.isAdoptedRecipe(JAMON)).toBe(false);
    const prepared = freeCook(on);
    const jamon = playFromBake(on, prepared, prePizza(on, { dough: false, pre: ["mozzarella", "mozzarella", "prosciutto-crudo", "prosciutto-crudo", "prosciutto-crudo", "arugula", "arugula"] }), []);
    expect(jamon.lastDiscovery).toEqual({ kind: "ORIGINAL", blockedTargetIds: [] });
    expect(on.dexLib.discoveredRecipeIds(jamon.dex)).not.toContain(JAMON);
    expect(on.matcher.evaluateDiscovery(on.signature.signatureOfPizza(jamon.pizza), on.catalog.RECIPE_DISCOVERY_CATALOG, [], { supportedCapabilities: ["DOUGH_VARIANT", "LATE_ADDITION"] })).toMatchObject({ kind: "NEW_DISCOVERY", recipeId: JAMON });

    setSearch(on, "?doughSwitch=open");
    const pinsaDoughAllPre = playFromBake(on, freeCook(on), prePizza(on, { dough: true, pre: ["mozzarella", "mozzarella", "prosciutto-crudo", "prosciutto-crudo", "prosciutto-crudo", "arugula", "arugula"] }), []);
    expect(pinsaDoughAllPre.lastDiscovery?.kind).toBe("ORIGINAL");
    expect(on.matcher.evaluateDiscovery(on.signature.signatureOfPizza(pinsaDoughAllPre.pizza), on.catalog.RECIPE_DISCOVERY_CATALOG, [], { supportedCapabilities: ["DOUGH_VARIANT", "LATE_ADDITION"] }).kind).toBe("ORIGINAL");
  });

  it("K14=(a): shop Free Cooking does not add Pinsa to the Dex, while an existing Dex holding Pinsa or jamon round-trips as plain JSON", async () => {
    const on = await loadOn();
    const registered = playFromBake(on, freeCook(on), prePizza(on, { dough: true }), ["arugula", "arugula"]);
    expect(registered.lastDiscovery).toEqual({ kind: "ORIGINAL", blockedTargetIds: [] });
    expect(on.dexLib.discoveredRecipeIds(registered.dex)).not.toContain(PINSA);
    const existingWithPinsa = [{ recipeId: PINSA, discovered: true, bestScore: 80, bestStars: 3 as const, timesMade: 1 }];
    const roundTrip = JSON.parse(JSON.stringify(existingWithPinsa));
    expect(on.dexLib.discoveredRecipeIds(roundTrip)).toContain(PINSA);
    const old = [{ recipeId: JAMON, discovered: true, bestScore: 80, bestStars: 3 as const, timesMade: 2 }];
    expect(JSON.parse(JSON.stringify(old))).toEqual(old);
    expect(on.dexLib.discoveredRecipeIds(old)).toEqual([JAMON]);
  });
});
