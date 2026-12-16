import { describe, expect, it } from "vitest";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { evaluatePizzaCompletion } from "../logic/completionGate";
import { resolveFreeCookPizza } from "../logic/discovery/freeCook";
import { classifyNearMiss } from "../logic/discovery/nearMiss";
import { RECIPE_DISCOVERY_CATALOG } from "../data/discoveryCatalog";
import { signatureOfPizza } from "../logic/discovery/signature";
import { defaultSearLookForRecipe } from "../logic/sear/searWindow";
import { computeScoringV2 } from "../logic/scoringV2";

const LEGACY_PRE941_CATALOG = RECIPE_DISCOVERY_CATALOG.map((t) =>
  t.recipeId === "salsiccia" ? { ...t, identityDimensions: { ...t.identityDimensions, prep: [] as const } } : t,
);
import { executionAdviceJa } from "./executionAdvice";
import { consumePizzaInventory } from "./inventory";
import {
  commit,
  finishedPizza,
  hashOf,
  otherSauceKind,
  recipeSauceKind,
  RECIPES,
  ringBatch,
  run,
  sauceStepState,
} from "./testSupport/sauceKindFixtures";
import { buildHintLine, LEGACY_DOUGH_HINT, RECIPE_HINTS, SAUCE_FALLBACK_HINT } from "../data/hints";
import { getIngredient } from "../data/ingredients";
import { countUsedIngredient } from "../logic/scoring";
import type { PizzaState } from "./pizzaState";
import type { GameAction, MakingStep } from "./gameReducer";

/**
 * Issue #954: `buildHintLine` is now step-scoped (painting sauce stays on `SAUCE_DONE_HINT` instead of
 * bleeding into CHEESE/TOPPING, and margherita's mozzarella copy replaced "ドラッグ" with tap wording).
 * Like FIN-E2 (#604) below, the frozen pre-B1 golden file is left untouched: we assert `end.hint` directly
 * against the live `buildHintLine`, then restore the pre-#954 hint solely for the frozen `state` hash so
 * every sauce field (`sauceIds`, `sauceOrigin`, `sauceToken`, `sauceDeposits`, `makingStep`) stays pinned.
 * Issue #1001 also changed the live speaker. Keep the historical speaker here, solely for that frozen hash.
 */
/**
 * #882: the live SAUCE one-liner now says "指でくるくるなぞって…" (the swirl cue). The frozen `state` hash was pinned with the original
 * "指でなぞって…", so restore that wording here -- copy only; no sauce field, deposit or step changes. The golden file is not regenerated.
 */
const frozenSauceEmptyHint = (live: string) => live.replace("指でくるくるなぞって", "指でなぞって");
const LEGACY_PRE954_MARGHERITA_MOZZARELLA = "とろっとしたモッツァレラをドラッグしてたっぷりのせよう！";
function legacyPre954Hint(recipe: (typeof RECIPES)[number], pizza: PizzaState, makingStep: MakingStep) {
  if (makingStep === "DOUGH") {
    return { speaker: "mito" as const, id: `hint.dough.${recipe.id}`, textJa: LEGACY_DOUGH_HINT };
  }
  const hints = RECIPE_HINTS[recipe.id];
  const sauceReqs = recipe.requiredIngredients.filter((req) => getIngredient(req.ingredientId)?.category === "sauce");
  const missingSauce = sauceReqs.find((req) => !pizza.sauceIds.includes(req.ingredientId));
  let text: string;
  if (missingSauce) {
    if (missingSauce === sauceReqs[0]) {
      text = hints?.empty !== undefined ? frozenSauceEmptyHint(hints.empty) : SAUCE_FALLBACK_HINT;
    } else {
      text = hints?.missing[missingSauce.ingredientId] ?? `${getIngredient(missingSauce.ingredientId)?.nameJa}も塗ってみよう！`;
    }
  } else {
    const missingReq = recipe.requiredIngredients.find((req) => {
      if (getIngredient(req.ingredientId)?.category === "sauce") return false;
      return countUsedIngredient(pizza, req.ingredientId) < req.minCount;
    });
    if (missingReq) {
      const legacyAuthored =
        recipe.id === "margherita" && missingReq.ingredientId === "mozzarella"
          ? LEGACY_PRE954_MARGHERITA_MOZZARELLA
          : hints?.missing[missingReq.ingredientId];
      text = legacyAuthored ?? `${getIngredient(missingReq.ingredientId)?.nameJa}をのせてみよう！`;
    } else {
      text = hints?.ready ?? "いい感じ！「焼く！」を押してみよう。";
    }
  }
  return { speaker: "mito" as const, id: `hint.${recipe.id}`, textJa: text };
}

/**
 * Sauce B1 (per-kind sauce ledger): the SINGLE-SOURCE Golden pin. This was generated on the logic BEFORE B1 and is the
 * acceptance condition for B1: every one-sauce-kind pizza must still produce byte-identical state, Scoring 2.0,
 * Completion Gate, Research signature (the attempt fingerprint is a pure function of it; the fingerprint module is
 * deliberately not imported here, see attemptFingerprint.gate.test.ts) / near-miss / Free Cooking outcome, advice and inventory
 * consumption. The golden file must never be edited to make B1 pass; a diff means B1 changed single-source behaviour.
 *
 * Keyed by recipe id so a later recipe batch does not touch it: recipes absent from the golden are skipped here (they are
 * covered by the structural properties in the B1 suites); every id in the golden must still exist.
 * Regenerate ONLY on purpose, with UPDATE_SAUCE_B1_GOLDEN=1.
 *
 * Scoring 3.0 finding 1 (a) (Issue #176, Owner 2026-12-06): the generated Scoring 2.0 reference positions were re-laid out per
 * ingredient, so the `scoring` hash and `totalScore` of the 37 pinned recipes whose reference is generated (every scenario) were
 * regenerated on purpose. No other field moved (state, completion, signature, near-miss, free-cook outcome, advice, consumption).
 */
const GOLDEN_PATH = resolve(__dirname, "__golden__/sauceB1.singleSource.json");

/**
 * The inventory the `consume` hash was pinned against: EXACTLY the 58 finite (unlockCondition-bearing) ingredient ids of the
 * catalog this golden was generated on, in `INGREDIENTS` order, each seeded at the fixture's generous 99. Source of the list:
 * `INGREDIENTS.filter((i) => i.unlockCondition)` at commit fca018e1 (the commit that introduced this golden; its parent
 * f780c4e has the identical 61-ingredient catalog -- #498 did not touch src/data/ingredients.ts). The `consume` hash covers the
 * WHOLE inventory after consumption, so it depends on which ingredients exist; deriving the input from the live `INGREDIENTS`
 * made every later ingredient batch (Batch 7a added mint / lamb / sweet-potato) change all 550 pinned hashes. It is an explicit,
 * frozen constant on purpose: a newly added ingredient must NOT extend it, and nothing here is excluded to make a test pass.
 * The consumption LOGIC (`consumePizzaInventory`) is unchanged; consumption of newer materials is covered by
 * `inventory.batch7a.test.ts`. The golden's expected values, scenarios and every other field are untouched.
 */
const PINNED_FINITE_INGREDIENT_IDS: readonly string[] = [
  "olive-oil",
  "pesto",
  "gorgonzola",
  "parmigiano",
  "fontina",
  "garlic",
  "oregano",
  "cherry-tomato",
  "egg",
  "mushroom",
  "onion",
  "sausage",
  "pepperoni",
  "anchovy",
  "tuna",
  "rosemary",
  "bacon",
  "ham",
  "black-olive",
  "capers",
  "clam",
  "corn",
  "eggplant",
  "fresh-tomato",
  "pineapple",
  "potato",
  "chicken",
  "shrimp",
  "parsley",
  "bell-pepper",
  "zucchini",
  "almond",
  "pine-nuts",
  "prosciutto-crudo",
  "green-pepper",
  "cashew-cheese",
  "salami",
  "arugula",
  "grana-padano",
  "cream-cheese",
  "lemon",
  "salmon",
  "salt-cod",
  "baked-beans",
  "palm-heart",
  "sauerkraut",
  "pork",
  "friarielli",
  "catupiry",
  "jalapeno",
  "feta",
  "sardine",
  "ricotta",
  "hot-dog",
  "avocado",
  "goat-cheese",
  "artichoke",
  "spinach",
];
const PINNED_INVENTORY: Record<string, number> = Object.fromEntries(PINNED_FINITE_INGREDIENT_IDS.map((id) => [id, 99]));


type Scenario = { name: string; actions: (own: string, wrong: string) => GameAction[] };
const SCENARIOS: Scenario[] = [
  { name: "none", actions: () => [] },
  { name: "oneStroke", actions: (own) => [commit(own, ringBatch(50, 50, 25, 46))] },
  {
    name: "twoStrokes",
    actions: (own) => [commit(own, ringBatch(50, 50, 25, 20)), commit(own, ringBatch(50, 50, 18, 20))],
  },
  {
    name: "threeStrokes",
    actions: (own) => [
      commit(own, ringBatch(40, 50, 10, 10)),
      commit(own, ringBatch(60, 50, 10, 10)),
      commit(own, ringBatch(50, 40, 10, 10)),
    ],
  },
  { name: "thin", actions: (own) => [commit(own, ringBatch(50, 50, 20, 2))] },
  { name: "overflow", actions: (own) => [commit(own, ringBatch(50, 50, 62, 30))] },
  { name: "wrongSingle", actions: (_own, wrong) => [commit(wrong, ringBatch(50, 50, 25, 40))] },
  { name: "oneShotApply", actions: (own) => [{ type: "APPLY_SAUCE", ingredientId: own, x: 50, y: 50 }] },
  { name: "rejectedInvalid", actions: (own) => [commit(own, [{ x: 50, y: 50, amount: 0 }])] },
  { name: "afterReset", actions: (own) => [commit(own, ringBatch(50, 50, 25, 20)), { type: "RESET_PIZZA" }] },
];

function snapshotOf(recipe: (typeof RECIPES)[number], scenario: Scenario) {
  const own = recipeSauceKind(recipe) ?? "tomato-sauce";
  const wrong = otherSauceKind(own);
  const start = sauceStepState(recipe);
  const end = run(start, scenario.actions(own, wrong));
  if (end.hint !== null) {
    expect(end.hint).toEqual(buildHintLine(recipe, end.pizza, end.makingStep, false));
  }
  const pizza = finishedPizza(recipe, end.pizza);
  const searedLook = defaultSearLookForRecipe(recipe);
  const completion = evaluatePizzaCompletion(recipe, pizza, undefined, searedLook ? { searedLook } : undefined);
  const scoring = computeScoringV2(recipe, pizza);
  const signature = signatureOfPizza(pizza);
  // FIN-E2 (#604) & Cooking Sear (#941): `late` and `prep` became OBSERVED (their values are `[]` for these pre-FINISH / unseared pizzas).
  // The golden was pinned before both axes became OBSERVED, so both the signature hash and pre-B1 near-miss comparison restore those two statuses.
  const legacySignature = {
    ...signature,
    dimensions: {
      ...signature.dimensions,
      late: { status: "FIXED_BY_FLOW" as const, value: signature.dimensions.late.value },
      prep: { status: "FIXED_BY_FLOW" as const, value: signature.dimensions.prep.value },
    },
  };
  const near = classifyNearMiss(legacySignature, RECIPES, { catalog: LEGACY_PRE941_CATALOG });
  const free = resolveFreeCookPizza(pizza, start.dex, undefined, searedLook);
  return {
    state: hashOf({
      sauceIds: end.pizza.sauceIds,
      sauceOrigin: end.pizza.sauceOrigin,
      sauceToken: end.pizza.sauceToken,
      sauceDeposits: end.pizza.sauceDeposits,
      hint: end.hint === null ? null : legacyPre954Hint(recipe, end.pizza, end.makingStep),
      makingStep: end.makingStep,
    }),
    completion: hashOf(completion),
    completionStatus: completion.status,
    scoring: hashOf(scoring),
    totalScore: scoring.available ? scoring.totalScore : null,
    signature: hashOf(legacySignature),
    near: hashOf(near),
    free: hashOf(free.kind === "FAILED" ? { kind: free.kind, completion: free.completion } : { kind: free.kind }),
    advice: executionAdviceJa(pizza),
    consume: hashOf(consumePizzaInventory(pizza, PINNED_INVENTORY)),
  };
}

function build() {
  const golden: Record<string, Record<string, ReturnType<typeof snapshotOf>>> = {};
  for (const recipe of RECIPES) {
    golden[recipe.id] = {};
    for (const scenario of SCENARIOS) golden[recipe.id][scenario.name] = snapshotOf(recipe, scenario);
  }
  return golden;
}

describe("Sauce B1 single-source Golden (pinned before B1)", () => {
  if (process.env.UPDATE_SAUCE_B1_GOLDEN === "1") {
    it("regenerates the golden (opt-in only)", () => {
      writeFileSync(GOLDEN_PATH, JSON.stringify(build(), null, 1) + "\n");
    });
    return;
  }

  const golden: Record<string, Record<string, unknown>> = existsSync(GOLDEN_PATH)
    ? JSON.parse(readFileSync(GOLDEN_PATH, "utf8"))
    : {};

  it("the golden exists and every pinned recipe still exists", () => {
    expect(Object.keys(golden).length).toBeGreaterThan(0);
    const ids = new Set(RECIPES.map((r) => r.id));
    for (const id of Object.keys(golden)) expect(ids.has(id as never), `recipe ${id} removed`).toBe(true);
  });

  for (const recipe of RECIPES) {
    if (!golden[recipe.id]) continue;
    for (const scenario of SCENARIOS) {
      it(`${recipe.id} / ${scenario.name}: single-source behaviour is unchanged`, () => {
        expect(snapshotOf(recipe, scenario)).toEqual(golden[recipe.id][scenario.name]);
      });
    }
  }
});
