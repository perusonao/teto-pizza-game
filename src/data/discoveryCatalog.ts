/**
 * Progression 2.0 Phase 3-1 (Issue #192): the runtime discovery catalog -- the targets a
 * completed pizza can actually be matched against and written to the Dex.
 *
 * Only production recipes are here, because the Dex (and its save sanitizer) only knows
 * `RecipeId`s. Each target is derived from `RECIPES` itself, so the ingredient set can never
 * drift from what the game actually cooks; `discoveryCatalog.test.ts` checks it against the
 * Phase-2 JSON (`docs/design/data/TETO_PROGRESSION2_PHASE2_UNLOCK-MATRIX.json`):
 *
 * - 14 recipes are Phase-2 `shipped:<id>` targets (SHIPPED_KEEP, decisions A-01/A-02 option 1).
 * - `tonno-e-cipolla` is the PIZZA DB row that corroborates it (`tonno-e-cipolla-pizzadb`).
 *
 * The 86 other Phase-2 targets have no production recipe, Dex card or (mostly) ingredient yet,
 * so they are not runtime targets in this slice. The 85 blocked Phase-2 rows are never targets.
 * No shipped recipe requires a capability, so every target uses the default dimensions.
 */
import { resolveDoughKind } from "../logic/dough/doughKind";
import { DEFAULT_IDENTITY_DIMENSIONS, type IdentityDimensions } from "../logic/discovery/signature";
import { getIngredient, INGREDIENTS } from "./ingredients";
import type { RecipeDiscoveryTarget } from "../logic/discovery/matcher";
import {
  assertLateCatalogValid,
  LATE_DISCOVERY_TARGET_IDS,
  LATE_INGREDIENTS,
  LATE_LADDER_STEPS,
  LATE_RECIPES,
  lateCatalogEnabled,
} from "./lateCatalog";
import { RECIPES, type BaseRecipeId, type Recipe } from "./recipes";

/** Phase-2 target id for every production recipe. A `Record` so adding a recipe without a
 *  discovery identity is a type error. */
export const RECIPE_DISCOVERY_TARGET_IDS: Readonly<Record<BaseRecipeId, string>> = {
  margherita: "shipped:margherita",
  marinara: "shipped:marinara",
  "quattro-formaggi": "shipped:quattro-formaggi",
  genovese: "shipped:genovese",
  bismarck: "shipped:bismarck",
  funghi: "shipped:funghi",
  fugazza: "shipped:fugazza",
  salsiccia: "shipped:salsiccia",
  pepperoni: "shipped:pepperoni",
  napoletana: "shipped:napoletana",
  "tonno-e-cipolla": "tonno-e-cipolla-pizzadb",
  "pizza-bianca": "shipped:pizza-bianca",
  "breakfast-pizza": "shipped:breakfast-pizza",
  capricciosa: "shipped:capricciosa",
  "meat-lovers": "shipped:meat-lovers",
  // Progression 2.0 W1 I5b-3: PIZZA DB evidence ids from the W1 authoring matrix (#221 `evidenceId`,
  // read as reference; docs/reports/TETO_PROGRESS2_W1_I5B_FRESH-AUDIT.md §1).
  "melanzane-pizza": "melanzane-pizza-pizzadb-p13",
  "parmigiana-pizza": "parmigiana-pizza-pizzadb-p7",
  bambino: "bambino-pizzadb-p7",
  hawaiian: "hawaiian-pizzadb-row",
  "pizza-portuguesa": "pizza-portuguesa-pizzadb-p9",
  "pesto-tonno": "pesto-tonno-pizzadb-p12",
  "new-haven-apizza": "new-haven-apizza-pizzadb",
  "pesto-caprese": "pesto-caprese-pizzadb-p11",
  "pesto-patate": "pesto-patate-pizzadb-p12",
  "puttanesca-pizza": "puttanesca-pizza-pizzadb-p10",
  // Discovery 3.0 PR-4b-B: a production-only target (no Phase-2 row); distinct from `calabrese`.
  "brazilian-calabresa": "brazilian-calabresa",
  // Discovery 3.0 No.27: PIZZA DB evidence id from the 172 matrix (`pesto-pollo-pizzadb-p12`).
  "pesto-pollo": "pesto-pollo-pizzadb-p12",
  // Expansion Slice 1: PIZZA DB evidence id from the 172 matrix (`pesto-gamberi-pizzadb-p11`).
  "pesto-gamberi": "pesto-gamberi-pizzadb-p11",
  // Expansion Wave 2: PIZZA DB evidence ids from the 172 master evidence matrix.
  vongole: "vongole-pizzadb",
  "pesto-vegetariana": "pesto-vegetariana-pizzadb-p12",
  "ratatouille-pizza": "ratatouille-pizza-pizzadb-p13",
  // Expansion Slice 3: PIZZA DB evidence id from the 172 matrix (`pesto-trapanese-pizzadb-p11`).
  "pesto-trapanese": "pesto-trapanese-pizzadb-p11",
  // Expansion Batch 1: PIZZA DB evidence ids from the 172 matrix.
  "baba-ganoush-pizza": "baba-ganoush-pizza-pizzadb-p7",
  "prosciutto-funghi": "prosciutto-funghi-pizzadb-p11",
  "veggie-supreme-pizza": "veggie-supreme-pizza-pizzadb-p11",
  // Expansion Batch 2: PIZZA DB evidence ids from the 172 matrix.
  "vegan-cashew-cheese-pizza": "vegan-cashew-cheese-pizza-pizzadb-p1",
  "calabresa-argentina": "calabresa-argentina-pizzadb",
  "jamon-serrano-pizza": "jamon-serrano-pizza-pizzadb-p7",
  "rucola-e-grana": "rucola-e-grana-pizzadb-p13",
  "pesto-salmone": "pesto-salmone-pizzadb-p11",
  // Expansion Batch 3: PIZZA DB evidence ids from the 172 matrix.
  bacalhau: "bacalhau-pizzadb",
  "full-english-pizza": "full-english-pizza-pizzadb-p10",
  "palmito-pizza": "palmito-pizza-pizzadb-p7",
  "polish-kielbasa": "polish-kielbasa-pizzadb-p12",
  "porchetta-pizza": "porchetta-pizza-pizzadb-p12",
  "salsiccia-e-friarielli": "salsiccia-e-friarielli-pizzadb-p3",
  // Expansion Batch 4: PIZZA DB evidence ids from the 172 matrix.
  "brazilian-catupiry-corn-pizza": "brazilian-catupiry-corn-pizza-pizzadb-p10",
  "jalapeno-popper-pizza": "jalapeno-popper-pizza-pizzadb-p7",
  "pizza-feta-eliniki": "pizza-feta-eliniki-pizzadb-p9",
  "pizza-moscow": "pizza-moscow-pizzadb-p9",
  // Expansion Batch 5: PIZZA DB evidence ids from the 172 matrix.
  "pizza-bianca-ricotta": "bianca-pizzadb-row",
  "pizza-overload": "pizza-overload-pizzadb-p7",
  // Batch 6 PR-2: PIZZA DB evidence ids from the 172 matrix.
  "california-style-pizza": "california-style-pizza-pizzadb-p2",
  "spinach-artichoke-pizza": "spinach-artichoke-pizza-pizzadb-p4",
  // Batch 7a: PIZZA DB evidence ids from the 172 matrix.
  "eggplant-ricotta-pizza": "eggplant-ricotta-pizza-pizzadb-p5",
  "new-zealand-lamb-pizza": "new-zealand-lamb-pizza-pizzadb-p6",
  // Batch 8a: PIZZA DB evidence ids from the 172 matrix.
  "chilean-napolitana": "chilean-napolitana-pizzadb",
  "spanish-chorizo-pizza": "spanish-chorizo-pizza-pizzadb-p4",
  "frango-catupiry": "frango-catupiry-pizzadb-p10",
  // Batch 8b: PIZZA DB evidence id from the 172 matrix.
  "shirasu-pizza": "shirasu-pizza-pizzadb-p3",
  // New Sauces Phase A (#578): PIZZA DB evidence id from the 172 matrix.
  flammkuchen: "flammkuchen-pizzadb",
  // New Sauces Phase B-1 (#578): PIZZA DB evidence id from the 172 matrix.
  "sichuan-eggplant-pizza": "sichuan-eggplant-pizza",
  // Expansion Batch 10 PR-1: PIZZA DB evidence ids from the 172 matrix.
  "curry-pizza-japan": "curry-pizza-japan-pizzadb-p2",
  "rendang-pizza": "rendang-pizza-pizzadb-p14",
  currywurst: "currywurst-pizzadb",
  "tandoori-paneer-pizza": "tandoori-paneer-pizza-pizzadb-p5",
  "cuban-pizza": "cuban-pizza-pizzadb-p2",
  // B11 S1: PIZZA DB evidence ids from the 172 matrix (PROVISIONAL SPEC, original NOT confirmed).
  boscaiola: "boscaiola-pizzadb-p12",
  "porcini-pizza": "porcini-pizza-pizzadb-p13",
  pescatore: "pescatore-pizzadb-p11",
  // B12 (Issue #706): PIZZA DB evidence ids from the 172 matrix (PROVISIONAL SPEC, original NOT confirmed).
  "jamaican-jerk-chicken-pizza": "jamaican-jerk-chicken-pizza-pizzadb-p3",
  // Expansion Batch 12: PIZZA DB evidence ids from the 172 matrix (PROVISIONAL SPEC, original NOT confirmed).
  "supreme-pizza": "supreme-pizzadb",
  "pizza-alla-norma": "pizza-alla-norma-pizzadb-p9",
  // Expansion Batch 13 (#708): PIZZA DB evidence id from the 172 matrix (PROVISIONAL SPEC, original NOT confirmed).
  "potato-mayo-pizza": "potato-mayo-pizza-pizzadb-p3",
  // Expansion Batch 14: PIZZA DB evidence id from the 172 matrix (PROVISIONAL SPEC, original NOT confirmed).
  "moussaka-style-pizza": "moussaka-style-pizza-pizzadb-p13",
  "nigerian-suya-pizza": "nigerian-suya-pizza-pizzadb-p5",
  "ume-shiso-pizza": "ume-shiso-pizza-pizzadb-p14",
  "goulash-pizza": "goulash-pizza-pizzadb-p3",
  "baingan-bharta-pizza": "baingan-bharta-pizza-pizzadb-p6",
  "reina-pepiada-pizza": "venezuelan-reina-pepiada-pizzadb-p12",
  "pesto-burrata-pizza": "pesto-burrata-pizzadb-p12",
  "pizza-alla-crudaiola": "pizza-alla-crudaiola-pizzadb-p8",
  "pesto-noci-pizza": "pesto-noci-pizzadb-p12",
  "speck-e-brie": "speck-e-brie-pizzadb-p4",
  "buffalo-chicken": "buffalo-chicken-pizzadb",
  "apple-cinnamon-dessert": "apple-cinnamon-dessert-pizzadb",
  // Multi-Sauce S3 / Square Dough E-2 (#521): PIZZA DB evidence id from the 172 matrix.
  "grandma-pizza": "grandma-pizza-pizzadb",
  // TQ-1D: the first NO_SAUCE recipe (PIZZA DB evidence id from the 172 matrix).
  aussie: "aussie-pizzadb",
  "diavola-pizza": "diavola-pizza-pizzadb-p5",
  "frutti-di-mare": "frutti-di-mare-pizzadb-p11",
  "peruvian-aji-amarillo": "peruvian-aji-amarillo-pizzadb-p12",
  "south-african-boerewors": "south-african-boerewors-pizzadb-p14",
  "thai-chicken-pizza": "thai-chicken-pizza-pizzadb-p4",
  "peking-duck-pizza": "peking-duck-pizza",
  "buffalo-cauliflower-pizza": "buffalo-cauliflower-pizza-pizzadb-p6",
};

// FIN-E4 foundation: an enabled late catalog is checked once, here (the first module that sees recipes, ingredients and targets together).
// `RECIPES` / `INGREDIENTS` end with the late entries (./lateCatalog.ts `mergeLate`), so the ordinary part is everything before them. Disabled
// (Production): nothing runs.
if (lateCatalogEnabled()) {
  assertLateCatalogValid(
    true,
    {
      recipeIds: RECIPES.slice(0, RECIPES.length - LATE_RECIPES.length).map((r) => r.id),
      ingredientIds: INGREDIENTS.slice(0, INGREDIENTS.length - LATE_INGREDIENTS.length).map((i) => i.id),
      discoveryTargetIds: Object.values(RECIPE_DISCOVERY_TARGET_IDS),
    },
    { recipes: LATE_RECIPES, ingredients: LATE_INGREDIENTS, ladderSteps: LATE_LADDER_STEPS, discoveryTargetIds: LATE_DISCOVERY_TARGET_IDS },
  );
}

/** Ordinary recipes read their id from the table above; late recipes (./lateCatalog.ts) bring their own. */
function targetIdOf(recipeId: string): string {
  return (RECIPE_DISCOVERY_TARGET_IDS as Readonly<Record<string, string>>)[recipeId] ?? LATE_DISCOVERY_TARGET_IDS[recipeId];
}

/**
 * The identity a recipe's discovery target declares beyond its ingredients. Every ordinary recipe keeps `DEFAULT_IDENTITY_DIMENSIONS`
 * and no capability (the SAME object as before FIN-E4, so the catalog is unchanged). A recipe with `POST_BAKE` requirements (only
 * possible in the late catalog, ./lateCatalog.ts) declares them on the `late` axis and requires `LATE_ADDITION`, derived from the
 * recipe so the target can never disagree with the requirement it judges.
 */
export function discoveryIdentityOf(
  recipe: Pick<Recipe, "requiredIngredients"> & { readonly doughKind?: unknown; readonly panShape?: unknown },
): Pick<RecipeDiscoveryTarget, "identityDimensions" | "capabilities"> {
  const lateIds = [...new Set(recipe.requiredIngredients.filter((r) => r.applicationPhase === "POST_BAKE").map((r) => r.ingredientId))].sort();
  // Issue #941: a recipe whose requirement declares a `searTarget` requires that ingredient to be seared within its window
  // on the `prep` axis (`[["sear", searIds]]`), with no extra capability (the `prep` axis is OBSERVED, mirroring `pan`).
  const searIds = [...new Set(recipe.requiredIngredients.filter((r) => r.searTarget !== undefined).map((r) => r.ingredientId))].sort();
  // P3-a2 (#577): a recipe that fixes a non-standard dough kind declares it on the `dough` axis and requires `DOUGH_VARIANT`, the same way a late
  // requirement is declared on `late`. `resolveDoughKind` is the one reader (absent / unknown = standard), so every shipped recipe is unchanged.
  const dough = resolveDoughKind(recipe);
  // Square Dough E-2 (#521): a recipe whose own pan is square (`panShape: "square"`) declares the `pan: "tray"` identity (AC1: the recipe and its target travel together),
  // so it is discovered only when cooked on the tray; no capability (the `pan` axis is OBSERVED, F1).
  const tray = recipe.panShape === "square";
  if (lateIds.length === 0 && searIds.length === 0 && dough === "standard" && !tray) {
    return { identityDimensions: DEFAULT_IDENTITY_DIMENSIONS, capabilities: [] };
  }
  return {
    identityDimensions: {
      ...DEFAULT_IDENTITY_DIMENSIONS,
      ...(tray ? { pan: "tray" } : {}),
      ...(dough === "standard" ? {} : { dough }),
      ...(lateIds.length === 0 ? {} : { late: [["POST_BAKE", lateIds]] as IdentityDimensions["late"] }),
      ...(searIds.length === 0 ? {} : { prep: [["sear", searIds]] as IdentityDimensions["prep"] }),
    },
    capabilities: [...(dough === "standard" ? [] : ["DOUGH_VARIANT"]), ...(lateIds.length === 0 ? [] : ["LATE_ADDITION"])],
  };
}

export const RECIPE_DISCOVERY_CATALOG: readonly RecipeDiscoveryTarget[] = RECIPES.map((recipe) => {
  const { identityDimensions, capabilities } = discoveryIdentityOf(recipe);
  // Key order is the pre-FIN-E4 order (items, sauceBase, capabilities, identityDimensions, eligibility).
  return {
  targetId: targetIdOf(recipe.id),
  recipeId: recipe.id,
  items: [...new Set(recipe.requiredIngredients.map((r) => r.ingredientId))].sort(),
  sauceBase: [
    ...new Set(
      recipe.requiredIngredients
        .map((r) => r.ingredientId)
        .filter((id) => getIngredient(id)?.category === "sauce"),
    ),
  ].sort(),
  capabilities,
  identityDimensions,
  eligibility: { status: "ELIGIBLE" },
  };
});
