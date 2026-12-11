import { describe, expect, it } from "vitest";
import { RECIPE_DISCOVERY_CATALOG } from "../../data/discoveryCatalog";
import { getIngredient } from "../../data/ingredients";
import { MENU_CATALOG } from "../../data/menuCatalog";
import { RECIPES, type Recipe } from "../../data/recipes";
import { createEmptyPizza, type PizzaState } from "../../state/pizzaState";
import { buildIdealSauceFixture } from "../../data/referencePizza";
import { SAUSAGE_SEAR_WINDOW } from "../sear/searWindow";
import { HOW_LAYER_AXES, howLayerNearMiss, type HowLayerInput } from "./howLayerNearMiss";
import { RESEARCH_TOPPING_CAP } from "./researchResultRows";
import { DEFAULT_IDENTITY_DIMENSIONS } from "./signature";

/**
 * Issue #944 Phase 2: the L1 judgment (design §3.2 N-1..N-5, §6.1 N-INV-1..5; Owner decisions F-1..F-4, 2026-12-10).
 */
const isSauce = (id: string) => getIngredient(id)?.category === "sauce";
const recipeOf = (id: string): Recipe => RECIPES.find((r) => r.id === id)!;
const spot = (i: number, shift = 0) => ({ x: 30 + ((i + shift) % 8) * 5, y: 40 + Math.floor((i + shift) / 8) * 8 });
const HOW_RECIPES = ["ikura-salmon-pizza", "yuzu-shrimp-pizza", "grandma-pizza", "salsiccia"];
const KINDS = ["ORIGINAL", "AMBIGUOUS", "INCOMPLETE_MATCH"] as const;

/** The recipe's ingredients; `each` pieces per non-sauce ingredient (default its `minCount`), every piece before the bake, round, unseared. */
function rightIngredients(r: Recipe, opts: { each?: number; shift?: number; drop?: string; add?: string } = {}): PizzaState {
  const ids = r.requiredIngredients.map((q) => q.ingredientId).filter((id) => id !== opts.drop);
  const sauceIds = ids.filter(isSauce);
  const pieces = r.requiredIngredients
    .filter((q) => !isSauce(q.ingredientId) && q.ingredientId !== opts.drop)
    .flatMap((q) => Array.from({ length: opts.each ?? Math.max(1, q.minCount) }, () => q.ingredientId));
  if (opts.add) pieces.push(opts.add);
  return { ...createEmptyPizza(), sauceIds, toppings: pieces.map((ingredientId, i) => ({ id: `t${i}`, ingredientId, ...spot(i, opts.shift) })) };
}

/** The same ingredients cooked the recipe's way (tray / late pieces in FINISH / seared in the window). */
function cookedRight(r: Recipe): { pizza: PizzaState; searedLook?: Record<string, number> } {
  const base = rightIngredients(r);
  const late = new Set(r.requiredIngredients.filter((q) => q.applicationPhase === "POST_BAKE").map((q) => q.ingredientId));
  const seared = r.requiredIngredients.filter((q) => q.searTarget !== undefined).map((q) => q.ingredientId);
  return {
    pizza: {
      ...base,
      ...((r as { panShape?: string }).panShape === "square" ? { pan: "tray" as const } : {}),
      toppings: base.toppings.map((t) => (late.has(t.ingredientId) ? { ...t, stage: "post" as const } : t)),
    },
    ...(seared.length ? { searedLook: Object.fromEntries(seared.map((id) => [id, (SAUSAGE_SEAR_WINDOW.min + SAUSAGE_SEAR_WINDOW.max) / 2])) } : {}),
  };
}

const ask = (over: Partial<HowLayerInput> & Pick<HowLayerInput, "targetRecipeId" | "pizza">) =>
  howLayerNearMiss({ outcomeKind: "ORIGINAL", toppingOverCap: false, ...over });

describe("the four adopted recipes with a way of cooking (design §1.1)", () => {
  it.each(HOW_RECIPES)("%s: right ingredients, default way of cooking -> L1 for every unidentified kind, the same answer (N-INV-1)", (id) => {
    const r = recipeOf(id);
    const answers = KINDS.map((k) => ask({ targetRecipeId: id, pizza: rightIngredients(r), outcomeKind: k }));
    expect(answers[0]).toEqual({ kind: "HOW_LAYER" });
    for (const a of answers) expect(a).toEqual(answers[0]);
  });

  it.each(HOW_RECIPES)("%s: cooked the recipe's way -> no L1 (no way-of-cooking axis differs)", (id) => {
    const { pizza, searedLook } = cookedRight(recipeOf(id));
    expect(ask({ targetRecipeId: id, pizza, searedLook })).toBeNull();
  });

  it.each(HOW_RECIPES)("%s: one ingredient missing or one extra -> no L1 (no 'add one' direction, N-INV-4)", (id) => {
    const r = recipeOf(id);
    const someTopping = r.requiredIngredients.find((q) => !isSauce(q.ingredientId))!.ingredientId;
    expect(ask({ targetRecipeId: id, pizza: rightIngredients(r, { drop: someTopping }) })).toBeNull();
    const extra = ["egg", "onion", "bacon"].find((x) => !r.requiredIngredients.some((q) => q.ingredientId === x))!;
    expect(ask({ targetRecipeId: id, pizza: rightIngredients(r, { add: extra }) })).toBeNull();
  });

  it.each(HOW_RECIPES)("%s: the answer does not depend on counts or positions (N-INV-2, F-3)", (id) => {
    const r = recipeOf(id);
    const base = ask({ targetRecipeId: id, pizza: rightIngredients(r) });
    for (const opts of [{ each: 1 }, { each: 5 }, { shift: 3 }]) expect(ask({ targetRecipeId: id, pizza: rightIngredients(r, opts) })).toEqual(base);
  });

  it("nor on the sauce amount (a thin or an ideal deposit)", () => {
    const r = recipeOf("salsiccia");
    const p = rightIngredients(r);
    const ideal = buildIdealSauceFixture();
    const a = ask({ targetRecipeId: "salsiccia", pizza: { ...p, sauceDeposits: ideal } });
    const b = ask({ targetRecipeId: "salsiccia", pizza: { ...p, sauceDeposits: ideal.slice(0, 1) } });
    expect(a).toEqual({ kind: "HOW_LAYER" });
    expect(b).toEqual(a);
  });
});

describe("permissions and the cap", () => {
  const r = recipeOf("grandma-pizza");
  it("only an unidentified trial may carry L1 (N-2): matched, failed or no outcome -> null", () => {
    for (const k of ["NEW_DISCOVERY", "ALREADY_DISCOVERED", "FAILED", null, undefined, "x"]) {
      expect(ask({ targetRecipeId: "grandma-pizza", pizza: rightIngredients(r), outcomeKind: k })).toBeNull();
    }
  });
  it("over the topping cap -> null (N-5 / F-4); the cap flag is the ○× panel's own", () => {
    expect(RESEARCH_TOPPING_CAP).toBe(3);
    expect(ask({ targetRecipeId: "grandma-pizza", pizza: rightIngredients(r), toppingOverCap: true })).toBeNull();
  });
  it("an unknown target -> null", () => {
    expect(ask({ targetRecipeId: "no-such-recipe", pizza: rightIngredients(r) })).toBeNull();
  });
});

describe("every adopted recipe as T (design §3.2: the answer follows the PIZZA vs T, never which recipe T is)", () => {
  const adopted = MENU_CATALOG.map((e) => e.recipeId as string);
  const targetOf = (id: string) => RECIPE_DISCOVERY_CATALOG.find((t) => t.recipeId === id)!;
  const hasHowAxis = (id: string) =>
    HOW_LAYER_AXES.some((k) => JSON.stringify(targetOf(id).identityDimensions[k]) !== JSON.stringify(DEFAULT_IDENTITY_DIMENSIONS[k]));

  it("right ingredients, default way of cooking: L1 exactly for the recipes that need a way of cooking", () => {
    const withL1 = adopted.filter((id) => ask({ targetRecipeId: id, pizza: rightIngredients(recipeOf(id)) }) !== null);
    expect(withL1.sort()).toEqual([...HOW_RECIPES].sort());
    expect(withL1.every(hasHowAxis)).toBe(true);
  });

  it("right ingredients cooked on the tray: L1 for every round recipe too (the player's own tray is the difference), none for grandma", () => {
    for (const id of adopted) {
      const pizza = { ...rightIngredients(recipeOf(id)), pan: "tray" as const };
      const expected = id === "grandma-pizza" || HOW_RECIPES.includes(id) ? (id === "grandma-pizza" ? null : { kind: "HOW_LAYER" }) : { kind: "HOW_LAYER" };
      expect(ask({ targetRecipeId: id, pizza }), id).toEqual(expected);
    }
  });

  it("the answer is one constant: no field names an axis, an ingredient, a count or a recipe (N-INV-6, data side)", () => {
    const answers = HOW_RECIPES.map((id) => ask({ targetRecipeId: id, pizza: rightIngredients(recipeOf(id)) }));
    for (const a of answers) expect(Object.keys(a!)).toEqual(["kind"]);
    expect(new Set(answers.map((a) => JSON.stringify(a))).size).toBe(1);
  });
});

describe("what the module reads (N-INV-3: no pool, no ownership, no hint, no score)", () => {
  it("imports only the catalog, the pizza type and the signature", async () => {
    const src = (await import("./howLayerNearMiss?raw")).default as string;
    const imports = [...src.matchAll(/^import .* from "([^"]+)";$/gm)].map((m) => m[1]).sort();
    expect(imports).toEqual(["../../data/discoveryCatalog", "../../state/pizzaState", "./signature"]);
    const code = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
    expect(code).not.toMatch(/discoverable|hintFact|ownedIngredient|inventory|pitz|score|bakeResult|minCount/i);
  });
});
