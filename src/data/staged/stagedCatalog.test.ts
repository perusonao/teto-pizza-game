import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { INGREDIENTS } from "../ingredients";
import { pinsaEnabled } from "../pinsaGate";
import { RECIPES } from "../recipes";
import {
  IN_FLIGHT_RECIPE_IDS,
  isBlocking,
  stagedDependencies,
  stagedDuplicateGate,
  validateStagedCatalog,
  type ShippedView,
} from "./stagedCatalog";
import { STAGED_INGREDIENTS } from "./testSupport/stagedIngredients";
import { STAGED_MECHANICS } from "./stagedMechanics";
import { STAGED_RECIPES } from "./testSupport/stagedRecipes";

const B21_SHIPPED_EVIDENCE_IDS = ["apple-cinnamon-dessert-pizzadb", "taco-pizza-pizzadb", "okonomiyaki-style-pizza-pizzadb-p1", "speck-e-brie-pizzadb-p4", "buffalo-chicken-pizzadb", "pizza-finocchi-salad-pizzadb-p8", "pizza-cavolo-carote-pizzadb-p8", "pizza-radicchio-noci-pizzadb-p8", "black-truffle-pizza-pizzadb-p14", "nutella-dessert-pizza-pizzadb-p6", "smore-dessert-pizza-pizzadb-p4", "diavola-pizza-pizzadb-p5", "frutti-di-mare-pizzadb-p11", "peruvian-aji-amarillo-pizzadb-p12", "south-african-boerewors-pizzadb-p14", "thai-chicken-pizza-pizzadb-p4", "peking-duck-pizza", "swedish-kebab-pizza-pizzadb-p4", "banh-mi-pizza-pizzadb-p6", "buffalo-cauliflower-pizza-pizzadb-p6", "mexican-elote-pizza-pizzadb-p13", "pizza-asparagi-limone-pizzadb-p8", "pizza-salad-pizzadb-p7"]; // B21 + Expansion Batch 22 + 23 + 23-b + 24 + 25 (#780)
const B21_SHIPPED_INGREDIENT_IDS = ["apple", "cheddar", "lettuce", "tortilla-chips", "okonomiyaki-sauce", "cabbage", "bonito-flakes", "fennel", "orange", "carrot", "red-cabbage", "sunflower-seeds", "radicchio", "truffle", "brie", "buffalo-sauce", "balsamic-vinegar", "banana", "chocolate", "powdered-sugar", "graham-cracker", "marshmallow", "nutella-spread", "aji-amarillo", "chutney", "cucumber", "peanut-sauce", "peking-duck", "spicy-salami", "squid", "sweet-bean-sauce", "cauliflower", "kebab-sauce", "daikon", "liver-pate", "lime", "asparagus", "yogurt-sauce"]; // Expansion Batch 25 (#780): + its seven new materials. B21 + Expansion Batch 22 + 23 + 23-b + 24 (#780); nutella-spread merged into the shipped chocolate (generator I-2), so it leaves the staged set with it
const SHIPPED: ShippedView = { recipes: RECIPES, ingredientIds: INGREDIENTS.map((i) => i.id) };
const PLAN = JSON.parse(
  readFileSync(join(__dirname, "..", "..", "..", "docs", "reports", "data", "TETO_FULL-EXPANSION-177_plan.json"), "utf8"),
) as { recipes: { evidenceId: string; inFlight: string | null }[]; ingredients: { id: string }[] };

describe("Staged Catalog — WS-R / WS-I registration (Issue #780)", () => {
  it("registers all 61 recipes: the 87 unshipped plan rows minus the 25 owned by in-flight / shipped work (177 = shipped + 87)", () => {
    expect(STAGED_RECIPES).toHaveLength(61); // (Expansion Batch 25, #780: the six T25 recipes shipped; was 67) (Expansion Batch 24, #780: the six T24-R1 recipes shipped; was 73) (Expansion Batch 23-b, #780: nutella-dessert-pizza and smore-dessert-pizza shipped; was 75)
    // The plan JSON is the frozen 2026-11-07 snapshot (3 in flight then); Expansion Batch 21 (#780) shipped two more of its rows (taco-pizza / okonomiyaki-style-pizza), so they leave the staged set too.
    const planned = PLAN.recipes.filter((r) => !r.inFlight && !B21_SHIPPED_EVIDENCE_IDS.includes(r.evidenceId)).map((r) => r.evidenceId).sort();
    expect(STAGED_RECIPES.map((r) => r.evidenceId).sort()).toEqual(planned);
    expect(PLAN.recipes.filter((r) => r.inFlight)).toHaveLength(3);
    // In-flight ids that have shipped (pesto-burrata-pizza / pizza-alla-crudaiola via PR #783, pesto-noci-pizza via Batch 20-A #790) are already inside RECIPES: count them once.
    const shippedIds = new Set(RECIPES.map((r) => r.id as string));
    const shippedInFlight = Object.keys(IN_FLIGHT_RECIPE_IDS).filter((id) => shippedIds.has(id));
    expect(shippedInFlight).toEqual(["pesto-burrata-pizza", "pizza-alla-crudaiola", "pesto-noci-pizza", "taco-pizza", "okonomiyaki-style-pizza", "speck-e-brie", "buffalo-chicken", "pizza-finocchi-salad", "pizza-cavolo-carote", "pizza-radicchio-noci", "black-truffle-pizza", "apple-cinnamon-dessert", "nutella-dessert-pizza", "smore-dessert-pizza", "diavola-pizza", "frutti-di-mare", "peruvian-aji-amarillo", "south-african-boerewors", "thai-chicken-pizza", "peking-duck-pizza", "buffalo-cauliflower-pizza", "swedish-kebab-pizza", "banh-mi-pizza", "mexican-elote-pizza", "pizza-asparagi-limone", "pizza-salad"]);
    expect(RECIPES.length + PLAN.recipes.length - shippedInFlight.length).toBe(pinsaEnabled() ? 177 : 176);
    expect(Object.keys(IN_FLIGHT_RECIPE_IDS).sort()).toEqual(["apple-cinnamon-dessert", "banh-mi-pizza", "black-truffle-pizza", "buffalo-cauliflower-pizza", "buffalo-chicken", "diavola-pizza", "frutti-di-mare", "mexican-elote-pizza", "nutella-dessert-pizza", "okonomiyaki-style-pizza", "peking-duck-pizza", "peruvian-aji-amarillo", "pesto-burrata-pizza", "pesto-noci-pizza", "pizza-alla-crudaiola", "pizza-asparagi-limone", "pizza-cavolo-carote", "pizza-finocchi-salad", "pizza-radicchio-noci", "pizza-salad", "smore-dessert-pizza", "south-african-boerewors", "speck-e-brie", "swedish-kebab-pizza", "taco-pizza", "thai-chicken-pizza"]);
  });

  it("registers all 32 ingredient candidates (the 73 minus burrata / honey / walnut, the six B21 materials, the ten B22 materials, the B23 apple, the five B23-b dessert materials and the nutella-spread merged into chocolate); provisional I-1 / I-2 only change their status", () => {
    expect(STAGED_INGREDIENTS).toHaveLength(32); // (Expansion Batch 25, #780: the seven T25 materials shipped; was 39) (Expansion Batch 24, #780: the eight T24-R1 materials shipped; was 47)
    const planned = PLAN.ingredients.map((i) => i.id).filter((i) => !["burrata", "honey", "walnut", ...B21_SHIPPED_INGREDIENT_IDS].includes(i)).sort();
    expect(STAGED_INGREDIENTS.map((i) => i.id).sort()).toEqual(planned);
    const byStatus = Object.fromEntries(["ACTIVE", "ALIASED_PROVISIONAL", "MERGED_PROVISIONAL"].map((s) => [s, STAGED_INGREDIENTS.filter((i) => i.status === s).map((i) => i.id)]));
    expect(byStatus).toMatchInlineSnapshot(`
      {
        "ACTIVE": [
          "blueberry",
          "brick-cheese",
          "caciocavallo",
          "celery",
          "cheese-curd",
          "chicken-tikka",
          "chicory",
          "condensed-milk",
          "cumin",
          "eel",
          "french-fries",
          "gravy-sauce",
          "halloumi",
          "kimchi",
          "kiwi",
          "melted-butter",
          "mentaiko",
          "mochi",
          "natto",
          "okra",
          "pecorino",
          "rock-salt",
          "sansho-pepper",
          "strawberry",
          "yakiniku-sauce",
          "zaatar",
        ],
        "ALIASED_PROVISIONAL": [
          "blue-cheese-dressing",
          "chili-powder",
          "cotija",
          "ground-beef",
          "salsa",
        ],
        "MERGED_PROVISIONAL": [
          "puntarelle",
        ],
      }
    `);
  });

  it("is structurally valid against the shipped catalog (ids, references, statuses, lanes)", () => {
    expect(validateStagedCatalog(SHIPPED)).toEqual([]);
  });

  it("every mechanic dependency is registered, and the registry matches the real production gates", () => {
    const keys = new Set(STAGED_MECHANICS.map((m) => m.key));
    for (const r of STAGED_RECIPES) for (const m of r.mechanics) expect(keys.has(m)).toBe(true);
    // GATED_OFF rows: the gate file's literal, read as TEXT (importing the fry gate would break #749's unwired-isolation guard).
    const GATE_FILES: Record<string, string> = { PREP: "prepExperienceGate.ts", FRY: "fryExperienceGate.ts" };
    const gated = STAGED_MECHANICS.filter((x) => x.state === "GATED_OFF").map((x) => x.key).sort();
    expect(gated).toEqual(Object.keys(GATE_FILES).sort());
    for (const key of gated) {
      const text = readFileSync(join(__dirname, "..", GATE_FILES[key]), "utf8");
      expect([key, text.match(/^export const [A-Z_]+_PRODUCTION = (true|false);$/m)?.[1]]).toEqual([key, "false"]);
    }
  });

  // The golden is measured on the Production catalog (Pinsa ON). The Pinsa rollback build (`npm run test:pinsa-off`) has one recipe fewer, so it skips this one.
  it.skipIf(!pinsaEnabled())("duplicate gate and dependency ledger (measured; changes must be reviewed)", async () => {
    const dup = stagedDuplicateGate(SHIPPED);
    const perRecipe = STAGED_RECIPES.map((r) => {
      const deps = stagedDependencies(r, dup[r.id], undefined, SHIPPED.ingredientIds);
      return { id: r.id, lane: r.lane, blocking: deps.filter(isBlocking).map((d) => `${d.kind}:${d.id}`), staged: deps.filter((d) => !isBlocking(d)).map((d) => d.id), dup: dup[r.id] };
    });
    const KINDS = ["IDENTICAL", "SUBSET", "SUPERSET", "ONE_DIFF", "JACCARD_GT_0_4"];
    const count = (pred: (k: string) => boolean) => perRecipe.reduce((n, r) => n + r.blocking.filter(pred).length, 0);
    const summary = {
      recipes: perRecipe.length,
      readyForPromotion: perRecipe.filter((r) => r.blocking.length === 0).map((r) => r.id),
      recipesWithBlockingDeps: perRecipe.filter((r) => r.blocking.length > 0).length,
      blockingDeps: perRecipe.reduce((n, r) => n + r.blocking.length, 0),
      byKind: Object.fromEntries(["OWNER_RULE", "MECHANIC", "INGREDIENT_IN_FLIGHT", "UNRESOLVED_TOKEN", "SAUCE_UNSPECIFIED", "DUPLICATE_GATE", "ID_SUFFIXED"].map((k) => [k, count((d) => d.startsWith(`${k}:`))])),
      recipesBlockedOnlyBy: Object.fromEntries(
        ["OWNER_RULE", "MECHANIC", "DUPLICATE_GATE"].map((k) => [k, perRecipe.filter((r) => r.blocking.length > 0 && r.blocking.every((d) => d.startsWith(`${k}:`))).length]),
      ),
      duplicateGate: {
        // recipe-level: how many staged recipes have at least one hit of the kind
        recipesVsShipped: Object.fromEntries(KINDS.map((k) => [k, perRecipe.filter((r) => r.dup.some((h) => !h.againstStaged && h.kind === k)).length])),
        recipesVsStaged: Object.fromEntries(KINDS.map((k) => [k, perRecipe.filter((r) => r.dup.some((h) => h.againstStaged && h.kind === k)).length])),
        recipesWithNoHit: perRecipe.filter((r) => r.dup.length === 0).length,
        recipesWithNoShippedHit: perRecipe.filter((r) => !r.dup.some((h) => !h.againstStaged)).length,
        hitsVsShipped: perRecipe.reduce((n, r) => n + r.dup.filter((h) => !h.againstStaged).length, 0),
      },
      stagedIngredientRefs: perRecipe.reduce((n, r) => n + r.staged.length, 0),
    };
    await expect(JSON.stringify({ summary, perRecipe }, null, 1) + "\n").toMatchFileSnapshot("./__golden__/stagedGate.json");
  });

  it("ignores inherited Object.prototype keys when checking in-flight maps and avoids NaN Jaccard on empty ingredient sets (#772)", () => {
    const protoRecipe = {
      ...STAGED_RECIPES[0],
      id: "constructor",
      lane: "R-A" as const,
      mechanics: [],
      inFlightIngredients: [],
      requiredIngredients: [{ ingredientId: "toString", minCount: 1 }],
      sauce: { status: "specified" as const, baseIngredientId: "toString", detail: "" },
    };
    const protoIng = {
      ...STAGED_INGREDIENTS[0],
      id: "valueOf",
      status: "ACTIVE" as const,
      category: "topping" as const,
      placement: "scatter" as const,
      family: "vegetable" as const,
      usedBy: [],
    };
    const problems = validateStagedCatalog({ recipes: [], ingredientIds: [] }, [protoRecipe], [protoIng]);
    expect(problems).not.toContain("staged recipe id is owned by in-flight work: constructor");
    expect(problems).not.toContain("staged ingredient is owned by in-flight work: valueOf");
    expect(problems).toContain("unknown ingredient toString in constructor");
    expect(problems).not.toContain("lane of constructor: R-A != R-B");

    const emptyA = { ...STAGED_RECIPES[0], id: "empty-a", requiredIngredients: [] };
    const emptyB = { ...STAGED_RECIPES[0], id: "empty-b", requiredIngredients: [] };
    const dup = stagedDuplicateGate({ recipes: [], ingredientIds: [] }, [emptyA, emptyB]);
    expect(dup["empty-a"]).toEqual([{ against: "empty-b", againstStaged: true, kind: "IDENTICAL", jaccard: 0 }]);
    expect(Number.isFinite(dup["empty-a"][0].jaccard)).toBe(true);
  });
});
