import type { DoughKind } from "../logic/dough/doughKind";
import type { DoughShapeTargetId } from "../logic/doughShapeTarget";
import type { PanShape } from "../logic/pan/panShape";
import type { PanProfileId } from "../logic/panProfile";
import { SAUSAGE_SEAR_WINDOW, type SearTarget } from "../logic/sear/searWindow";
import { LATE_RECIPES, lateCatalogEnabled, mergeLate } from "./lateCatalog";

export interface RecipeRequirement {
  ingredientId: string;
  minCount: number;
  /**
   * Cooking Steps 2.0 FINISH engine (Issue #294, OD-CS-3 = A): when `"POST_BAKE"`, this requirement is met by
   * pieces placed in the FINISH step after the bake. Absent = placed before the bake (every shipped recipe).
   * It lives on the recipe, never on the ingredient master, so no ingredient category or hint fact can reveal a
   * late addition. Inert in Production: no `RECIPES` entry sets it (pinned by test).
   */
  applicationPhase?: "POST_BAKE";
  /**
   * Cooking Sear (Issue #941): required sear window `[min, max)` (0..1) for this ingredient.
   * Lives on the recipe (never on the ingredient master) so only recipes that explicitly declare it require searing.
   * Scope for #941: `salsiccia`'s `sausage` only.
   */
  searTarget?: SearTarget;
}

export interface BakeTarget {
  start: number;
  end: number;
}

/**
 * Economy & Progression 1.0 EP1 (see docs/reports/TETO_ECONOMY-PROGRESSION-1_Fresh-Design.md
 * sec. 3.1 / docs/design/TETO_ECONOMY-PROGRESSION-1_MATRIX.md sec. 1): a recipe-level unlock
 * gate, orthogonal to `Ingredient.unlockCondition`/ownership (src/data/ingredients.ts,
 * src/state/inventory.ts). Both fields are AND'd together when both are present (a recipe
 * chained to a discovery threshold can still also require a score threshold, e.g.
 * quattro-formaggi). Absent on a recipe (only `margherita`) means always unlocked.
 */
export interface RecipeUnlockCondition {
  /** Unlocked once this recipe has been discovered (Dex `discovered: true`) at least once, at
   *  any quality -- an ★1 floor result still counts. */
  requiresRecipeId?: RecipeId;
  /** Additionally (AND, not OR) requires this much accumulated totalStars
   *  (src/logic/mastery.ts). */
  minTotalStars?: number;
}

export interface Recipe {
  id: RecipeId;
  nameJa: string;
  description: string;
  requiredIngredients: readonly RecipeRequirement[];
  bakeTarget: BakeTarget;
  /** Issue #38 E-P1: static per-recipe base for the Pitz reward formula
   *  (`recipeBaseReward x qualityMultiplier`, see ../logic/pitzReward.ts). Never persisted --
   *  authored data on `Recipe` itself, identical in shape to `Ingredient.pricePitz`. V1
   *  deliberately gives every recipe the same value (no difficulty-based differentiation without
   *  Human Feel evidence, per Issue #38's own Fresh Audit sec. 2). */
  baseRewardPitz: number;
  /** EP1: absent means always unlocked (margherita only). See `recipeUnlocked`
   *  (src/state/progression.ts), the sole reader of this field. */
  unlockCondition?: RecipeUnlockCondition;
  /** EP1 Pizza Select UX (Fresh Design sec. 9): when true, a LOCKED card for this recipe keeps
   *  the existing `？？？` mystery treatment (name hidden, only a progress hint shown) instead
   *  of revealing the recipe name. Absent/false is the default for every chain-unlocked recipe
   *  (#2-#6) -- only `fugazza` (#7, the deliberate "big reveal") sets this. */
  mysteryLock?: boolean;
  /** Discovery 3.0 OD-D3-17 O3: when `false`, discovering this recipe does NOT advance the W1
   *  progression ladder's count (see `countsTowardLadder`, the sole reader). Absent means the
   *  recipe counts -- every existing recipe omits the field. Never persisted. */
  ladderCredit?: false;
  /** Discovery 3.0 PR-4b-A (OD-D3 D-4): when `false`, Lunch Rush never draws this recipe into its
   *  order pool (see `participatesInLunchRush`, the sole reader). Absent means it participates --
   *  every existing recipe omits the field. Flipping it later is the only change needed to let a
   *  recipe in. Never persisted. */
  lunchRush?: false;
  /** Square-Pan Dough A (Issue #534, Epic #532): the pan this recipe's dough is shaped and baked in. Absent means
   *  `"round"` -- every existing recipe omits the field (`resolvePanShape`, ../logic/pan/panShape.ts, is the sole
   *  reader). Inert in Production: no `RECIPES` entry sets it (pinned by test); the first user is `grandma-pizza`
   *  (#521, after D and F). Never persisted. */
  panShape?: PanShape;
  /** PAN_PROFILE P2-1: optional authoring metadata only. Production runtime does not read this field. */
  panProfileId?: PanProfileId;
  /** PAN_PROFILE P2-1: optional authoring metadata, validated independently from the pan profile. */
  doughShapeTargetId?: DoughShapeTargetId;
  /** Dough Kind P1 (Issue #577, Epic: 生地の種類): the dough kind this recipe is made with. Absent means `"standard"` -- every
   *  existing recipe omits the field (`resolveDoughKind`, ../logic/dough/doughKind.ts, is the sole reader). Independent of
   *  `panShape`. Inert in Production: no `RECIPES` entry sets it (pinned by test); the first user is `pinsa-romana` (P3, HOLD). Never persisted. */
  doughKind?: DoughKind;
}

/** `as const` on the whole array (not per-id) keeps every id a string literal
 *  automatically, so RecipeId always reflects RECIPES with no hand-maintained
 *  id list and no per-entry annotation to remember when adding a recipe. */
/** The ordinary (pre-bake) recipes. Append-only; late-addition recipes live in ./lateCatalog.ts and join `RECIPES` only when it is enabled. */
const BASE_RECIPES = [
  {
    id: "margherita",
    nameJa: "マルゲリータ",
    description:
      "トマトソース・モッツァレラ・バジルだけで作る、いちばんシンプルで奥が深いピザ。",
    requiredIngredients: [
      { ingredientId: "tomato-sauce", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 3 },
      { ingredientId: "basil", minCount: 2 },
    ],
    bakeTarget: { start: 50, end: 90 },
    baseRewardPitz: 100,
    // Start recipe -- no unlockCondition, always unlocked (Economy & Progression 1.0 EP1).
  },
  {
    id: "marinara",
    nameJa: "マリナーラ",
    description:
      "トマトソースとにんにく、オレガノだけ。チーズを使わない、ナポリ生まれの下町ピザ。",
    requiredIngredients: [
      { ingredientId: "tomato-sauce", minCount: 1 },
      { ingredientId: "garlic", minCount: 3 },
      { ingredientId: "oregano", minCount: 2 },
    ],
    bakeTarget: { start: 35, end: 75 },
    baseRewardPitz: 100,
    unlockCondition: { requiresRecipeId: "funghi" },
  },
  {
    id: "quattro-formaggi",
    nameJa: "クアトロ フォルマッジ",
    description:
      "モッツァレラ・ゴルゴンゾーラ・パルミジャーノ・フォンティーナ、4種のチーズが溶け合う濃厚な一枚。",
    requiredIngredients: [
      { ingredientId: "olive-oil", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "gorgonzola", minCount: 2 },
      { ingredientId: "parmigiano", minCount: 2 },
      { ingredientId: "fontina", minCount: 2 },
    ],
    bakeTarget: { start: 55, end: 95 },
    baseRewardPitz: 100,
    unlockCondition: { requiresRecipeId: "genovese", minTotalStars: 8 },
  },
  {
    id: "genovese",
    nameJa: "ジェノベーゼ",
    description:
      "バジル香る緑のジェノベーゼソースに、モッツァレラとチェリートマトを合わせた、彩り鮮やかな一枚。",
    requiredIngredients: [
      { ingredientId: "pesto", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "cherry-tomato", minCount: 3 },
    ],
    bakeTarget: { start: 40, end: 80 },
    baseRewardPitz: 100,
    unlockCondition: { requiresRecipeId: "bismarck" },
  },
  {
    id: "bismarck",
    nameJa: "ビスマルク",
    description:
      "トマトソースとモッツァレラの上に卵をのせて焼き上げる、まんなかがとろ〜り輝くピザ。",
    requiredIngredients: [
      { ingredientId: "tomato-sauce", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 3 },
      { ingredientId: "egg", minCount: 1 },
    ],
    bakeTarget: { start: 45, end: 85 },
    baseRewardPitz: 100,
    unlockCondition: { requiresRecipeId: "marinara" },
  },
  {
    id: "funghi",
    nameJa: "フンギ",
    description:
      "トマトソースとモッツァレラに、香り豊かなマッシュルームをたっぷりのせたきのこ好きのための一枚。",
    requiredIngredients: [
      { ingredientId: "tomato-sauce", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "mushroom", minCount: 3 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    unlockCondition: { requiresRecipeId: "margherita" },
  },
  /**
   * Phase 3C-6's first Recipe #7 (see docs/design/PIZZA_GAME_PROGRESSION_SSOT.md section 12).
   * Fugazza is a real Argentine onion pizza (dough brushed with olive oil, no tomato sauce or
   * cheese, piled with onion and oregano) -- chosen to match a real-world pizza per PIZZA DB's
   * canonical data, replacing an earlier salami/salami-pizza draft. Recipe #7 in the Chapter 1
   * unlock chain (Economy & Progression 1.0 EP1) -- availability is now the two-axis AND of
   * `recipeUnlocked` (this `unlockCondition`) and `onion` being OWNED
   * (src/state/progression.ts's `isRecipeAvailable`). Keeps the mystery (`？？？`) Pizza Select
   * treatment as the one deliberate "big reveal" of Chapter 1 (`mysteryLock`).
   */
  {
    id: "fugazza",
    nameJa: "フガッサ",
    description:
      "オリーブオイルを塗った生地に、たまねぎとオレガノをたっぷりのせて焼き上げる、アルゼンチン生まれの香ばしい一枚。",
    requiredIngredients: [
      { ingredientId: "olive-oil", minCount: 1 },
      { ingredientId: "onion", minCount: 4 },
      { ingredientId: "oregano", minCount: 1 },
    ],
    bakeTarget: { start: 53, end: 93 },
    baseRewardPitz: 100,
    unlockCondition: { requiresRecipeId: "quattro-formaggi", minTotalStars: 12 },
    mysteryLock: true,
  },
  /**
   * Recipe Expansion Batch 1A (see docs/reports/TETO_RECIPE-EXPANSION_BATCH-1A_Implementation-Result.md):
   * the first 4 recipes drawn from the Fresh Recipe Master Catalog's own analysis-derived
   * "Batch 1" (docs/reports/TETO_RECIPE-MASTER-CATALOG_160_Fresh-Analysis.md section 11) --
   * `id`/`nameJa`/`requiredIngredients`' ingredient ids/`bakeTarget` are taken verbatim from
   * `data/recipes/pizza_master_catalog.json` (the catalog's own ground-truth entries for
   * `salsiccia`/`pepperoni`/`napoletana`/`tonno-e-cipolla`, all `implementationClass: "B"` --
   * new ingredient data only, zero new mechanic, both existing `spread`/`scatter`). Each
   * `minCount` is a Batch 1A-original decision (the catalog's own 53-entry foundation does not
   * fix production `minCount` for any candidate) sized to match the existing recipes' own
   * scatter density (2-4 per topping) -- see the Result Report's minCount-rationale section.
   * `unlockCondition`/chain order is likewise a Batch 1A-original, explicitly *provisional*
   * extension of the existing #2-#7 chain (no canonical post-フガッサ order exists anywhere in
   * this repo) -- see the Result Report's own "Batch 1A暫定progression" section for the full
   * rationale; none sets `mysteryLock` (フガッサ's "big reveal" stays a one-off, not a new
   * default). `baseRewardPitz: 100` matches every other recipe (Issue #38 V1: no
   * difficulty-based reward differentiation without Human Feel evidence).
   */
  {
    id: "salsiccia",
    nameJa: "サルシッチャ",
    description:
      "トマトソースとモッツァレラの上に、ゴロッとした自家製ソーセージをのせて焼き上げる、食べ応えたっぷりの一枚。",
    requiredIngredients: [
      { ingredientId: "tomato-sauce", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "sausage", minCount: 3, searTarget: SAUSAGE_SEAR_WINDOW },
    ],
    bakeTarget: { start: 52, end: 92 },
    baseRewardPitz: 100,
    unlockCondition: { requiresRecipeId: "fugazza", minTotalStars: 15 },
  },
  {
    id: "pepperoni",
    nameJa: "ペパロニ",
    description:
      "トマトソースとモッツァレラに、ピリッと香ばしいペパロニをたっぷりのせた、みんな大好き定番ピザ。",
    requiredIngredients: [
      { ingredientId: "tomato-sauce", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "pepperoni", minCount: 4 },
    ],
    bakeTarget: { start: 50, end: 90 },
    baseRewardPitz: 100,
    unlockCondition: { requiresRecipeId: "salsiccia", minTotalStars: 18 },
  },
  {
    id: "napoletana",
    nameJa: "ナポリ",
    description:
      "トマトソースとモッツァレラに、塩気のきいたアンチョビとオレガノを効かせた、ナポリ生まれの本格派ピザ。",
    requiredIngredients: [
      { ingredientId: "tomato-sauce", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "anchovy", minCount: 3 },
      { ingredientId: "oregano", minCount: 1 },
    ],
    bakeTarget: { start: 38, end: 78 },
    baseRewardPitz: 100,
    unlockCondition: { requiresRecipeId: "pepperoni", minTotalStars: 21 },
  },
  {
    id: "tonno-e-cipolla",
    nameJa: "トンノ・エ・チポッラ",
    description:
      "トマトソースとモッツァレラに、ツナとたまねぎを合わせた、さっぱり食べられる魚介のピザ。",
    requiredIngredients: [
      { ingredientId: "tomato-sauce", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "onion", minCount: 2 },
      { ingredientId: "tuna", minCount: 3 },
    ],
    bakeTarget: { start: 45, end: 85 },
    baseRewardPitz: 100,
    unlockCondition: { requiresRecipeId: "napoletana", minTotalStars: 24 },
  },
  /**
   * Recipe Expansion Batch 1B-A (see docs/reports/TETO_RECIPE-EXPANSION_BATCH-1B-A_Result.md,
   * and the read-only design audit docs/reports/TETO_RECIPE-EXPANSION_BATCH-1B_Fresh-Design.md
   * section 18's "Batch 1B-A" slice): the first 2 recipes drawn from the Fresh Recipe Master
   * Catalog's Batch 1B candidate pool -- `id`/`nameJa`/`requiredIngredients`' ingredient ids/
   * `sauce` are taken verbatim from `data/recipes/pizza_master_catalog.json` (both
   * `implementationClass: "B"` -- new ingredient data only, zero new mechanic, both existing
   * `spread`/`scatter`). Each `minCount`/`bakeTarget` is a Batch 1B-A-original decision (the
   * catalog's own entries do not fix production values for either field), sized to match the
   * existing recipes' own scatter density and bake-target span conventions. `unlockCondition`/
   * chain order originally continued the same provisional +4 minTotalStars step Batch 1A's own
   * chain established (16 -> 20 -> 24 -> 28 -> 32 -> 36); Progression Tuning 1 (see
   * docs/reports/TETO_PROGRESSION-TUNING-1_Result.md) retuned this to a flat +3 step (15 -> 18
   * -> 21 -> 24 -> 27 -> 30) to fix a compounding totalStars shortfall the +4 step created for a
   * player whose Dex BEST never exceeds ★3 -- see that report for the full analysis. Neither sets
   * `mysteryLock` (フガッサ's "big reveal" stays a one-off). `baseRewardPitz: 100` matches every
   * other recipe (Issue #38 V1: no difficulty-based reward differentiation without Human Feel
   * evidence).
   *
   * `pizza-bianca` deliberately has no tomato-sauce requirement -- its sauce ingredient is
   * `olive-oil`, exactly like the already-shipped `fugazza` (see that recipe's own comment
   * above), which already proves the Completion Gate's sauce check (../logic/completionGate.ts's
   * `checkSauceQuantity`) reads `getReferencePizza(recipe.id).sauce.ingredientId` generically --
   * no "every recipe needs paintable tomato sauce" architecture exists in this codebase to work
   * around.
   */
  {
    id: "pizza-bianca",
    nameJa: "ピッツァ・ビアンカ",
    description:
      "トマトソースを使わない、オリーブオイルとローズマリーだけのシンプルな白いピザ。ローマ生まれの飾らない一枚。",
    requiredIngredients: [
      { ingredientId: "olive-oil", minCount: 1 },
      { ingredientId: "rosemary", minCount: 3 },
    ],
    bakeTarget: { start: 40, end: 80 },
    baseRewardPitz: 100,
    unlockCondition: { requiresRecipeId: "tonno-e-cipolla", minTotalStars: 27 },
  },
  {
    id: "breakfast-pizza",
    nameJa: "ブレックファストピザ",
    description:
      "トマトソースとモッツァレラの上に、たまごとベーコンをのせて焼き上げる、朝食にもぴったりの一枚。",
    requiredIngredients: [
      { ingredientId: "tomato-sauce", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "egg", minCount: 1 },
      { ingredientId: "bacon", minCount: 3 },
    ],
    bakeTarget: { start: 46, end: 86 },
    baseRewardPitz: 100,
    unlockCondition: { requiresRecipeId: "pizza-bianca", minTotalStars: 30 },
  },
  /**
   * Recipe Expansion Batch 1B-B (see docs/reports/TETO_RECIPE-EXPANSION_BATCH-1B-B_Result.md,
   * and the read-only design audit docs/reports/TETO_RECIPE-EXPANSION_BATCH-1B_Fresh-Design.md's
   * own "Batch 1B-B" slice, on branch claude/batch-1b-design-audit-92elmc, not merged to main):
   * the 3rd recipe drawn from the Fresh Recipe Master Catalog's Batch 1B candidate pool -- `id`/
   * `nameJa`/`requiredIngredients`' ingredient ids/`sauce`/`bakeTarget` are taken verbatim from
   * `data/recipes/pizza_master_catalog.json`'s own `capricciosa` entry (`implementationClass:
   * "B"` -- new ingredient data only, zero new mechanic, existing `spread`/`scatter`; that
   * entry's own `bakeProfile` was already a fixed `{58, 78}` at audit time, unlike
   * pizza-bianca/breakfast-pizza's own null `bakeProfile` in Batch 1B-A, so this task reuses it
   * verbatim rather than authoring a new value). `minCount` starts from the Fresh Design
   * audit's own proposed composition (tomato-sauce x1, mozzarella x2, mushroom x2, oregano x1,
   * ham x2, black-olive x3) but rebalances ham/black-olive down to x1/x2 -- exactly 6
   * ingredients, at `MAX_INGREDIENT_PALETTE_SLOTS` (../data/ingredients.ts) so the Ingredient
   * Tray needs no scroll, AND exactly 8 total non-sauce pieces (2+2+1+1+2), the existing
   * ceiling `PIECE_RING_POSITIONS` (../logic/pizzaReferenceLayout.ts) already supports without
   * collision (quattro-formaggi already reaches this same 8-piece ceiling) -- the audit's own
   * un-rebalanced 10-piece proposal would silently wrap and collide in that shared 8-slot ring
   * (src/data/playerReference.ts's per-recipe layout, reused by PizzaThumbnail's card preview
   * for every recipe), which this task avoids touching rather than growing to fit one recipe.
   * `unlockCondition`/chain order originally continued the same provisional +4 minTotalStars step
   * Batch 1A's own chain established (16 -> 20 -> 24 -> 28 -> 32 -> 36 -> 40); Progression Tuning
   * 1 (see docs/reports/TETO_PROGRESSION-TUNING-1_Result.md) retuned this to a flat +3 step
   * (15 -> 18 -> 21 -> 24 -> 27 -> 30 -> 33). No `mysteryLock`
   * (フガッサ's "big reveal" stays a one-off). `baseRewardPitz: 100` matches every other recipe
   * (Issue #38 V1: no difficulty-based reward differentiation without Human Feel evidence).
   */
  {
    id: "capricciosa",
    nameJa: "カプリチョーザ",
    description:
      "トマトソースとモッツァレラに、マッシュルーム・ハム・ブラックオリーブをのせた、具だくさんの一枚。",
    requiredIngredients: [
      { ingredientId: "tomato-sauce", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "mushroom", minCount: 2 },
      { ingredientId: "oregano", minCount: 1 },
      { ingredientId: "ham", minCount: 1 },
      { ingredientId: "black-olive", minCount: 2 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    unlockCondition: { requiresRecipeId: "breakfast-pizza", minTotalStars: 33 },
  },
  /**
   * Recipe Expansion Batch 1B-C (see docs/reports/TETO_RECIPE-EXPANSION_BATCH-1B-C_Result.md):
   * the 4th recipe drawn from the Fresh Recipe Master Catalog's Batch 1B candidate pool --
   * `id`/`nameJa`/`requiredIngredients`' ingredient ids are taken verbatim from
   * `data/recipes/pizza_master_catalog.json`'s own `meat-lovers` entry (`implementationClass:
   * "B"` -- zero new ingredient data, zero new mechanic; every one of bacon/ham/mozzarella/
   * pepperoni/sausage/tomato-sauce already shipped in an earlier batch). `bakeProfile` was null
   * in the catalog (like pizza-bianca/breakfast-pizza before it), so `bakeTarget` is a Batch
   * 1B-C-original decision matching the existing tomato-sauce recipes' own span convention.
   * `minCount` (mozzarella x2, bacon x2, ham x1, pepperoni x1, sausage x2) is sized to exactly
   * 8 total non-sauce pieces across 5 ingredient types -- the same `PIECE_RING_POSITIONS`
   * shared 8-slot ceiling (../logic/pizzaReferenceLayout.ts) capricciosa already reaches, this
   * task's own reference-capacity gate re-confirmed safe for this composition (see the Result
   * Report's Section 2 audit) before authoring this entry. `unlockCondition`/chain order
   * originally continued the same provisional +4 minTotalStars step Batch 1A's own chain
   * established (16 -> 20 -> 24 -> 28 -> 32 -> 36 -> 40 -> 44); Progression Tuning 1 (see
   * docs/reports/TETO_PROGRESSION-TUNING-1_Result.md) retuned this to a flat +3 step (15 -> 18
   * -> 21 -> 24 -> 27 -> 30 -> 33 -> 36) to fix a compounding totalStars shortfall the +4 step
   * created for a player whose Dex BEST never exceeds ★3 -- see that report for the full
   * analysis. No `mysteryLock` (フガッサ's "big reveal" stays a one-off). `baseRewardPitz: 100`
   * matches every other recipe (Issue #38 V1: no
   * difficulty-based reward differentiation without Human Feel evidence).
   *
   * `supreme`, the catalog's other Batch 1B-C candidate, is deliberately NOT added here: it has
   * 7 non-sauce ingredient types (mozzarella/bell-pepper/black-olive/mushroom/onion/pepperoni/
   * sausage), so even a minimum minCount of 1 per type already uses 7 of the shared ring's 8
   * slots, leaving room for only one ingredient to ever exceed a single visible piece --
   * thinner than every other production recipe's 2-4-piece scatter density (capricciosa's own
   * 5-type/8-piece composition is the previous ceiling). Growing `PIECE_RING_POSITIONS` itself
   * to fit one recipe is exactly the "大規模reference redesign" this task's own gate forbids
   * doing unilaterally, so Supreme is deferred rather than shipped as an unnaturally thin
   * "one of everything" pizza -- see the Result Report's Section 2/Final Verdict for the full
   * capacity audit.
   */
  {
    id: "meat-lovers",
    nameJa: "ミートラヴァーズ",
    description:
      "トマトソースとモッツァレラに、ベーコン・ハム・ペパロニ・ソーセージをたっぷりのせた、お肉好きにはたまらない一枚。",
    requiredIngredients: [
      { ingredientId: "tomato-sauce", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "bacon", minCount: 2 },
      { ingredientId: "ham", minCount: 1 },
      { ingredientId: "pepperoni", minCount: 1 },
      { ingredientId: "sausage", minCount: 2 },
    ],
    bakeTarget: { start: 50, end: 90 },
    baseRewardPitz: 100,
    unlockCondition: { requiresRecipeId: "capricciosa", minTotalStars: 36 },
  },
  /**
   * Progression 2.0 W1 I5b-3 (docs/reports/TETO_PROGRESS2_W1_I5B_FRESH-AUDIT.md §1): the 10 W1
   * recipes. nameJa / description / requiredIngredients / bakeTarget are the #221 authored values
   * approved by REC-01..03 (commit 35bc937): Hawaiian's bake target is the catalog's 60-80 and New
   * Haven's description drops 「アメリカ・」. Quantities keep the authored counts (Parmigiana 9 /
   * Portuguesa 10 / Puttanesca 9 non-sauce pieces; RT-01 Candidate B lays them out).
   *
   * OD-I5B-2: no `unlockCondition` -- no star gate and no EP1 recipe chain. W1 progression is the
   * Discovery Ladder: a discovery unlocks materials, the Shop sells them, Free Cooking discovers the
   * next pizza. Ordered by the ladder step that makes each one makeable. `baseRewardPitz: 100`
   * matches every recipe (Issue #38 V1).
   */
  {
    id: "melanzane-pizza",
    nameJa: "メランザーネピザ",
    description:
      "トマトソースにナス、モッツァレラ、バジルを合わせた、素朴で香り豊かな南イタリア風ピザ。",
    requiredIngredients: [
      { ingredientId: "tomato-sauce", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "eggplant", minCount: 3 },
      { ingredientId: "basil", minCount: 2 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
  },
  {
    id: "parmigiana-pizza",
    nameJa: "パルミジャーナピザ",
    description:
      "トマトソースにナス、モッツァレラ、パルミジャーノ、バジルを合わせた南イタリア風の一枚。",
    requiredIngredients: [
      { ingredientId: "tomato-sauce", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "eggplant", minCount: 3 },
      { ingredientId: "parmigiano", minCount: 2 },
      { ingredientId: "basil", minCount: 2 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
  },
  {
    id: "bambino",
    nameJa: "バンビーノ",
    description:
      "トマトソースにハム、コーン、モッツァレラをのせた、やさしい甘みで親しみやすい一枚。",
    requiredIngredients: [
      { ingredientId: "tomato-sauce", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "ham", minCount: 2 },
      { ingredientId: "corn", minCount: 3 },
    ],
    bakeTarget: { start: 46, end: 86 },
    baseRewardPitz: 100,
  },
  {
    id: "hawaiian",
    nameJa: "ハワイアンピザ",
    description:
      "トマトソースにハムとパイナップル、モッツァレラを合わせた、甘みと塩気のバランスが楽しい一枚。",
    requiredIngredients: [
      { ingredientId: "tomato-sauce", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "ham", minCount: 2 },
      { ingredientId: "pineapple", minCount: 3 },
    ],
    bakeTarget: { start: 50, end: 90 },
    baseRewardPitz: 100,
  },
  {
    id: "pizza-portuguesa",
    nameJa: "ピッツァ・ポルトゲーザ",
    description:
      "トマトソースにハム、卵、たまねぎ、ブラックオリーブ、モッツァレラを重ねたブラジル定番の一枚。",
    requiredIngredients: [
      { ingredientId: "tomato-sauce", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "ham", minCount: 3 },
      { ingredientId: "egg", minCount: 1 },
      { ingredientId: "onion", minCount: 2 },
      { ingredientId: "black-olive", minCount: 2 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
  },
  {
    id: "pesto-tonno",
    nameJa: "ペストトンノピザ",
    description:
      "香り高いジェノベーゼソースに、ツナ、ブラックオリーブ、たまねぎを合わせた爽やかな一枚。",
    requiredIngredients: [
      { ingredientId: "pesto", minCount: 1 },
      { ingredientId: "tuna", minCount: 3 },
      { ingredientId: "black-olive", minCount: 2 },
      { ingredientId: "onion", minCount: 2 },
    ],
    bakeTarget: { start: 40, end: 80 },
    baseRewardPitz: 100,
  },
  {
    id: "new-haven-apizza",
    nameJa: "ニューヘイブンアピッツァ",
    description:
      "オリーブオイルを塗った生地に、あさり、にんにく、パルミジャーノをのせて香ばしく焼き上げたニューヘイブン風の一枚。",
    requiredIngredients: [
      { ingredientId: "olive-oil", minCount: 1 },
      { ingredientId: "parmigiano", minCount: 2 },
      { ingredientId: "clam", minCount: 3 },
      { ingredientId: "garlic", minCount: 2 },
    ],
    bakeTarget: { start: 52, end: 92 },
    baseRewardPitz: 100,
  },
  {
    id: "pesto-caprese",
    nameJa: "ペストカプレーゼピザ",
    description:
      "ジェノベーゼソースにトマト、モッツァレラ、バジルを重ねた、カプレーゼ仕立ての爽やかな一枚。",
    requiredIngredients: [
      { ingredientId: "pesto", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "fresh-tomato", minCount: 3 },
      { ingredientId: "basil", minCount: 2 },
    ],
    bakeTarget: { start: 40, end: 80 },
    baseRewardPitz: 100,
  },
  {
    id: "pesto-patate",
    nameJa: "ペストパターテピザ",
    description:
      "ジェノベーゼソースにじゃがいも、ベーコン、モッツァレラを合わせた、ほくほくと香ばしい一枚。",
    requiredIngredients: [
      { ingredientId: "pesto", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "potato", minCount: 3 },
      { ingredientId: "bacon", minCount: 2 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
  },
  {
    id: "puttanesca-pizza",
    nameJa: "プッタネスカ",
    description:
      "トマトソースにアンチョビ、ブラックオリーブ、ケッパー、にんにくを効かせた、塩味と香りの強い一枚。",
    requiredIngredients: [
      { ingredientId: "tomato-sauce", minCount: 1 },
      { ingredientId: "anchovy", minCount: 3 },
      { ingredientId: "black-olive", minCount: 2 },
      { ingredientId: "capers", minCount: 2 },
      { ingredientId: "garlic", minCount: 2 },
    ],
    bakeTarget: { start: 40, end: 80 },
    baseRewardPitz: 100,
  },
  {
    id: "brazilian-calabresa",
    nameJa: "ブラジリアン・カラブレーザ",
    description:
      "トマトソースにソーセージ、たまねぎ、ブラックオリーブ、オレガノをのせた、ブラジル風の一枚。",
    // Discovery 3.0 PR-4b-B: the first production recipe that makes DISCOVERY pool > 1 (with
    // pizza-portuguesa at the onion step). Counts / bake window are GAMEPLAY CALIBRATION (Owner
    // D-6), not source authority. No cheese: the source's ingredient list has none. The olive is
    // `black-olive` (source "olive", confidence likely_alias). Not the master-catalog `calabrese`.
    requiredIngredients: [
      { ingredientId: "tomato-sauce", minCount: 1 },
      { ingredientId: "sausage", minCount: 3 },
      { ingredientId: "onion", minCount: 2 },
      { ingredientId: "black-olive", minCount: 2 },
      { ingredientId: "oregano", minCount: 1 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    ladderCredit: false,
    lunchRush: false,
  },
  {
    id: "pesto-pollo",
    nameJa: "ペストポッロピザ",
    description:
      "ジェノベーゼソースにチキン、トマト、モッツァレラをのせた、香ばしくてコクのある一枚。",
    // Discovery 3.0 No.27. SOURCE AUTHORITY (PIZZA DB p12 `pesto-pollo-pizzadb-p12`, 172 matrix):
    // name ペストポッロピザ, sauce base pesto (family-derived バジル), ingredients チキン / トマト /
    // モッツァレラ (= chicken / fresh-tomato / mozzarella). GAMEPLAY CALIBRATION (not source):
    // the counts and bake window mirror the sibling pesto-caprese (same pesto + mozzarella +
    // fresh-tomato skeleton: mozzarella x2, 50-70) with chicken x3 as the key topping (the usual
    // meat count, cf. salsiccia/calabresa sausage x3); 7 non-sauce pieces <= the 8-slot ring.
    // Ladder-credited (absent `ladderCredit` = counts, unlike calabresa); `lunchRush: false` keeps it
    // out of the Lunch Rush pool (Owner decision).
    requiredIngredients: [
      { ingredientId: "pesto", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "fresh-tomato", minCount: 2 },
      { ingredientId: "chicken", minCount: 3 },
    ],
    bakeTarget: { start: 40, end: 80 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "pesto-gamberi",
    nameJa: "ペストガンベリピザ",
    description: "ジェノベーゼソースにエビ、トマト、にんにくをのせた、香り立つ魚介の一枚。",
    // Expansion Slice 1 (Owner-approved). SOURCE AUTHORITY (PIZZA DB p11 `pesto-gamberi-pizzadb-p11`,
    // 172 matrix): sauce base pesto, ingredients エビ / トマト / にんにく (= shrimp / fresh-tomato /
    // garlic), no cheese. GAMEPLAY CALIBRATION (not source): counts pesto 1 / fresh-tomato 2 /
    // garlic 2 / shrimp 3, bake 50-70; 7 non-sauce pieces (2 + 2 + 3) <= the 8-slot ring.
    // Ladder-credited; `lunchRush: false` keeps it out of the Lunch Rush pool.
    requiredIngredients: [
      { ingredientId: "pesto", minCount: 1 },
      { ingredientId: "fresh-tomato", minCount: 2 },
      { ingredientId: "garlic", minCount: 2 },
      { ingredientId: "shrimp", minCount: 3 },
    ],
    bakeTarget: { start: 40, end: 80 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "vongole",
    nameJa: "ヴォンゴレピザ",
    description: "オリーブオイルを塗った生地に、あさりとにんにく、パセリをのせた、磯の香りのシンプルな一枚。",
    // Expansion Wave 2 (Chapter 3 No.13, Owner-approved). GAMEPLAY CALIBRATION (not source
    // authority): counts olive-oil 1 / clam 3 / garlic 2 / parsley 2, bake 62-82; no cheese;
    // 7 non-sauce pieces (3 + 2 + 2) <= the 8-slot ring. The olive-oil sauce slot is vongole's
    // own existing sauce-slot mapping (PAINT_TEMPORARY, like pizza-bianca), NOT a general
    // "no-sauce family = olive-oil sauce" rule; TQ-1D / NO_SAUCE authority is untouched.
    // Ladder-credited; `lunchRush: false` keeps it out of the Lunch Rush pool.
    requiredIngredients: [
      { ingredientId: "olive-oil", minCount: 1 },
      { ingredientId: "clam", minCount: 3 },
      { ingredientId: "garlic", minCount: 2 },
      { ingredientId: "parsley", minCount: 2 },
    ],
    bakeTarget: { start: 52, end: 92 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "pesto-vegetariana",
    nameJa: "ペストベジタリアーナピザ",
    description: "ジェノベーゼソースにナス、ズッキーニ、パプリカ、モッツァレラを合わせた、香り豊かな野菜の一枚。",
    // Expansion Wave 2 (Chapter 3 No.14). GAMEPLAY CALIBRATION: pesto 1 / mozzarella 2 /
    // eggplant 2 / zucchini 2 / bell-pepper 2, bake 50-70; 8 non-sauce pieces fill the 8-slot ring.
    requiredIngredients: [
      { ingredientId: "pesto", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "eggplant", minCount: 2 },
      { ingredientId: "zucchini", minCount: 2 },
      { ingredientId: "bell-pepper", minCount: 2 },
    ],
    bakeTarget: { start: 40, end: 80 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "ratatouille-pizza",
    nameJa: "ラタトゥイユピザ",
    description: "トマトソースにナス、ズッキーニ、パプリカ、オレガノをのせた、プロヴァンス風の彩り野菜の一枚。",
    // Expansion Wave 2 (Chapter 3 No.15). GAMEPLAY CALIBRATION: tomato-sauce 1 / eggplant 2 /
    // zucchini 2 / bell-pepper 2 / oregano 1, bake 58-78; no cheese; 7 non-sauce pieces.
    // Becomes makeable at ladder step 28 together with pesto-vegetariana (intended Branching Discovery).
    requiredIngredients: [
      { ingredientId: "tomato-sauce", minCount: 1 },
      { ingredientId: "eggplant", minCount: 2 },
      { ingredientId: "zucchini", minCount: 2 },
      { ingredientId: "bell-pepper", minCount: 2 },
      { ingredientId: "oregano", minCount: 1 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "aussie",
    nameJa: "オージーピザ",
    description: "モッツァレラにベーコン、卵、玉ねぎをのせた、ボリュームたっぷりの一枚。",
    // TQ-1D (Cooking Techniques 1.0, OD-TQ-18): the first NO_SAUCE recipe. SOURCE AUTHORITY (PIZZA DB
    // `aussie-pizzadb`, 172 matrix): ingredients bacon / egg / mozzarella / onion, no sauce. GAMEPLAY
    // CALIBRATION (not source): counts mozzarella 2 / bacon 2 / egg 1 / onion 2, bake 50-70; 7 pieces
    // <= the 8-slot ring. It requires no sauce, so its Technique `no-sauce` is derived from that;
    // nothing here names the absence. `ladderCredit: false` (it never advances the ladder),
    // `lunchRush: false` (outside the Lunch Rush pool), standard 6-slice CUT (Issue #1103), permanently key-free (Hint).
    requiredIngredients: [
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "bacon", minCount: 2 },
      { ingredientId: "egg", minCount: 1 },
      { ingredientId: "onion", minCount: 2 },
    ],
    bakeTarget: { start: 40, end: 80 },
    baseRewardPitz: 100,
    ladderCredit: false,
    lunchRush: false,
  },
  {
    id: "pesto-trapanese",
    nameJa: "ペストトラパネーゼピザ",
    description: "ジェノベーゼソースにトマト、にんにく、アーモンドをのせた、香ばしいシチリア風の一枚。",
    // Expansion Slice 3 (Chapter 3). SOURCE AUTHORITY (PIZZA DB p11 `pesto-trapanese-pizzadb-p11`, 172
    // matrix): sauce base pesto, ingredients アーモンド / トマト / にんにく (= almond / fresh-tomato /
    // garlic), no cheese. GAMEPLAY CALIBRATION (not source): counts pesto 1 / fresh-tomato 2 / garlic 2 /
    // almond 3, bake 50-70 (the pesto-gamberi precedent); 7 non-sauce pieces (2 + 2 + 3) <= the 8-slot ring.
    // Ladder-credited; `lunchRush: false` keeps it out of the Lunch Rush pool.
    requiredIngredients: [
      { ingredientId: "pesto", minCount: 1 },
      { ingredientId: "fresh-tomato", minCount: 2 },
      { ingredientId: "garlic", minCount: 2 },
      { ingredientId: "almond", minCount: 3 },
    ],
    bakeTarget: { start: 40, end: 80 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "baba-ganoush-pizza",
    nameJa: "ババガヌーシュピザ",
    description: "オリーブオイルを塗った生地に、ナスとパセリ、松の実をのせた、香ばしい中東風の一枚。",
    // Expansion Batch 1 (Chapter 3). SOURCE AUTHORITY (PIZZA DB p7 `baba-ganoush-pizza-pizzadb-p7`, 172
    // matrix): sauce base olive-oil, ingredients eggplant / parsley / pine-nuts, no cheese. GAMEPLAY
    // CALIBRATION (not source): counts olive-oil 1 / eggplant 2 / parsley 2 / pine-nuts 3, bake 62-82 (the
    // vongole olive-oil precedent); 7 non-sauce pieces (2 + 2 + 3) <= the 8-slot ring. The olive-oil sauce slot
    // is this recipe's own existing sauce-slot mapping (PAINT_TEMPORARY, like vongole), NOT a NO_SAUCE Technique.
    // Ladder-credited; `lunchRush: false` keeps it out of the Lunch Rush pool.
    requiredIngredients: [
      { ingredientId: "olive-oil", minCount: 1 },
      { ingredientId: "eggplant", minCount: 2 },
      { ingredientId: "parsley", minCount: 2 },
      { ingredientId: "pine-nuts", minCount: 3 },
    ],
    bakeTarget: { start: 52, end: 92 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "prosciutto-funghi",
    nameJa: "プロシュットフンギ",
    description: "トマトソースとモッツァレラに、マッシュルームと生ハムをのせた、塩気とうま味の一枚。",
    // Expansion Batch 1 (Chapter 3). SOURCE AUTHORITY (PIZZA DB p11 `prosciutto-funghi-pizzadb-p11`, 172
    // matrix): tomato-sauce / mozzarella / mushroom / prosciutto-crudo. GAMEPLAY CALIBRATION (not source):
    // counts tomato-sauce 1 / mozzarella 2 / mushroom 2 / prosciutto-crudo 3, bake 58-78; 7 non-sauce pieces
    // (2 + 2 + 3) <= the 8-slot ring. Ladder-credited; `lunchRush: false`.
    requiredIngredients: [
      { ingredientId: "tomato-sauce", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "mushroom", minCount: 2 },
      { ingredientId: "prosciutto-crudo", minCount: 3 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "veggie-supreme-pizza",
    nameJa: "ベジースプリームピザ",
    description: "トマトソースとモッツァレラに、オリーブ、トマト、マッシュルーム、玉ねぎ、ピーマンをのせた野菜たっぷりの一枚。",
    // Expansion Batch 1 (Chapter 3). SOURCE AUTHORITY (PIZZA DB p11 `veggie-supreme-pizza-pizzadb-p11`, 172
    // matrix): tomato-sauce / mozzarella / black-olive / fresh-tomato / mushroom / onion / green-pepper.
    // GAMEPLAY CALIBRATION (not source): counts tomato-sauce 1 / mozzarella 2 / black-olive 1 / fresh-tomato 1
    // / mushroom 1 / onion 1 / green-pepper 2, bake 50-70; 8 non-sauce pieces fill the 8-slot ring.
    // `green-pepper` is its own ingredient, never `bell-pepper`. Ladder-credited; `lunchRush: false`.
    requiredIngredients: [
      { ingredientId: "tomato-sauce", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "black-olive", minCount: 1 },
      { ingredientId: "fresh-tomato", minCount: 1 },
      { ingredientId: "mushroom", minCount: 1 },
      { ingredientId: "onion", minCount: 1 },
      { ingredientId: "green-pepper", minCount: 2 },
    ],
    bakeTarget: { start: 40, end: 80 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "jamon-serrano-pizza",
    nameJa: "ハモンセラーノピザ",
    description: "トマトソースとモッツァレラに、生ハムとルッコラをのせた、塩気と苦みのさっぱりした一枚。",
    // Expansion Batch 2 (Chapter 4). SOURCE AUTHORITY (PIZZA DB `jamon-serrano-pizza-pizzadb-p7`, 172 matrix): tomato-sauce / mozzarella / prosciutto-crudo / arugula (the matrix's tomato-sauce is family-derived; the thin-dough note is not a mechanic here).
    // GAMEPLAY CALIBRATION (not source): counts tomato-sauce 1 / mozzarella 2 / prosciutto-crudo 3 / arugula 2, bake 58-78; 7 non-sauce pieces <= the 8-slot ring.
    // Ladder-credited; `lunchRush: false` keeps it out of the Lunch Rush pool.
    requiredIngredients: [
      { ingredientId: "tomato-sauce", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "prosciutto-crudo", minCount: 3 },
      { ingredientId: "arugula", minCount: 2 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "calabresa-argentina",
    nameJa: "カラブレサ・アルヘンティーナ",
    description: "トマトソースとモッツァレラに、サラミとブラックオリーブ、オレガノをのせた、アルゼンチン風の一枚。",
    // Expansion Batch 2 (Chapter 4). SOURCE AUTHORITY (PIZZA DB `calabresa-argentina-pizzadb`, 172 matrix): tomato-sauce / mozzarella / salami / black-olive / oregano (naming cluster NC-4 with brazilian-calabresa: composition differs, sausage-onion vs salami-olive).
    // GAMEPLAY CALIBRATION (not source): counts tomato-sauce 1 / mozzarella 2 / salami 3 / black-olive 1 / oregano 1, bake 58-78; 7 non-sauce pieces <= the 8-slot ring.
    // Ladder-credited; `lunchRush: false` keeps it out of the Lunch Rush pool.
    requiredIngredients: [
      { ingredientId: "tomato-sauce", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "salami", minCount: 3 },
      { ingredientId: "black-olive", minCount: 1 },
      { ingredientId: "oregano", minCount: 1 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "rucola-e-grana",
    nameJa: "ルーコラ・エ・グラナ",
    description: "トマトソースに生ハム、ルッコラとグラナ・パダーノをのせた、香りのよい一枚。",
    // Expansion Batch 2 (Chapter 4). SOURCE AUTHORITY (PIZZA DB `rucola-e-grana-pizzadb-p13`, 172 matrix): tomato-sauce / prosciutto-crudo / arugula / grana-padano (the matrix's tomato-sauce is family-derived; no mozzarella, so it never matches jamon-serrano-pizza).
    // GAMEPLAY CALIBRATION (not source): counts tomato-sauce 1 / prosciutto-crudo 3 / arugula 2 / grana-padano 2, bake 58-78; 7 non-sauce pieces <= the 8-slot ring.
    // Ladder-credited; `lunchRush: false` keeps it out of the Lunch Rush pool.
    requiredIngredients: [
      { ingredientId: "tomato-sauce", minCount: 1 },
      { ingredientId: "prosciutto-crudo", minCount: 3 },
      { ingredientId: "arugula", minCount: 2 },
      { ingredientId: "grana-padano", minCount: 2 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "vegan-cashew-cheese-pizza",
    nameJa: "ヴィーガンカシューチーズピザ",
    description: "トマトソースにカシューチーズ、パプリカとズッキーニをのせた、乳製品を使わない野菜たっぷりの一枚。",
    // Expansion Batch 2 (Chapter 4). SOURCE AUTHORITY (PIZZA DB `vegan-cashew-cheese-pizza-pizzadb-p1`, 172 matrix): tomato-sauce / cashew-cheese / bell-pepper / zucchini (the matrix's tomato-sauce is family-derived).
    // GAMEPLAY CALIBRATION (not source): counts tomato-sauce 1 / cashew-cheese 2 / bell-pepper 2 / zucchini 2, bake 58-78; 6 non-sauce pieces <= the 8-slot ring.
    // Ladder-credited; `lunchRush: false` keeps it out of the Lunch Rush pool.
    requiredIngredients: [
      { ingredientId: "tomato-sauce", minCount: 1 },
      { ingredientId: "cashew-cheese", minCount: 2 },
      { ingredientId: "bell-pepper", minCount: 2 },
      { ingredientId: "zucchini", minCount: 2 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "pesto-salmone",
    nameJa: "ペストサーモン",
    description: "ペストにサーモンとクリームチーズ、レモンをのせた、爽やかな一枚。",
    // Expansion Batch 2 (Chapter 4). SOURCE AUTHORITY (PIZZA DB `pesto-salmone-pizzadb-p11`, 172 matrix): pesto / salmon / cream-cheese / lemon (the matrix's pesto is family-derived).
    // GAMEPLAY CALIBRATION (not source): counts pesto 1 / salmon 3 / cream-cheese 2 / lemon 2, bake 58-78; 7 non-sauce pieces <= the 8-slot ring.
    // Ladder-credited; `lunchRush: false` keeps it out of the Lunch Rush pool.
    requiredIngredients: [
      { ingredientId: "pesto", minCount: 1 },
      { ingredientId: "salmon", minCount: 3 },
      { ingredientId: "cream-cheese", minCount: 2 },
      { ingredientId: "lemon", minCount: 2 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "bacalhau",
    nameJa: "バカリャウピザ",
    description: "モッツァレラに、塩ダラと玉ねぎ、ブラックオリーブをのせた、ポルトガル風の一枚。",
    // Expansion Batch 3 (Chapter 4). SOURCE AUTHORITY (PIZZA DB `bacalhau-pizzadb`, 172 matrix): mozzarella / onion / black-olive / salt-cod, no sauce (cheese base). NO_SAUCE (the
    // existing TQ-1D mechanic: no sauce ingredient, so no SAUCE step; nothing here names the absence). GAMEPLAY CALIBRATION
    // (not source): counts mozzarella 2 / onion 2 / black-olive 1 / salt-cod 2, bake 56-76; 7 pieces <= the 8-slot ring.
    // Ladder-credited; `lunchRush: false` keeps it out of the Lunch Rush pool; no CUT; permanently key-free (Hint).
    requiredIngredients: [
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "onion", minCount: 2 },
      { ingredientId: "black-olive", minCount: 1 },
      { ingredientId: "salt-cod", minCount: 2 },
    ],
    bakeTarget: { start: 46, end: 86 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "full-english-pizza",
    nameJa: "フルイングリッシュピザ",
    description: "モッツァレラに、ベーコン、卵、ソーセージ、ベイクドビーンズをのせた、イギリスの朝ごはん風の一枚。",
    // Expansion Batch 3 (Chapter 4). SOURCE AUTHORITY (PIZZA DB `full-english-pizza-pizzadb-p10`, 172 matrix): mozzarella / bacon / egg / sausage / baked-beans, no sauce (cheese base). NO_SAUCE (the
    // existing TQ-1D mechanic: no sauce ingredient, so no SAUCE step; nothing here names the absence). GAMEPLAY CALIBRATION
    // (not source): counts mozzarella 2 / bacon 1 / egg 1 / sausage 2 / baked-beans 2, bake 60-80; 8 pieces <= the 8-slot ring.
    // Ladder-credited; `lunchRush: false` keeps it out of the Lunch Rush pool; no CUT; permanently key-free (Hint).
    requiredIngredients: [
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "bacon", minCount: 1 },
      { ingredientId: "egg", minCount: 1 },
      { ingredientId: "sausage", minCount: 2 },
      { ingredientId: "baked-beans", minCount: 2 },
    ],
    bakeTarget: { start: 50, end: 90 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "palmito-pizza",
    nameJa: "パルミットピザ",
    description: "モッツァレラに、ヤシの芽のパルミットとブラックオリーブをのせた、ブラジル風の一枚。",
    // Expansion Batch 3 (Chapter 4). SOURCE AUTHORITY (PIZZA DB `palmito-pizza-pizzadb-p7`, 172 matrix): mozzarella / black-olive / palm-heart, no sauce (cheese base). NO_SAUCE (the
    // existing TQ-1D mechanic: no sauce ingredient, so no SAUCE step; nothing here names the absence). GAMEPLAY CALIBRATION
    // (not source): counts mozzarella 2 / black-olive 2 / palm-heart 3, bake 54-74; 7 pieces <= the 8-slot ring.
    // Ladder-credited; `lunchRush: false` keeps it out of the Lunch Rush pool; no CUT; permanently key-free (Hint).
    requiredIngredients: [
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "black-olive", minCount: 2 },
      { ingredientId: "palm-heart", minCount: 3 },
    ],
    bakeTarget: { start: 44, end: 84 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "polish-kielbasa",
    nameJa: "ポーリッシュ・キエルバサピザ",
    description: "モッツァレラに、ソーセージと玉ねぎ、ザワークラウトをのせた、ポーランド風の一枚。",
    // Expansion Batch 3 (Chapter 4). SOURCE AUTHORITY (PIZZA DB `polish-kielbasa-pizzadb-p12`, 172 matrix): mozzarella / sausage / onion / sauerkraut, no sauce (cheese base). NO_SAUCE (the
    // existing TQ-1D mechanic: no sauce ingredient, so no SAUCE step; nothing here names the absence). GAMEPLAY CALIBRATION
    // (not source): counts mozzarella 2 / sausage 2 / onion 1 / sauerkraut 2, bake 56-76; 7 pieces <= the 8-slot ring.
    // Ladder-credited; `lunchRush: false` keeps it out of the Lunch Rush pool; no CUT; permanently key-free (Hint).
    requiredIngredients: [
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "sausage", minCount: 2 },
      { ingredientId: "onion", minCount: 1 },
      { ingredientId: "sauerkraut", minCount: 2 },
    ],
    bakeTarget: { start: 46, end: 86 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "porchetta-pizza",
    nameJa: "ポルケッタピザ",
    description: "モッツァレラに、豚肉とローズマリーをのせた、香り高い一枚。",
    // Expansion Batch 3 (Chapter 4). SOURCE AUTHORITY (PIZZA DB `porchetta-pizza-pizzadb-p12`, 172 matrix): mozzarella / pork / rosemary, no sauce (cheese base). NO_SAUCE (the
    // existing TQ-1D mechanic: no sauce ingredient, so no SAUCE step; nothing here names the absence). GAMEPLAY CALIBRATION
    // (not source): counts mozzarella 2 / pork 3 / rosemary 2, bake 58-78; 7 pieces <= the 8-slot ring.
    // Ladder-credited; `lunchRush: false` keeps it out of the Lunch Rush pool; no CUT; permanently key-free (Hint).
    requiredIngredients: [
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "pork", minCount: 3 },
      { ingredientId: "rosemary", minCount: 2 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "salsiccia-e-friarielli",
    nameJa: "サルシッチャ・エ・フリアリエッリ",
    description: "モッツァレラに、ソーセージとフリアリエッリをのせた、ナポリ風のほろ苦い一枚。",
    // Expansion Batch 3 (Chapter 4). SOURCE AUTHORITY (PIZZA DB `salsiccia-e-friarielli-pizzadb-p3`, 172 matrix): mozzarella / sausage / friarielli, no sauce (cheese base). NO_SAUCE (the
    // existing TQ-1D mechanic: no sauce ingredient, so no SAUCE step; nothing here names the absence). GAMEPLAY CALIBRATION
    // (not source): counts mozzarella 2 / sausage 3 / friarielli 2, bake 58-78; 7 pieces <= the 8-slot ring.
    // Ladder-credited; `lunchRush: false` keeps it out of the Lunch Rush pool; no CUT; permanently key-free (Hint).
    requiredIngredients: [
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "sausage", minCount: 3 },
      { ingredientId: "friarielli", minCount: 2 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "brazilian-catupiry-corn-pizza",
    nameJa: "ブラジリアン・カトゥピリ・コーンピザ",
    description: "モッツァレラに、カトゥピリとコーンをのせた、とろりとやさしいブラジル風の一枚。",
    // Expansion Batch 4 (Chapter 4). SOURCE AUTHORITY (PIZZA DB `brazilian-catupiry-corn-pizzadb-p10`, 172 matrix): mozzarella / catupiry / corn, no sauce (cheese base). NO_SAUCE (the existing TQ-1D mechanic: no sauce ingredient, so no SAUCE step; nothing here names the absence). GAMEPLAY CALIBRATION
    // (not source): counts mozzarella 2 / catupiry 3 / corn 2, bake 56-76; 7 non-sauce pieces <= the 8-slot ring.
    // Ladder-credited; `lunchRush: false` keeps it out of the Lunch Rush pool; no CUT; permanently key-free (Hint).
    requiredIngredients: [
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "catupiry", minCount: 3 },
      { ingredientId: "corn", minCount: 2 },
    ],
    bakeTarget: { start: 46, end: 86 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "jalapeno-popper-pizza",
    nameJa: "ハラペーニョ・ポッパーピザ",
    description: "モッツァレラとクリームチーズに、ベーコンとハラペーニョをのせた、ピリッと香ばしい一枚。",
    // Expansion Batch 4 (Chapter 4). SOURCE AUTHORITY (PIZZA DB `jalapeno-popper-pizza-pizzadb-p7`, 172 matrix): mozzarella / cream-cheese / bacon / jalapeno, no sauce (cheese base). NO_SAUCE (the existing TQ-1D mechanic: no sauce ingredient, so no SAUCE step; nothing here names the absence). GAMEPLAY CALIBRATION
    // (not source): counts mozzarella 2 / cream-cheese 1 / bacon 2 / jalapeno 2, bake 54-74; 7 non-sauce pieces <= the 8-slot ring.
    // Ladder-credited; `lunchRush: false` keeps it out of the Lunch Rush pool; no CUT; permanently key-free (Hint).
    requiredIngredients: [
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "cream-cheese", minCount: 1 },
      { ingredientId: "bacon", minCount: 2 },
      { ingredientId: "jalapeno", minCount: 2 },
    ],
    bakeTarget: { start: 44, end: 84 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "pizza-feta-eliniki",
    nameJa: "ピッツァ・フェタ・エッリニキ",
    description: "オリーブオイルを塗った生地に、フェタとトマト、ブラックオリーブ、オレガノをのせた、ギリシャ風の一枚。",
    // Expansion Batch 4 (Chapter 4). SOURCE AUTHORITY (PIZZA DB `pizza-feta-eliniki-pizzadb-p9`, 172 matrix): olive-oil / feta / black-olive / fresh-tomato / oregano (no mozzarella). NOT NO_SAUCE: the olive-oil sauce slot is its own existing mapping (PAINT_TEMPORARY, like pizza-bianca / vongole), not a general rule. GAMEPLAY CALIBRATION
    // (not source): counts olive-oil 1 / feta 3 / black-olive 1 / fresh-tomato 2 / oregano 1, bake 58-78; 7 non-sauce pieces <= the 8-slot ring.
    // Ladder-credited; `lunchRush: false` keeps it out of the Lunch Rush pool; no CUT; permanently key-free (Hint).
    requiredIngredients: [
      { ingredientId: "olive-oil", minCount: 1 },
      { ingredientId: "feta", minCount: 3 },
      { ingredientId: "black-olive", minCount: 1 },
      { ingredientId: "fresh-tomato", minCount: 2 },
      { ingredientId: "oregano", minCount: 1 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "pizza-moscow",
    nameJa: "ピッツァ・モスクワ",
    description: "モッツァレラに、イワシとツナ、サーモン、玉ねぎをのせた、魚介たっぷりの一枚。",
    // Expansion Batch 4 (Chapter 4). SOURCE AUTHORITY (PIZZA DB `pizza-moscow-pizzadb-p9`, 172 matrix): mozzarella / onion / salmon / sardine / tuna, no sauce (cheese base). NO_SAUCE (the existing TQ-1D mechanic: no sauce ingredient, so no SAUCE step; nothing here names the absence). GAMEPLAY CALIBRATION
    // (not source): counts mozzarella 2 / onion 1 / salmon 1 / sardine 2 / tuna 2, bake 60-80; 8 non-sauce pieces <= the 8-slot ring.
    // Ladder-credited; `lunchRush: false` keeps it out of the Lunch Rush pool; no CUT; permanently key-free (Hint).
    requiredIngredients: [
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "onion", minCount: 1 },
      { ingredientId: "salmon", minCount: 1 },
      { ingredientId: "sardine", minCount: 2 },
      { ingredientId: "tuna", minCount: 2 },
    ],
    bakeTarget: { start: 50, end: 90 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "pizza-bianca-ricotta",
    nameJa: "ピッツァ・ビアンカ・リコッタ",
    description: "オリーブオイルを塗った生地に、モッツァレラとリコッタ、ローズマリーをのせた、やさしい白いピザ。",
    // Expansion Batch 5 (Chapter 4). SOURCE AUTHORITY (PIZZA DB `bianca-pizzadb-row`, 172 matrix): mozzarella / ricotta / olive-oil / rosemary. A distinct third "Bianca" (never merged with pizza-bianca / ricotta-bianca; Owner-confirmed id and name). Sauce slot: olive-oil, PAINT_TEMPORARY (the
    // existing mapping, like pizza-bianca / vongole / pizza-feta-eliniki). GAMEPLAY CALIBRATION (not source): counts olive-oil 1 / mozzarella 2 / ricotta 3 / rosemary 2, bake 54-74; 7 non-sauce pieces <= the 8-slot ring.
    // Ladder-credited (step 48, key material ricotta); `lunchRush: false` keeps it out of the Lunch Rush pool; no CUT; permanently key-free (Hint). Reserve (Rule W) = rosemary.
    requiredIngredients: [
      { ingredientId: "olive-oil", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "ricotta", minCount: 3 },
      { ingredientId: "rosemary", minCount: 2 },
    ],
    bakeTarget: { start: 44, end: 84 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "pizza-overload",
    nameJa: "ピザオーバーロード",
    description: "トマトソースに、ハム・ベーコン・ホットドッグ、パイナップルをのせた、具だくさんすぎる一枚。",
    // Expansion Batch 5 (Chapter 4). SOURCE AUTHORITY (PIZZA DB `pizza-overload-pizzadb-p7`, 172 matrix): tomato-sauce (family-derived) / mozzarella / pineapple / ham / bacon / hot-dog. hot-dog is an independent topping (Owner: family meat, glyph 🍢). GAMEPLAY CALIBRATION
    // (not source): counts tomato-sauce 1 / mozzarella 2 / pineapple 2 / ham 1 / bacon 1 / hot-dog 2, bake 58-78; 8 non-sauce pieces = the 8-slot ring. The key (hot-dog) is last and the Rule W reserve is bacon (meat family).
    // Ladder-credited (step 49, key material hot-dog); `lunchRush: false` keeps it out of the Lunch Rush pool; no CUT; permanently key-free (Hint).
    requiredIngredients: [
      { ingredientId: "tomato-sauce", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "pineapple", minCount: 2 },
      { ingredientId: "ham", minCount: 1 },
      { ingredientId: "bacon", minCount: 1 },
      { ingredientId: "hot-dog", minCount: 2 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "california-style-pizza",
    nameJa: "カリフォルニアスタイルピザ",
    description: "ヤギのチーズにトマト、ルッコラ、アボカドをのせた、さっぱり軽やかな一枚。",
    // Batch 6 PR-2 (Chapter 4; Issue #420). SOURCE AUTHORITY (PIZZA DB `california-style-pizza-pizzadb-p2`, 172 matrix): goat-cheese / fresh-tomato / arugula / avocado, cheese base, no spread sauce. NO_SAUCE (the existing TQ-1D mechanic: no sauce ingredient, so no SAUCE step). GAMEPLAY CALIBRATION
    // (not source): counts goat-cheese 2 / fresh-tomato 2 / arugula 2 / avocado 2, bake 56-76; 8 non-sauce pieces = the 8-slot ring.
    // Ladder-credited (step 50, key material avocado; goat-cheese is star-gated at 120 so this recipe needs both); `lunchRush: false` keeps it out of the Lunch Rush pool; no CUT; permanently key-free (Hint).
    requiredIngredients: [
      { ingredientId: "goat-cheese", minCount: 2 },
      { ingredientId: "fresh-tomato", minCount: 2 },
      { ingredientId: "arugula", minCount: 2 },
      { ingredientId: "avocado", minCount: 2 },
    ],
    bakeTarget: { start: 46, end: 86 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "spinach-artichoke-pizza",
    nameJa: "スピナッチアーティチョークピザ",
    description: "クリームチーズとモッツァレラ、パルミジャーノに、ほうれん草とアーティチョークをのせた、濃厚な一枚。",
    // Batch 6 PR-2 (Chapter 4; Issue #420). SOURCE AUTHORITY (PIZZA DB `spinach-artichoke-pizza-pizzadb-p4`, 172 matrix): mozzarella / cream-cheese / parmigiano / spinach / artichoke, cheese base, no spread sauce. NO_SAUCE (the existing TQ-1D mechanic). GAMEPLAY CALIBRATION
    // (not source): counts mozzarella 2 / cream-cheese 1 / parmigiano 1 / spinach 2 / artichoke 2, bake 54-74; 8 non-sauce pieces = the 8-slot ring.
    // Ladder-credited (step 51, key material artichoke; spinach is star-gated at 130 so this recipe needs both); `lunchRush: false` keeps it out of the Lunch Rush pool; no CUT; permanently key-free (Hint).
    requiredIngredients: [
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "cream-cheese", minCount: 1 },
      { ingredientId: "parmigiano", minCount: 1 },
      { ingredientId: "spinach", minCount: 2 },
      { ingredientId: "artichoke", minCount: 2 },
    ],
    bakeTarget: { start: 44, end: 84 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "eggplant-ricotta-pizza",
    nameJa: "ナスとリコッタのピザ",
    description: "オリーブオイルを塗った生地に、リコッタとナス、ミントをのせた、さっぱりやさしい一枚。",
    // Batch 7a (Chapter 4). SOURCE AUTHORITY (PIZZA DB `eggplant-ricotta-pizza-pizzadb-p5`, 172 matrix): eggplant / ricotta / olive-oil / mint, cheese base (the olive-oil is the only spread layer). Sauce slot: olive-oil, PAINT_TEMPORARY (the
    // existing mapping, like pizza-bianca-ricotta / pizza-feta-eliniki). GAMEPLAY CALIBRATION (not source): counts olive-oil 1 / ricotta 3 / eggplant 3 / mint 2, bake 54-74; 8 non-sauce pieces = the 8-slot ring.
    // Ladder-credited (step 52, key material mint); `lunchRush: false` keeps it out of the Lunch Rush pool; no CUT; permanently key-free (Hint). The key (mint) is last.
    requiredIngredients: [
      { ingredientId: "olive-oil", minCount: 1 },
      { ingredientId: "ricotta", minCount: 3 },
      { ingredientId: "eggplant", minCount: 3 },
      { ingredientId: "mint", minCount: 2 },
    ],
    bakeTarget: { start: 44, end: 84 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "new-zealand-lamb-pizza",
    nameJa: "ニュージーランドラムピザ",
    description: "モッツァレラにラムとさつまいも、ローズマリーをのせた、香り豊かでほっくりした一枚。",
    // Batch 7a (Chapter 4). SOURCE AUTHORITY (PIZZA DB `new-zealand-lamb-pizza-pizzadb-p6`, 172 matrix): lamb / mozzarella / rosemary / sweet-potato, cheese base, no spread sauce. NO_SAUCE (the existing TQ-1D mechanic: no sauce ingredient,
    // so no SAUCE step). GAMEPLAY CALIBRATION (not source): counts mozzarella 2 / rosemary 1 / lamb 3 / sweet-potato 2, bake 56-76; 8 non-sauce pieces = the 8-slot ring.
    // Ladder-credited (step 53, cohort key sweet-potato: the last of the step's materials); `lunchRush: false` keeps it out of the Lunch Rush pool; no CUT; permanently key-free (Hint).
    requiredIngredients: [
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "rosemary", minCount: 1 },
      { ingredientId: "lamb", minCount: 3 },
      { ingredientId: "sweet-potato", minCount: 2 },
    ],
    bakeTarget: { start: 46, end: 86 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "chilean-napolitana",
    nameJa: "チリアン・ナポリターナ",
    description: "モッツァレラにフレッシュトマトとオレガノをのせた、チリ風のさっぱりした一枚。",
    // Batch 8a (Chapter 3). SOURCE AUTHORITY (PIZZA DB `chilean-napolitana-pizzadb`, 172 matrix): mozzarella / fresh-tomato / oregano, cheese base, no sauce. NO_SAUCE (the existing TQ-1D mechanic). GAMEPLAY CALIBRATION (not source): counts
    // mozzarella 2 / fresh-tomato 3 / oregano 1, bake 56-76; 6 pieces <= the 8-slot ring. Zero new materials: makeable from step 20 (fresh-tomato) beside pesto-caprese, so `ladderCredit: false` (a non-credit branching pool like calabresa / aussie;
    // it never advances the ladder). `lunchRush: false`; no CUT; permanently key-free (Hint). Not Argentine napolitana (garlic / parmigiano / thick dough: DOUGH_VARIANT, not in this batch).
    requiredIngredients: [
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "fresh-tomato", minCount: 3 },
      { ingredientId: "oregano", minCount: 1 },
    ],
    bakeTarget: { start: 46, end: 86 },
    baseRewardPitz: 100,
    ladderCredit: false,
    lunchRush: false,
  },
  {
    id: "spanish-chorizo-pizza",
    nameJa: "スパニッシュ・チョリソ",
    description: "モッツァレラにチョリソ、パプリカ、玉ねぎをのせた、スパイシーなスペイン風の一枚。",
    // Batch 8a (Chapter 3). SOURCE AUTHORITY (PIZZA DB `spanish-chorizo-pizza-pizzadb-p4`, 172 matrix): sausage (chorizo) / bell-pepper / onion / mozzarella, cheese base, no sauce. NO_SAUCE. The chorizo is the existing `sausage` material (Owner
    // decision 2026-10-18; no chorizo ingredient). GAMEPLAY CALIBRATION (not source): counts mozzarella 2 / sausage 3 / bell-pepper 2 / onion 1, bake 56-76; 8 pieces = the 8-slot ring. Zero new materials: makeable from step 28 (bell-pepper),
    // `ladderCredit: false`, `lunchRush: false`, no CUT, permanently key-free (Hint).
    requiredIngredients: [
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "sausage", minCount: 3 },
      { ingredientId: "bell-pepper", minCount: 2 },
      { ingredientId: "onion", minCount: 1 },
    ],
    bakeTarget: { start: 46, end: 86 },
    baseRewardPitz: 100,
    ladderCredit: false,
    lunchRush: false,
  },
  {
    id: "frango-catupiry",
    nameJa: "フランゴ・カトゥピリ",
    description: "モッツァレラにチキンとカトゥピリをのせた、とろりとまろやかなブラジル風の一枚。",
    // Batch 8a (Chapter 4). SOURCE AUTHORITY (PIZZA DB `frango-catupiry-pizzadb-p10`, 172 matrix): chicken / catupiry / mozzarella / oregano, cheese base, no sauce. NO_SAUCE. GAMEPLAY CALIBRATION (not source): counts mozzarella 2 / chicken 3 /
    // catupiry 2 / oregano 1, bake 56-76; 8 pieces = the 8-slot ring. Zero new materials: makeable from step 44 (catupiry) beside brazilian-catupiry-corn-pizza, ladder-credited (Issue #561: the one Batch 8a recipe promoted to credited, restoring the ladder slack the star gates eat), `lunchRush: false`, no CUT, permanently key-free (Hint).
    requiredIngredients: [
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "chicken", minCount: 3 },
      { ingredientId: "catupiry", minCount: 2 },
      { ingredientId: "oregano", minCount: 1 },
    ],
    bakeTarget: { start: 46, end: 86 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "shirasu-pizza",
    nameJa: "しらすピザ",
    description: "モッツァレラにしらすと大葉、レモンをのせた、さわやかで香りのよい和風の一枚。",
    // Batch 8b (Chapter 4). SOURCE AUTHORITY (PIZZA DB `shirasu-pizza-pizzadb-p3`, 172 matrix): lemon / mozzarella / shiso / whitebait, cheese base, no spread sauce. NO_SAUCE (the existing TQ-1D mechanic: no sauce ingredient,
    // so no SAUCE step). GAMEPLAY CALIBRATION (not source): counts mozzarella 2 / lemon 2 / shiso 1 / whitebait 3, bake 58-78 (= the generic Free Cooking window, so the median-derived FREE_COOK_BAKE_TARGET stays 58-78); 8 pieces = the 8-slot ring.
    // Ladder-credited (step 54, cohort key whitebait: the last of the step's materials shiso + whitebait); `lunchRush: false` keeps it out of the Lunch Rush pool; no CUT; permanently key-free (Hint).
    requiredIngredients: [
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "lemon", minCount: 2 },
      { ingredientId: "shiso", minCount: 1 },
      { ingredientId: "whitebait", minCount: 3 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "flammkuchen",
    nameJa: "タルトフランベ",
    description: "白いソースを塗った生地に、ベーコンとたまねぎをのせて焼き上げる、アルザス生まれのパリッと香ばしい一枚。",
    // New Sauces Phase A (Issue #578, Chapter 4; Owner approval 2026-10-23). SOURCE AUTHORITY (PIZZA DB `flammkuchen-pizzadb`, 172 matrix): bacon / fromage-blanc-sauce / onion. The matrix records no counts, bake or CUT, and the original page was not reachable
    // from the build environment, so everything below is PROVISIONAL. GAMEPLAY CALIBRATION (not source): fromage-blanc-sauce 1 (PAINT, the SAUCE step) / onion 3 / bacon 3 = 6 pieces <= the 8-slot ring (the onion + bacon counts follow `aussie` bacon 2 / onion 2 and `fugazza` onion 4);
    // bake 58-78 (= the generic Free Cooking window, so the median-derived FREE_COOK_BAKE_TARGET stays 58-78, as for shirasu-pizza). No CUT (provisional; the original is a thin rectangular tart, the CUT allowlist assumes a standard round dough).
    // Ladder-credited (step 55, cohort key fromage-blanc-sauce); `lunchRush: false` keeps it out of the Lunch Rush pool; permanently key-free (Hint).
    requiredIngredients: [
      { ingredientId: "fromage-blanc-sauce", minCount: 1 },
      { ingredientId: "onion", minCount: 3 },
      { ingredientId: "bacon", minCount: 3 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "sichuan-eggplant-pizza",
    nameJa: "四川風ナスピザ",
    description: "豆板醤を塗った生地に、ナスとにんにく、青ねぎをのせた、ぴりっと香ばしい四川風の一枚。",
    // New Sauces Phase B-1 (Issue #578, Chapter 4; Owner GO 2026-10-23). SOURCE AUTHORITY (PIZZA DB `sichuan-eggplant-pizza`, 172 matrix): doubanjiang / eggplant / garlic / green-onion / mozzarella, sauce family ホットソース, thin standard dough, no prep / post-bake recorded.
    // NOT CONFIRMED against the original page (it was not reachable; relayed evidence 2026-09-22 only): when the green onion is added, how the doubanjiang is used and whether the eggplant is pre-cooked. PROVISIONAL ASSUMPTIONS (Owner OD-B9-17): green onion before the bake, doubanjiang painted in the SAUCE step, eggplant not pre-cooked.
    // GAMEPLAY CALIBRATION (not source): doubanjiang 1 (PAINT) / mozzarella 2 / eggplant 3 / garlic 1 / green-onion 2 = 8 pieces = the 8-slot ring; bake 58-78 (= the generic Free Cooking window, so the median-derived FREE_COOK_BAKE_TARGET stays 58-78). No CUT (provisional).
    // Ladder-credited (the step after 55: doubanjiang + green-onion, cohort key green-onion); `lunchRush: false` keeps it out of the Lunch Rush pool; permanently key-free (Hint).
    requiredIngredients: [
      { ingredientId: "doubanjiang", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "eggplant", minCount: 3 },
      { ingredientId: "garlic", minCount: 1 },
      { ingredientId: "green-onion", minCount: 2 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "grandma-pizza",
    nameJa: "グランマピザ",
    description: "トマトソースとオリーブオイルに、モッツァレラとにんにくをのせた、シンプルな一枚。",
    // Multi-Sauce S3 / Square Dough E-2 (Issue #521, Epic #532). SOURCE (PIZZA DB `grandma-pizza-pizzadb`, 172 matrix; the English page as relayed by the Owner 2026-10-24, NOT re-verified from this environment): origin Long Island (US); a thin rectangular
    // sheet-pan dough; tomato-sauce / mozzarella / garlic / olive-oil; the pan is lightly oiled before the dough is stretched; the cheese/sauce order varies; an extra oil after the bake is not confirmed as required. Counts and bake are NOT in the source.
    // GAME SIMPLIFICATIONS (Owner decision 2026-10-24, not source facts): (M-1) the pan is the existing SQUARE pan (`panShape: "square"`, `pan: "tray"` identity), not a new rectangle; (M-2) the olive-oil is the existing SAUCE-step layer (a pre-bake PAINT_TEMPORARY
    // spread, like the other olive-oil recipes), not a separate pan-oiling step; the cheese/sauce order is the game's fixed flow. The description names no timing, origin or pan.
    // The first recipe with TWO required sauces: tomato-sauce is the primary (RECIPE_SAUCE_PROFILES, Reference target); olive-oil is a secondary sauce scored by presence only.
    // GAMEPLAY CALIBRATION (not source): counts tomato-sauce 1 / olive-oil 1 / mozzarella 3 / garlic 2, bake 56-76 (provisional); 5 non-sauce pieces. `ladderCredit: false` (no new material; makeable from ladder step 14, when garlic arrives); `lunchRush: false`; no CUT (square pan); permanently key-free (Hint).
    panShape: "square",
    requiredIngredients: [
      { ingredientId: "tomato-sauce", minCount: 1 },
      { ingredientId: "olive-oil", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 3 },
      { ingredientId: "garlic", minCount: 2 },
    ],
    bakeTarget: { start: 46, end: 86 },
    baseRewardPitz: 100,
    ladderCredit: false,
    lunchRush: false,
  },
  {
    id: "curry-pizza-japan",
    nameJa: "カレーピザ",
    description: "カレーケチャップを塗った生地に、チキンとたまねぎ、モッツァレラをのせた、日本風のカレーピザ。",
    // Expansion Batch 10 PR-1 (docs/decisions/TETO_EXPANSION-BATCH-10_PR1_OWNER-DECISIONS.md; Owner 2026-10-27). SOURCE AUTHORITY: the 172 matrix row only (PIZZA DB original page NOT confirmed); the ingredient set and the base sauce come from the matrix.
    // GAMEPLAY CALIBRATION (not source): the counts below make 8 non-sauce pieces = the 8-slot ring; bake 58-78 (the generic Free Cooking window); no pre-cooking / post-bake step is modelled. Ladder-credited (own step); `lunchRush: false`; no CUT; permanently key-free (Hint).
    requiredIngredients: [
      { ingredientId: "curry-ketchup", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "chicken", minCount: 3 },
      { ingredientId: "onion", minCount: 3 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "rendang-pizza",
    nameJa: "ルンダンピザ",
    description: "カレーケチャップを塗った生地に、牛肉とたまねぎ、モッツァレラをのせた、スパイシーな一枚。",
    // Expansion Batch 10 PR-1 (docs/decisions/TETO_EXPANSION-BATCH-10_PR1_OWNER-DECISIONS.md; Owner 2026-10-27). SOURCE AUTHORITY: the 172 matrix row only (PIZZA DB original page NOT confirmed); the ingredient set and the base sauce come from the matrix (curry-ketchup is a GAMEPLAY ASSUMPTION for the unspecified curry base, D-B3).
    // GAMEPLAY CALIBRATION (not source): the counts below make 8 non-sauce pieces = the 8-slot ring; bake 58-78 (the generic Free Cooking window); no pre-cooking / post-bake step is modelled. Ladder-credited (own step); `lunchRush: false`; no CUT; permanently key-free (Hint).
    requiredIngredients: [
      { ingredientId: "curry-ketchup", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "beef", minCount: 3 },
      { ingredientId: "onion", minCount: 3 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "tandoori-paneer-pizza",
    nameJa: "タンドリーパニールピザ",
    description: "カレーケチャップを塗った生地に、パニールとピーマン、たまねぎ、モッツァレラをのせた、インド風の一枚。",
    // Expansion Batch 10 PR-1 (docs/decisions/TETO_EXPANSION-BATCH-10_PR1_OWNER-DECISIONS.md; Owner 2026-10-27). SOURCE AUTHORITY: the 172 matrix row only (PIZZA DB original page NOT confirmed); the ingredient set and the base sauce come from the matrix (curry-ketchup is a GAMEPLAY ASSUMPTION for the unspecified curry base, D-B3).
    // GAMEPLAY CALIBRATION (not source): the counts below make 8 non-sauce pieces = the 8-slot ring; bake 58-78 (the generic Free Cooking window); no pre-cooking / post-bake step is modelled. Ladder-credited (own step); `lunchRush: false`; no CUT; permanently key-free (Hint).
    requiredIngredients: [
      { ingredientId: "curry-ketchup", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "paneer", minCount: 2 },
      { ingredientId: "green-pepper", minCount: 2 },
      { ingredientId: "onion", minCount: 2 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "currywurst",
    nameJa: "カリーヴルストピザ",
    description: "カレーケチャップに、ヴルステルとパプリカパウダー、モッツァレラをのせた、ドイツ風の屋台の味。",
    // Expansion Batch 10 PR-1 (docs/decisions/TETO_EXPANSION-BATCH-10_PR1_OWNER-DECISIONS.md; Owner 2026-10-27). SOURCE AUTHORITY: the 172 matrix row only (PIZZA DB original page NOT confirmed); the ingredient set and the base sauce come from the matrix.
    // GAMEPLAY CALIBRATION (not source): the counts below make 8 non-sauce pieces = the 8-slot ring; bake 58-78 (the generic Free Cooking window); no pre-cooking / post-bake step is modelled. Ladder-credited (own step); `lunchRush: false`; no CUT; permanently key-free (Hint).
    requiredIngredients: [
      { ingredientId: "curry-ketchup", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "wurstel", minCount: 4 },
      { ingredientId: "paprika-powder", minCount: 2 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "cuban-pizza",
    nameJa: "キューバンピザ",
    description: "マスタードを塗った生地に、豚肉とハム、ピクルス、スイスチーズをのせた、キューバサンド風の一枚。",
    // Expansion Batch 10 PR-1 (docs/decisions/TETO_EXPANSION-BATCH-10_PR1_OWNER-DECISIONS.md; Owner 2026-10-27). SOURCE AUTHORITY: the 172 matrix row only (PIZZA DB original page NOT confirmed); the ingredient set and the base sauce come from the matrix.
    // GAMEPLAY CALIBRATION (not source): the counts below make 8 non-sauce pieces = the 8-slot ring; bake 58-78 (the generic Free Cooking window); no pre-cooking / post-bake step is modelled. Ladder-credited (own step); `lunchRush: false`; no CUT; permanently key-free (Hint).
    requiredIngredients: [
      { ingredientId: "mustard", minCount: 1 },
      { ingredientId: "swiss-cheese", minCount: 2 },
      { ingredientId: "pork", minCount: 3 },
      { ingredientId: "ham", minCount: 2 },
      { ingredientId: "pickles", minCount: 1 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "boscaiola",
    nameJa: "ボスカイオーラ",
    description: "オリーブオイルを塗った生地に、ポルチーニとソーセージ、モッツァレラをのせた、森のきのこの一枚。",
    // B11 S1 (PROVISIONAL SPEC, ORIGINAL (pizzadb.jp) NOT CONFIRMED; docs/design/TETO_B11-S1_PRE-IMPLEMENTATION-PREP_2026-10-28.md). SOURCE AUTHORITY: the 172 matrix row only. GAMEPLAY ASSUMPTION / CALIBRATION (not source): the counts make 8 non-sauce pieces = the 8-slot ring; bake 58-78 (the generic Free Cooking window); no pre-cooking / post-bake step is modelled; names and the SVG shapes are provisional. `lunchRush: false`; no CUT; permanently key-free (Hint).
    // Ladder-credited: the key recipe of step 62 (porcini). The olive-oil is its own PAINT_TEMPORARY slot mapping (like vongole), the sauce is not a piece.
    requiredIngredients: [
      { ingredientId: "olive-oil", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "porcini", minCount: 3 },
      { ingredientId: "sausage", minCount: 3 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "porcini-pizza",
    nameJa: "ポルチーニ茸のピザ",
    description: "ソースを使わず、ポルチーニとモッツァレラ、にんにく、パセリをのせた、きのこの香りの一枚。",
    // B11 S1 (PROVISIONAL SPEC, ORIGINAL (pizzadb.jp) NOT CONFIRMED; docs/design/TETO_B11-S1_PRE-IMPLEMENTATION-PREP_2026-10-28.md). SOURCE AUTHORITY: the 172 matrix row only. GAMEPLAY ASSUMPTION / CALIBRATION (not source): the counts make 8 non-sauce pieces = the 8-slot ring; bake 58-78 (the generic Free Cooking window); no pre-cooking / post-bake step is modelled; names and the SVG shapes are provisional. `lunchRush: false`; no CUT; permanently key-free (Hint).
    // NO_SAUCE (no sauce step), `ladderCredit: false` (Owner decision 1): it shares step 62 with boscaiola, whose recipe id sorts first, so boscaiola stays the key.
    requiredIngredients: [
      { ingredientId: "mozzarella", minCount: 3 },
      { ingredientId: "porcini", minCount: 3 },
      { ingredientId: "garlic", minCount: 1 },
      { ingredientId: "parsley", minCount: 1 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    ladderCredit: false,
    lunchRush: false,
  },
  {
    id: "pescatore",
    nameJa: "ペスカトーレ",
    description: "トマトソースの生地に、エビとあさり、ムール貝、モッツァレラをのせた、魚介たっぷりの一枚。",
    // B11 S1 (PROVISIONAL SPEC, ORIGINAL (pizzadb.jp) NOT CONFIRMED; docs/design/TETO_B11-S1_PRE-IMPLEMENTATION-PREP_2026-10-28.md). SOURCE AUTHORITY: the 172 matrix row only. GAMEPLAY ASSUMPTION / CALIBRATION (not source): the counts make 8 non-sauce pieces = the 8-slot ring; bake 58-78 (the generic Free Cooking window); no pre-cooking / post-bake step is modelled; names and the SVG shapes are provisional. `lunchRush: false`; no CUT; permanently key-free (Hint).
    // Ladder-credited: the key recipe of step 63 (mussel). Tomato-sauce only: the olive-oil of the source ingredient set is OMITTED (GAMEPLAY ASSUMPTION, Owner decision 2). Seven distinct ingredients: the second Hint price-cap exception (Owner decision 3).
    requiredIngredients: [
      { ingredientId: "tomato-sauce", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "shrimp", minCount: 2 },
      { ingredientId: "clam", minCount: 1 },
      { ingredientId: "mussel", minCount: 1 },
      { ingredientId: "garlic", minCount: 1 },
      { ingredientId: "parsley", minCount: 1 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "jamaican-jerk-chicken-pizza",
    nameJa: "ジャマイカンジャークチキンピザ",
    description: "ソースを使わず、チキンとピーマン、パイナップル、モッツァレラをのせた、甘みと香ばしさの一枚。",
    // B12 (PROVISIONAL SPEC, ORIGINAL (pizzadb.jp) NOT CONFIRMED; Issue #706). SOURCE AUTHORITY: the 172 matrix row only. GAMEPLAY ASSUMPTION / CALIBRATION (not source): the source sauce field is 'その他' (BASE_SAUCE_UNSPECIFIED), treated as NO_SAUCE pending an Owner decision; the counts make 8 non-sauce pieces = the 8-slot ring; bake 58-78 (the generic Free Cooking window).
    // NO_SAUCE (no sauce step), `ladderCredit: false`: no new material, so no ladder step of its own (makeable once green-pepper, step 32, is owned). The jerk seasoning is not in the source ingredient list and is not modelled.
    requiredIngredients: [
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "chicken", minCount: 3 },
      { ingredientId: "green-pepper", minCount: 1 },
      { ingredientId: "pineapple", minCount: 2 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    ladderCredit: false,
    lunchRush: false,
  },
  {
    id: "supreme-pizza",
    nameJa: "スプリームピッツァ",
    description: "トマトソースの生地に、ペパロニとソーセージ、パプリカ、きのこ、玉ねぎ、オリーブをのせた、具だくさんの一枚。",
    // Expansion Batch 12 (PROVISIONAL SPEC, ORIGINAL (pizzadb.jp) NOT CONFIRMED; Issue #707. SOURCE AUTHORITY: the 172 matrix row only. GAMEPLAY ASSUMPTION / CALIBRATION (not source): the counts make 8 non-sauce pieces = the 8-slot ring; bake 58-78 (the generic Free Cooking window); no pre-cooking or post-bake step is modelled; name (the source name スプリームピザ is a substring of the existing ベジースプリームピザ, so it ships as スプリームピッツァ) and description are provisional.)
    // Non-credit (`ladderCredit: false`, no ladder step of its own): every material already exists, so it adds no Shop row. Source set has NO mozzarella (the catalog candidate `supreme` had it and was deferred for 7 non-sauce types, see the Batch 1B-C deferral note near the top of this list); this PIZZA DB set has 6 non-sauce types, the same as veggie-supreme-pizza. The id is `supreme-pizza`; no `supreme` id exists.
    requiredIngredients: [
      { ingredientId: "tomato-sauce", minCount: 1 },
      { ingredientId: "pepperoni", minCount: 2 },
      { ingredientId: "sausage", minCount: 2 },
      { ingredientId: "mushroom", minCount: 1 },
      { ingredientId: "onion", minCount: 1 },
      { ingredientId: "bell-pepper", minCount: 1 },
      { ingredientId: "black-olive", minCount: 1 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    ladderCredit: false,
    lunchRush: false,
  },
  {
    id: "pizza-alla-norma",
    nameJa: "ピッツァ・アッラ・ノルマ",
    description: "トマトソースの生地に、ナスとバジル、リコッタサラータをのせた、シチリア風の一枚。",
    // Expansion Batch 12 (PROVISIONAL SPEC, ORIGINAL (pizzadb.jp) NOT CONFIRMED; Issue #707. SOURCE AUTHORITY: the 172 matrix row only. GAMEPLAY ASSUMPTION / CALIBRATION (not source): the counts make 8 non-sauce pieces = the 8-slot ring; bake 58-78 (the generic Free Cooking window); no pre-cooking or post-bake step is modelled; name (the source name スプリームピザ is a substring of the existing ベジースプリームピザ, so it ships as スプリームピッツァ) and description are provisional.)
    // Ladder-credited: the key recipe of step 64 (ricotta-salata, the one new material). No mozzarella (the PIZZA DB set; the catalog candidate `alla-norma` with mozzarella / olive-oil is NOT adopted, Owner exception pending).
    requiredIngredients: [
      { ingredientId: "tomato-sauce", minCount: 1 },
      { ingredientId: "eggplant", minCount: 3 },
      { ingredientId: "ricotta-salata", minCount: 3 },
      { ingredientId: "basil", minCount: 2 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "potato-mayo-pizza",
    nameJa: "じゃがマヨピザ",
    description: "ソースを使わず、じゃがいもとベーコン、コーン、マヨネーズ、モッツァレラをのせた、ほくほくでコクのある一枚。",
    // Expansion Batch 13 (PROVISIONAL SPEC, ORIGINAL (pizzadb.jp) NOT CONFIRMED; Issue #708). SOURCE AUTHORITY: the 172 matrix row only. GAMEPLAY ASSUMPTION / CALIBRATION (not source): the source sauce field is unspecified (BASE_SAUCE_UNSPECIFIED), treated as NO_SAUCE for this one row (Owner decision 2026-10-30); the counts make 8 non-sauce pieces = the 8-slot ring; bake 58-78 (the generic Free Cooking window); no pre-cooking or post-bake step is modelled; name and description are provisional.
    // NO_SAUCE (no sauce step), ladder-credited: the key recipe of step 65 (mayo, the one new material; a topping, not a sauce).
    requiredIngredients: [
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "potato", minCount: 2 },
      { ingredientId: "bacon", minCount: 1 },
      { ingredientId: "corn", minCount: 1 },
      { ingredientId: "mayo", minCount: 2 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "moussaka-style-pizza",
    nameJa: "ムサカ風ピザ",
    description: "フロマージュブランの白いソースを塗った生地に、ナスとラム肉、フェタ、シナモンをのせた、ギリシャ風の一枚。",
    // Expansion Batch 14 (PROVISIONAL SPEC, ORIGINAL (pizzadb.jp) NOT CONFIRMED). SOURCE AUTHORITY: the 172 matrix row `moussaka-style-pizza-pizzadb-p13` only (cinnamon / eggplant / feta / lamb + the sauce field 'ホワイトソース', which the canonicalizer leaves ambiguous; its only related id is fromage-blanc-sauce).
    // OWNER DECISION (this recipe only; NOT a NO_SAUCE exception): the existing fromage-blanc-sauce stands in for the white sauce (PAINT, the SAUCE step). GAMEPLAY ASSUMPTION / CALIBRATION (not source): fromage-blanc-sauce 1 (PAINT) / feta 2 / eggplant 2 / lamb 2 / cinnamon 2 = 8 non-sauce pieces (the cheese precedes the toppings, so the legacy Hint 2.0 H4 withholds the last topping = the Rule W reserved ingredient) = the 8-slot ring;
    // bake 58-78 (the generic Free Cooking window, so the median-derived FREE_COOK_BAKE_TARGET stays 58-78); no CUT (the matrix says the round CUT is optional; the CUT allowlist is unchanged); when the cinnamon is added (before or after the bake) is not confirmed -- it is placed in the TOPPING step; the matrix's thin dough is not reproduced.
    // Ladder-credited: the key recipe of step 66 (cinnamon, the one new material; a topping, not a sauce). `lunchRush: false`; permanently key-free (Hint).
    requiredIngredients: [
      { ingredientId: "fromage-blanc-sauce", minCount: 1 },
      { ingredientId: "feta", minCount: 2 },
      { ingredientId: "eggplant", minCount: 2 },
      { ingredientId: "lamb", minCount: 2 },
      { ingredientId: "cinnamon", minCount: 2 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "nigerian-suya-pizza",
    nameJa: "ナイジェリアンスヤピザ",
    description: "ソースを使わず、牛肉とピーマン、玉ねぎ、モッツァレラをのせた、香ばしい一枚。",
    // Expansion Batch 15 (Issue #728; PROVISIONAL SPEC, ORIGINAL (pizzadb.jp) NOT CONFIRMED). SOURCE AUTHORITY: the 172 matrix row `nigerian-suya-pizza-pizzadb-p5` only (comparison table p5, relayed 2026-09-22, never independently re-fetched): beef / onion / green-pepper / mozzarella; sauce field 'その他' (BASE_SAUCE_UNSPECIFIED).
    // GAMEPLAY ASSUMPTION / CALIBRATION (not source): NO_SAUCE is a suya-only Owner exception (2026-11-02), NOT a general rule for unspecified sauce fields; the counts make 8 non-sauce pieces = the 8-slot ring; bake 58-78 (the generic Free Cooking window); every piece is placed BEFORE the bake (the source states no timing). The suya spice is not in the source ingredient list and is not modelled (no spice step is added).
    // Non-credit (`ladderCredit: false`, no ladder step of its own): every material already exists (beef = ordinary step 58, the key of rendang-pizza, so both become makeable together; green-pepper step 32; onion step 12). No new material, no new technique.
    requiredIngredients: [
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "beef", minCount: 3 },
      { ingredientId: "green-pepper", minCount: 1 },
      { ingredientId: "onion", minCount: 2 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    ladderCredit: false,
    lunchRush: false,
  },
  {
    id: "ume-shiso-pizza",
    nameJa: "梅しそピザ",
    description: "梅のさわやかなソースに、しらすと大葉をそえた、和風の一枚。",
    // Expansion Batch 16 (Issue #736; PROVISIONAL SPEC, ORIGINAL (pizzadb.jp) NOT CONFIRMED). SOURCE AUTHORITY: the 172 matrix row `ume-shiso-pizza-pizzadb-p14` only (comparison table p14, relayed 2026-09-22, never independently re-fetched): 梅肉 / 大葉 / モッツァレラ / しらす; sauce field 'その他' (BASE_SAUCE_UNSPECIFIED, matrix BLOCKED_PRODUCT_DECISION).
    // GAMEPLAY ASSUMPTION / CALIBRATION (not source; Owner-confirmed 2026-11-03): 梅肉 is painted as the SAUCE (a B16-only provisional exception, NOT a general rule for unspecified sauce fields); counts umeboshi-paste 1 (PAINT) / mozzarella 2 / whitebait 4 / shiso 2 = 8 non-sauce pieces; bake 58-78 (= the generic Free Cooking window, so the median-derived
    // FREE_COOK_BAKE_TARGET stays 58-78, as for shirasu-pizza); EVERY piece is placed BEFORE the bake (the source states no timing; shiso before the bake like shirasu-pizza; no POST_BAKE, so no FINISH step -- the FINISH constraints are untouched). Its identity differs from shirasu-pizza by the sauce and the lemon (Jaccard 0.60, a B16-only Owner exception; the global 0.4 criterion is unchanged).
    // Ladder-credited: the key of ordinary step 67 (umeboshi-paste, a single-member Research cohort: no existing recipe changes its label); `lunchRush: false`; no CUT; permanently key-free (Hint). The description names no moment (Anti-Oracle).
    requiredIngredients: [
      { ingredientId: "umeboshi-paste", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "whitebait", minCount: 4 },
      { ingredientId: "shiso", minCount: 2 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    lunchRush: false,
  },  {
    id: "goulash-pizza",
    nameJa: "グヤーシュピザ",
    description: "サワークリームのソースに、牛肉と玉ねぎとパプリカをのせた、ハンガリー風の一枚。",
    // Expansion Batch 17 (Issue #741; PROVISIONAL SPEC, ORIGINAL (pizzadb.jp) NOT CONFIRMED). SOURCE AUTHORITY: the 172 matrix row `goulash-pizza-pizzadb-p3` only (comparison table p3, relayed 2026-09-22, never independently re-fetched): 牛肉 / 玉ねぎ / パプリカパウダー / サワークリーム; sauce field 'その他' (BASE_SAUCE_UNSPECIFIED, matrix BLOCKED_PRODUCT_DECISION, unchanged).
    // GAMEPLAY ASSUMPTION / CALIBRATION (not source; Owner-confirmed 2026-11-03): サワークリーム is painted as the SAUCE (a B17-only provisional exception, NOT a general rule for unspecified sauce fields); counts sour-cream 1 (PAINT) / beef 3 / onion 3 / paprika-powder 2 (non-sauce 8 pieces = the 8-slot ring), NO cheese (the matrix lists none; vongole / fugazza are the sauce-without-cheese precedent), bake 58-78 (the generic Free Cooking window).
    // EVERY piece is placed BEFORE the bake (the source states no timing; no POST_BAKE, so no FINISH step; no prep / steam / sear step). Ladder-credited: the key of ordinary step 68 (sour-cream, a single-member Research cohort: no existing recipe changes its label); `lunchRush: false`; no CUT; permanently key-free (Hint). The description names no moment (Anti-Oracle).
    requiredIngredients: [
      { ingredientId: "sour-cream", minCount: 1 },
      { ingredientId: "beef", minCount: 3 },
      { ingredientId: "onion", minCount: 3 },
      { ingredientId: "paprika-powder", minCount: 2 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "baingan-bharta-pizza",
    nameJa: "バインガンバルタピザ",
    description: "カレーケチャップを塗った生地に、ナスとトマト、たまねぎ、パクチーとモッツァレラをのせた、インド風の一枚。",
    // Expansion Batch 18 (Issue #748; PROVISIONAL SPEC, ORIGINAL (pizzadb.jp) NOT CONFIRMED). SOURCE AUTHORITY: the 172 matrix row `baingan-bharta-pizza-pizzadb-p6` only (comparison table p6, relayed 2026-09-22, never independently re-fetched): ナス / 玉ねぎ / トマト / モッツァレラ / コリアンダー; sauce field 'カレー' (BASE_SAUCE_UNSPECIFIED, matrix BLOCKED_PRODUCT_DECISION, unchanged). コリアンダー is read as `cilantro` (the matrix's own `likely_alias`).
    // OWNER DECISION (2026-11-04; this recipe only, NOT a NO_SAUCE exception and NOT a general rule): the existing `curry-ketchup` stands in for the unspecified curry base (the same stand-in as curry-pizza-japan / tandoori-paneer-pizza / rendang-pizza, Batch 10 D-B3). GAMEPLAY ASSUMPTION / CALIBRATION (not source): curry-ketchup 1 (PAINT) / mozzarella 2 / eggplant 2 / fresh-tomato 1 / onion 1 / cilantro 2 (non-sauce 8 pieces = the 8-slot ring; the cheese precedes the toppings, so the legacy Hint 2.0 H4 withholds the last topping = cilantro = the Rule W reserved ingredient), bake 58-78 (the generic Free Cooking window).
    // OWNER OD-B18-3 (2026-11-05): B18-ONLY Jaccard 0.43 exception vs rendang-pizza and curry-pizza-japan from the curry-ketchup stand-in; signature remains unique and the GLOBAL 0.4 guideline is unchanged. OD-B18-2: cilantro retains compatibility floor 66, so this pizza can be discovered before its nominal step 69 key.
    // EVERY piece is placed BEFORE the bake (Owner decision 2026-11-04; the source states no timing; no POST_BAKE, so no FINISH step; no prep / steam / sear step). Ladder-credited: the key of ordinary step 69 (cilantro, promoted from the late catalog). `lunchRush: false`; no CUT; permanently key-free (Hint). The description names no moment (Anti-Oracle).
    requiredIngredients: [
      { ingredientId: "curry-ketchup", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "eggplant", minCount: 2 },
      { ingredientId: "fresh-tomato", minCount: 1 },
      { ingredientId: "onion", minCount: 1 },
      { ingredientId: "cilantro", minCount: 2 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "reina-pepiada-pizza",
    nameJa: "ベネズエラレイナペピアーダピザ",
    description: "白いソースを塗った生地に、チキンとアボカド、マヨネーズ、パクチーとモッツァレラをのせた、ベネズエラ風の一枚。",
    // Expansion Batch 18 (Issue #748; PROVISIONAL SPEC, ORIGINAL (pizzadb.jp) NOT CONFIRMED). SOURCE AUTHORITY: the 172 matrix row `venezuelan-reina-pepiada-pizzadb-p12` only (comparison table p12, relayed 2026-09-22, never independently re-fetched): チキン / アボカド / マヨネーズ / モッツァレラ / コリアンダー; sauce field 'ホワイトソース' (ambiguous in the canonicalizer; BASE_SAUCE_UNSPECIFIED, matrix BLOCKED_PRODUCT_DECISION, unchanged). The matrix's two spread layers (white sauce + mayo) are modelled as ONE sauce + the existing mayo topping; the MULTI_SPREAD_LAYER mechanic is not used.
    // OWNER DECISION (2026-11-04; this recipe only, NOT a NO_SAUCE exception and NOT a general rule): the existing `fromage-blanc-sauce` stands in for the white sauce (the same stand-in as moussaka-style-pizza, Batch 14); mayo is the existing squeeze topping (Batch 13). GAMEPLAY ASSUMPTION / CALIBRATION (not source): fromage-blanc-sauce 1 (PAINT) / mozzarella 2 / chicken 2 / avocado 1 / mayo 1 / cilantro 2 (non-sauce 8 pieces = the 8-slot ring; cilantro is last = the Rule W reserved ingredient), bake 58-78.
    // EVERY piece is placed BEFORE the bake (Owner decision 2026-11-04; no POST_BAKE, so no FINISH step). NOT ladder-credited (`ladderCredit: false`, Owner decision 2026-11-04): ordinary step 69 (cilantro) is keyed by baingan-bharta-pizza and this recipe adds no material; it is makeable at step 69 and shares the cilantro cohort (so the two are lettered A / B in Research). `lunchRush: false`; no CUT; permanently key-free (Hint). The description names no moment (Anti-Oracle).
    requiredIngredients: [
      { ingredientId: "fromage-blanc-sauce", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "chicken", minCount: 2 },
      { ingredientId: "avocado", minCount: 1 },
      { ingredientId: "mayo", minCount: 1 },
      { ingredientId: "cilantro", minCount: 2 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    lunchRush: false,
    ladderCredit: false,
  },
  {
    id: "pesto-burrata-pizza",
    nameJa: "ペスト・ブッラータピザ",
    description: "ジェノベーゼソースとオリーブオイルを塗った生地に、ブッラータとトマトをのせた、緑が映える一枚。",
    // Expansion Batch 19 (Issue #774; PROVISIONAL SPEC, ORIGINAL (pizzadb.jp) NOT CONFIRMED; id and Japanese name are PROVISIONAL, Owner D3). SOURCE AUTHORITY: the 172 matrix row `pesto-burrata-pizzadb-p12` only (comparison table p12, relayed 2026-09-22, never independently re-fetched): ペスト(sauce) / オリーブオイル / ブラータ / トマト.
    // OWNER DECISIONS (2026-11-06): D1 the ingredient is spelled ブッラータ (`burrata`); D7 the only cheese is burrata (mozzarella is NOT added); D8 both Batch 19 recipes are kept; the sauce is TWO layers (pesto, then olive-oil) like grandma-pizza. NOT a NO_SAUCE exception.
    // GAMEPLAY ASSUMPTION / CALIBRATION (not source): pesto 1 (PAINT, the Reference target) / olive-oil 1 (PAINT_TEMPORARY, scored by presence) / burrata 2 / fresh-tomato 2, bake 58-78 (the generic Free Cooking window). The order is primary sauce, second sauce, cheese, topping so that the Rule W reserved ingredient
    // (fresh-tomato, the last) equals the one the legacy Hint 2.0 H4 withholds. EVERY piece is placed BEFORE the bake (no POST_BAKE, so no FINISH step; no prep / steam / sear step). Ladder-credited: the key of ordinary step 70 (burrata). `lunchRush: false`; no CUT; permanently key-free (Hint). The description names no moment (Anti-Oracle).
    requiredIngredients: [
      { ingredientId: "pesto", minCount: 1 },
      { ingredientId: "olive-oil", minCount: 1 },
      { ingredientId: "burrata", minCount: 2 },
      { ingredientId: "fresh-tomato", minCount: 2 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "pizza-alla-crudaiola",
    nameJa: "ピッツァ・アッラ・クルダイオーラ",
    description: "トマトソースとオリーブオイルを塗った生地に、モッツァレラとブッラータ、トマト、ルッコラをのせた、フレッシュな一枚。",
    // Expansion Batch 19 (Issue #774; PROVISIONAL SPEC, ORIGINAL (pizzadb.jp) NOT CONFIRMED; id and Japanese name are PROVISIONAL, Owner D3). SOURCE AUTHORITY: the 172 matrix row `pizza-alla-crudaiola-pizzadb-p8` only (comparison table p8, relayed 2026-09-22, never independently re-fetched): トマトソース(sauce) / オリーブオイル / モッツァレラ / ブラータ / トマト / ルッコラ.
    // OWNER DECISIONS (2026-11-06): all ingredients are pre-bake (the matrix gives no after-bake step; the FINISH-cheese idea is a separate future task); D2 / Q1 a conditional Jaccard 0.429 exception for THIS recipe only (conditions C1-C5, OD-B19-2; four named neighbours: pinsa-romana, jamon-serrano-pizza, grandma-pizza and pesto-burrata-pizza; the global 0.4 guideline is unchanged); D8 both recipes kept.
    // GAMEPLAY ASSUMPTION / CALIBRATION (not source): tomato-sauce 1 (PAINT, the Reference target) / olive-oil 1 (PAINT_TEMPORARY, scored by presence) / mozzarella 2 / burrata 2 / fresh-tomato 2 / arugula 2 (non-sauce 8 pieces = the 8-slot ring; arugula is last = the Rule W reserved ingredient), bake 58-78.
    // NOT ladder-credited (`ladderCredit: false`): ordinary step 70 (burrata) is keyed by pesto-burrata-pizza and this recipe adds no material; it is makeable at step 70 and shares the burrata cohort (so the two are lettered A / B in Research). `lunchRush: false`; no CUT; permanently key-free (Hint). The description names no moment (Anti-Oracle).
    requiredIngredients: [
      { ingredientId: "tomato-sauce", minCount: 1 },
      { ingredientId: "olive-oil", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 2 },
      { ingredientId: "burrata", minCount: 2 },
      { ingredientId: "fresh-tomato", minCount: 2 },
      { ingredientId: "arugula", minCount: 2 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    lunchRush: false,
    ladderCredit: false,
  },
  {
    id: "pesto-noci-pizza",
    nameJa: "ペスト・ノーチピザ",
    description: "ジェノベーゼソースにはちみつを重ねた生地に、ゴルゴンゾーラとくるみをのせた、甘じょっぱい大人の一枚。",
    // Expansion Batch 20-A (Issue #790; PROVISIONAL SPEC, ORIGINAL (pizzadb.jp) NOT CONFIRMED; id and Japanese name are PROVISIONAL). SOURCE AUTHORITY: the 172 matrix row `pesto-noci-pizzadb-p12` only (comparison table p12, relayed 2026-09-22, never independently re-fetched): ペスト(sauce) / はちみつ / ゴルゴンゾーラ / くるみ.
    // OWNER DECISIONS (2026-11-08): the only cheese is gorgonzola (mozzarella is NOT added: the source does not list it); honey is a pre-bake SECOND sauce layer (provisional; the existing two-sauce process is used, as pesto-burrata-pizza); walnut is a `spice`-family topping (provisional). NOT a NO_SAUCE exception.
    // GAMEPLAY ASSUMPTION / CALIBRATION (not source): pesto 1 (PAINT, the Reference target) / honey 1 (a second sauce layer, scored by presence) / gorgonzola 2 / walnut 3, bake 58-78 (the generic Free Cooking window). The order is primary sauce, second sauce, cheese, topping so that the Rule W reserved ingredient
    // (walnut, the last) equals the one the legacy Hint 2.0 H4 withholds. EVERY piece is placed BEFORE the bake (no POST_BAKE, so no FINISH step; no prep / steam / sear step). Ladder-credited: the key of ordinary step 71 (honey + walnut). `lunchRush: false`; no CUT; permanently key-free (Hint). The description names no moment (Anti-Oracle).
    requiredIngredients: [
      { ingredientId: "pesto", minCount: 1 },
      { ingredientId: "honey", minCount: 1 },
      { ingredientId: "gorgonzola", minCount: 2 },
      { ingredientId: "walnut", minCount: 3 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    lunchRush: false,
  },

  {
    id: "buffalo-chicken",
    nameJa: "バッファローチキンピザ",
    description: "ピリ辛のバッファローソースに、チキンとチーズをのせた一枚。",
    // Expansion Batch 22 (Issue #780; PROVISIONAL SPEC, ORIGINAL (pizzadb.jp) NOT CONFIRMED; id (D-4: the `-pizzadb` suffix dropped) and Japanese name (the staged "（PIZZA DB版）" suffix dropped with it) are PROVISIONAL). SOURCE AUTHORITY: the 172 matrix row `buffalo-chicken-pizzadb` only (Owner-relayed); the row's blue-cheese dressing is the shipped `gorgonzola` (I-1 reuse).
    // OWNER (2026-11-09, M7-d): buffalo-sauce is a PRE-bake PAINT sauce (NOT a post-bake liquid; it is not on the M7 allow-list), so this is an ORDINARY recipe (ordinary step 72, the new sauce `buffalo-sauce`) with no POST_BAKE requirement.
    // GAMEPLAY ASSUMPTION / CALIBRATION (not source): buffalo-sauce 1 (PAINT, the Reference target) / mozzarella 3 / gorgonzola 3 / chicken 2 (the staged counts), bake 58-78, 100 Pitz, `lunchRush: false`, no CUT, permanently key-free (Hint), ladder-credited (the key of ordinary step 72). The description names no moment or quantity (Anti-Oracle).
    requiredIngredients: [
      { ingredientId: "buffalo-sauce", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 3 },
      { ingredientId: "gorgonzola", minCount: 3 },
      { ingredientId: "chicken", minCount: 2 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "speck-e-brie",
    nameJa: "スペックエブリー",
    description: "ブリーチーズに生ハムとくるみをあわせた、コクのある一枚。",
    // Expansion Batch 22 (Issue #780; PROVISIONAL SPEC, ORIGINAL (pizzadb.jp) NOT CONFIRMED; id (D-4: the `-pizzadb` suffix dropped) and Japanese name are PROVISIONAL). SOURCE AUTHORITY: the 172 matrix row `speck-e-brie-pizzadb-p4` only (comparison table p4, Owner-relayed, never independently re-fetched).
    // OWNER (2026-11-09): ordinary catalog, ordinary step 73 (the new cheese `brie`, size `l`); NO_SAUCE (the existing TQ-1D `null` mapping, cheese base, like aussie); every piece BEFORE the bake (the staged row lists no post-bake step).
    // GAMEPLAY ASSUMPTION / CALIBRATION (not source): brie 3 / mozzarella 3 / prosciutto-crudo 2 / walnut 2 (the staged counts), bake 58-78 (the generic Free Cooking window), 100 Pitz, `lunchRush: false`, no CUT, permanently key-free (Hint), ladder-credited (the key of ordinary step 73). The description names no moment or quantity (Anti-Oracle).
    requiredIngredients: [
      { ingredientId: "brie", minCount: 3 },
      { ingredientId: "mozzarella", minCount: 3 },
      { ingredientId: "prosciutto-crudo", minCount: 2 },
      { ingredientId: "walnut", minCount: 2 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "apple-cinnamon-dessert",
    nameJa: "アップルシナモンデザートピザ",
    description: "りんごとシナモンに、クリームチーズとくるみをあわせた、あまい一枚。",
    // Expansion Batch 23 (Issue #780; PROVISIONAL SPEC, ORIGINAL (pizzadb.jp) NOT CONFIRMED; id and Japanese name unchanged, Owner Q-7). SOURCE AUTHORITY: the 172 matrix row `apple-cinnamon-dessert-pizzadb` only (comparison table sample; the original lists the base sauce as "デザートソース", unspecified).
    // OWNER (2026-11-10, Q-1): NO_SAUCE is an explicit GAMEPLAY decision, NOT a fact about the original. Ordinary catalog, ordinary step 74 (the new fruit `apple`, size `s`); every piece BEFORE the bake (no post-bake step is recorded).
    // GAMEPLAY ASSUMPTION / CALIBRATION (not source): apple 2 / cinnamon 2 / cream-cheese 3 / walnut 2 (the staged counts), bake 58-78, 100 Pitz, `lunchRush: false`, no CUT, permanently key-free (Hint), ladder-credited. The description names no moment or quantity (Anti-Oracle).
    requiredIngredients: [
      { ingredientId: "apple", minCount: 2 },
      { ingredientId: "cinnamon", minCount: 2 },
      { ingredientId: "cream-cheese", minCount: 3 },
      { ingredientId: "walnut", minCount: 2 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  // Expansion Batch 24 (#780; train spec `T24-R1`, generated by tools/train-kit -- PROVISIONAL SPEC, GAMEPLAY ASSUMPTION unless its Result Report says otherwise): diavola-pizza, frutti-di-mare, peruvian-aji-amarillo, south-african-boerewors, thai-chicken-pizza, peking-duck-pizza
  {
    id: "diavola-pizza",
    nameJa: "ディアボラ",
    description: "トマトソースの生地に、ぴりっと辛いサラミとモッツァレラをのせた、悪魔の名を持つ一枚。",
    requiredIngredients: [
      { ingredientId: "tomato-sauce", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 3 },
      { ingredientId: "spicy-salami", minCount: 2 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "frutti-di-mare",
    nameJa: "フルッティディマーレ",
    description: "トマトソースの生地に、あさりとムール貝、エビ、イカをたっぷりのせた、海の幸そろい踏みの一枚。",
    requiredIngredients: [
      { ingredientId: "tomato-sauce", minCount: 1 },
      { ingredientId: "clam", minCount: 2 },
      { ingredientId: "mussel", minCount: 2 },
      { ingredientId: "shrimp", minCount: 2 },
      { ingredientId: "squid", minCount: 2 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "peruvian-aji-amarillo",
    nameJa: "ペルーアヒアマリージョピザ",
    description: "アヒアマリージョを塗った生地に、チキンとブラックオリーブ、モッツァレラをのせた、フルーティーな辛さのペルー風の一枚。",
    requiredIngredients: [
      { ingredientId: "aji-amarillo", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 3 },
      { ingredientId: "black-olive", minCount: 2 },
      { ingredientId: "chicken", minCount: 2 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "south-african-boerewors",
    nameJa: "南アフリカボアヴォースピザ",
    description: "チャツネを塗った生地に、ソーセージと玉ねぎ、モッツァレラをのせた、甘酸っぱい南アフリカ風の一枚。",
    requiredIngredients: [
      { ingredientId: "chutney", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 3 },
      { ingredientId: "onion", minCount: 2 },
      { ingredientId: "sausage", minCount: 2 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "thai-chicken-pizza",
    nameJa: "タイチキンピザ",
    description: "ピーナッツソースを塗った生地に、チキンとパクチー、モッツァレラをのせた、甘辛いタイ風の一枚。",
    requiredIngredients: [
      { ingredientId: "peanut-sauce", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 3 },
      { ingredientId: "chicken", minCount: 2 },
      { ingredientId: "cilantro", minCount: 2 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
  {
    id: "peking-duck-pizza",
    nameJa: "北京ダックピザ",
    description: "甜麺醤を塗った生地に、北京ダックときゅうり、青ねぎ、モッツァレラをのせた、中華風の一枚。",
    requiredIngredients: [
      { ingredientId: "sweet-bean-sauce", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 3 },
      { ingredientId: "cucumber", minCount: 2 },
      { ingredientId: "green-onion", minCount: 2 },
      { ingredientId: "peking-duck", minCount: 2 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    lunchRush: false,
  },

  // Expansion Batch 25 independent (#780; train spec `T25-R2c-independent`, generated by tools/train-kit -- PROVISIONAL SPEC, GAMEPLAY ASSUMPTION unless its Result Report says otherwise): buffalo-cauliflower-pizza
  {
    id: "buffalo-cauliflower-pizza",
    nameJa: "バッファローカリフラワーピザ",
    description: "バッファローソースの生地に、香ばしいカリフラワーと二種類のチーズを合わせた、野菜の旨みを楽しむ一枚。",
    requiredIngredients: [
      { ingredientId: "buffalo-sauce", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 3 },
      { ingredientId: "gorgonzola", minCount: 3 },
      { ingredientId: "cauliflower", minCount: 2 },
    ],
    bakeTarget: { start: 48, end: 88 },
    baseRewardPitz: 100,
    lunchRush: false,
  },
] as const;

/**
 * Every recipe the running build knows. FIN-E4 foundation: `BASE_RECIPES` followed by `LATE_RECIPES` when the build-time late catalog
 * is enabled (./lateCatalog.ts, Owner D-3 = 案 1); with it off (Production) this IS `BASE_RECIPES` -- the same array object.
 */
export const RECIPES = mergeLate(BASE_RECIPES, LATE_RECIPES, lateCatalogEnabled());

/** Derived from RECIPES above so this union can never drift out of sync with
 *  the actual recipe data. Includes the late-catalog ids (types only: at runtime they exist only when ./lateCatalog.ts is enabled). */
export type RecipeId = (typeof RECIPES)[number]["id"];

/** The ordinary recipes' ids (everything in `BASE_RECIPES`), for tables that must cover exactly those. */
export type BaseRecipeId = (typeof BASE_RECIPES)[number]["id"];

export function getRecipe(id: RecipeId): Recipe | undefined {
  return RECIPES.find((r) => r.id === id);
}

/** Stable 0-based position of a recipe within RECIPES, used to deterministically
 *  rotate between dialogue variants without any extra play-history state. */
export function getRecipeIndex(id: RecipeId): number {
  return RECIPES.findIndex((r) => r.id === id);
}

/** Discovery 3.0 OD-D3-17 O3: does discovering `recipeId` advance the W1 ladder's count? Only an
 *  explicit `ladderCredit: false` opts out; an unknown id or an absent field counts, so existing
 *  recipes and old saves behave exactly as before. `recipes` is injectable for tests. */
export function countsTowardLadder(
  recipeId: string,
  recipes: readonly Pick<Recipe, "id" | "ladderCredit">[] = RECIPES,
): boolean {
  return recipes.find((r) => r.id === recipeId)?.ladderCredit !== false;
}

/** Discovery 3.0 PR-4b-A (D-4): may Lunch Rush draw `recipeId` into its order pool? Only an
 *  explicit `lunchRush: false` opts out; an unknown id or an absent field participates, so
 *  existing recipes behave exactly as before. `recipes` is injectable for tests. */
export function participatesInLunchRush(
  recipeId: string,
  recipes: readonly Pick<Recipe, "id" | "lunchRush">[] = RECIPES,
): boolean {
  return recipes.find((r) => r.id === recipeId)?.lunchRush !== false;
}
