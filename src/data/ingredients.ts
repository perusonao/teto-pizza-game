import { SAUCE_TOMATO_HEX } from "../logic/sauceField";
import { LATE_INGREDIENTS, lateCatalogEnabled, mergeLate } from "./lateCatalog";

export type IngredientCategory = "sauce" | "cheese" | "topping";

/**
 * Data-driven gate for a future (non-starter) ingredient's LOCKED -> AVAILABLE_TO_BUY
 * transition (see docs/design/PIZZA_GAME_PROGRESSION_SSOT.md section 6-7 and
 * src/state/progression.ts). `minTotalStars` is compared against the sum of Dex BEST
 * stars across every recipe (src/logic/mastery.ts's `totalStars`) -- deliberately a
 * single flat number rather than a rule engine, since that's all Phase 3C-3 needs.
 */
export interface IngredientUnlockCondition {
  minTotalStars: number;
}

/**
 * Production Visual P1 (docs/reports/TETO_PROGRESS2_W1_VISUAL_PRODUCTION_PLAN.md): the only
 * dedicated (non-emoji) piece drawings the game knows, each one Human-approved by the W1
 * Ingredient Visual Gate (docs/reports/data/TETO_PROGRESS2_W1_HUMAN_VISUAL_VERIFICATION.json:
 * fresh-tomato B / capers / clam B). Drawn by ../components/IngredientGlyph.tsx.
 */
export type DedicatedIngredientVisual =
  | "tomato-sauce-bowl"
  | "mozzarella-ball"
  | "basil-leaves"
  | "bacon-rashers"
  | "button-mushrooms"
  | "olive-oil-bottle"
  | "cauliflower-floret"
  | "kebab-sauce-swirl"
  | "daikon-matchsticks"
  | "liver-pate-quenelle"
  | "lime-wedge"
  | "asparagus-spears"
  | "tomato-slice"
  | "caper-cluster"
  | "clam-valve"
  | "ricotta-mound"
  | "burrata-torn-ball"
  | "walnut-kernel"
  | "brie-wedge"
  | "fennel-slices"
  | "orange-slices"
  | "carrot-rounds"
  | "red-cabbage-shreds"
  | "sunflower-kernels"
  | "radicchio-leaf"
  | "truffle-shavings"
  | "apple-dessert"
  | "banana-dessert"
  | "chocolate-dessert"
  | "graham-cracker-dessert"
  | "marshmallow-dessert"
  | "powdered-sugar-dessert"
  | "lettuce-leaf"
  | "cabbage-shreds"
  | "tortilla-chip-triangles"
  | "feta-cubes"
  | "sausage-slices"
  | "hot-dog-in-bun"
  | "hot-dog-slices"
  | "pickle-slices"
  | "wurstel-links"
  | "paprika-powder-pile"
  | "shiso-leaf"
  | "rosemary-sprigs"
  | "oregano-flakes"
  | "spinach-leaves"
  | "artichoke-quarter"
  | "arugula-leaves"
  | "whitebait-school"
  | "salmon-roe-grains"
  | "green-onion-slices"
  | "shrimp-curl"
  | "sesame-seeds"
  | "pomegranate-aril"
  | "cilantro-leaf"
  | "beef-slices"
  | "wasabi-dab"
  | "cod-roe-mass"
  | "nori-strips"
  | "porcini-slice"
  | "mussel-shell"
  | "ricotta-salata-shavings"
  | "mayo-drop"
  | "cinnamon-powder-pile"
  | "green-pepper-strips"
  | "bell-pepper-quarter"
  | "pineapple-wedges"
  | "salmon-fillet"
  | "cream-cheese-block"
  | "umeboshi-paste-dab"
  | "sour-cream-dab";

export interface Ingredient {
  id: string;
  category: IngredientCategory;
  nameJa: string;
  /** Phase 4 UI P7: alternate spellings / phrasings of this ingredient used in recipe descriptions
   *  (e.g. 「卵」 for 「たまご」) so undiscovered description masking matches them cleanly. */
  descriptionAliases?: readonly string[];
  color: string;
  emoji: string;
  /** Ingredient Icons 2.0: identification-UI art. Unlike `pieceVisual`, this never changes the
   * pizza-surface representation (#824 owns that). IngredientGlyph uses it for Shop / Tray /
   * Research / Hint / Notebook / RESULT-list / Dex and keeps `emoji` as the gradual-migration
   * fallback. */
  iconVisual?: DedicatedIngredientVisual;
  /** "spread" covers the whole pizza in one tap; "scatter" is placed point by point. */
  placement: "spread" | "scatter";
  /** Absent for every current (Starter Set) ingredient -- a starter ingredient has no
   *  Mastery gate and is always OWNED (see src/state/progression.ts). Only a future
   *  ingredient added after Phase 3C-3 would set this. */
  unlockCondition?: IngredientUnlockCondition;
  /** Shop price in Pitz -- doubles as both the one-time unlock purchase price
   *  (`purchaseIngredient`, Phase 3C-5) and the Economy & Progression 1.0 EP3 restock price
   *  (`restockIngredient`, src/logic/economy.ts), per
   *  docs/design/TETO_ECONOMY-PROGRESSION-1_MATRIX.md section 2 ("Restock price (Pitz)" is the
   *  same number as the original unlock price, unchanged by EP3). Only meaningful for an
   *  ingredient with `unlockCondition` -- absent for every current Starter Set ingredient,
   *  since those are always OWNED, unconditionally unlimited, and never for sale. A future
   *  ingredient must set this to a positive integer to actually be purchasable/restockable;
   *  anything else (absent, zero, negative, fractional, NaN) reads as "not for sale"
   *  (`purchaseIngredient`/`restockIngredient`'s shared `NOT_FOR_SALE` reason). */
  pricePitz?: number;
  /** EP3: how many units (scatter) or uses (spread/sauce) one restock purchase grants, per
   *  docs/design/TETO_ECONOMY-PROGRESSION-1_MATRIX.md section 2's "Restock batch" column.
   *  Only meaningful alongside `pricePitz` on a finite (`unlockCondition`-bearing) ingredient --
   *  `restockIngredient` treats anything else (absent, zero, negative, fractional, NaN) as
   *  "not for sale", exactly like an invalid `pricePitz`. Deliberately a separate field from
   *  `pricePitz` rather than reusing it, since the two numbers are independent (SSOT: batch
   *  size and price both vary per ingredient, not derived from one another). */
  restockQuantity?: number;
  /** Economy & Progression 1.0 EP4 (see the EP4 Result report's finalized product decision,
   *  §7): true for a finite (`unlockCondition`-bearing) ingredient whose *initial* OWNED status
   *  is granted for free by its governing recipe's Starter Grant (see ../state/starterStock.ts)
   *  rather than a manual Shop purchase -- the player never spends Pitz to first obtain it, only
   *  to restock it later. Still finite/restockable exactly like every other ingredient here --
   *  the Stock Gate (`hasStock`/`canPlaceIngredient`/`consumePizzaInventory`,
   *  ../state/inventory.ts) and Shop restock (`restockIngredient`, ../logic/economy.ts) key
   *  purely on `unlockCondition`'s presence, unaffected by this flag. This flag exists only to
   *  suppress the *initial-unlock* LOCKED/AVAILABLE_TO_BUY purchase UI/transaction
   *  (ShopOverlay's product list, `purchaseIngredient`) for an ingredient that was never meant
   *  to be independently bought before its recipe unlocks -- `unlockCondition.minTotalStars` is
   *  otherwise unused/inert on every ingredient that sets this. `onion` sets this too: its old
   *  Phase 3C-6 manual-purchase path (buyable once `totalStars` alone reached 12, independent of
   *  `fugazza`'s own unlock) is retired -- Starter Grant is now the only way `onion` is ever
   *  first obtained, exactly like the other 10 EP4-added rows below it. */
  starterGrantOnly?: boolean;
  /** Gameplay UX PR-E (Finished Pizza Visual 2.0): true for a green herb whose bake-time roast
   *  tint (../logic/bakeVisual.ts's `toppingVisualFrame`) must stay far gentler than the default
   *  topping curve, so it reads as a lightly-cooked herb rather than turning the same brown as
   *  every other topping and becoming unidentifiable (the task's own explicit constraint). Data-
   *  driven per ingredient, not derived from `color`/`category` (both already mean something
   *  else) and not a recipe-ID branch -- absent/false on every ingredient whose own color isn't
   *  green. */
  bakeRoastResistant?: boolean;
  /** Production Visual P1: draw this ingredient's non-cheese piece with a dedicated inline
   *  visual instead of `emoji` (../components/IngredientGlyph.tsx). Absent = the emoji, exactly as
   *  before -- every current ingredient leaves it unset. Presentation only: never part of identity
   *  (discovery matches ids), never serialized into the save (persistence stores ids and stock),
   *  and `emoji` stays required as the text fallback. */
  pieceVisual?: DedicatedIngredientVisual;
}

const BASE_INGREDIENTS: Ingredient[] = [
  {
    id: "tomato-sauce",
    category: "sauce",
    nameJa: "トマトソース",
    // Human Feel Fix 4: SSOT'd with the painted/baked sauce heatmap's own color -- see
    // SAUCE_TOMATO_HEX's doc comment (../logic/sauceField.ts) for why.
    color: SAUCE_TOMATO_HEX,
    emoji: "\u{1F345}",
    iconVisual: "tomato-sauce-bowl",
    placement: "spread",
  },
  /**
   * Economy & Progression 1.0 EP4 (see docs/reports/TETO_ECONOMY-PROGRESSION_EP4_Starter-Stock_Result.md):
   * 9 of the matrix's 10 non-Starter rows other than `onion` itself (mushroom/garlic/oregano/
   * egg/pesto/cherry-tomato/gorgonzola/parmigiano/fontina share this same treatment; `onion`
   * gets the identical treatment further below, alongside its own recipe/PIZZA DB provenance
   * comment). Each gains `unlockCondition` (so the Stock Gate/`consumePizzaInventory`
   * -- ../state/inventory.ts -- start tracking it as finite, exactly like `onion`) plus
   * `pricePitz`/`restockQuantity` (so Shop restock, ../logic/economy.ts's `restockIngredient`,
   * has a valid transaction once its Starter Grant stock runs out) and `starterGrantOnly: true`
   * (so Shop never shows a LOCKED/AVAILABLE_TO_BUY row for it -- its *first* unit ever is always
   * free, via its governing recipe's Starter Grant, ../state/starterStock.ts -- restock is the
   * only Shop transaction that ever applies to it). `minTotalStars: 0` is otherwise inert: with
   * `starterGrantOnly` suppressing both the Shop row and `purchaseIngredient` itself for it, this
   * ingredient's LOCKED/AVAILABLE_TO_BUY state (from `ingredientState`) is never read or acted on
   * before ownership actually lands via the grant. `restockQuantity`/`pricePitz` are exactly
   * `docs/design/TETO_ECONOMY-PROGRESSION-1_MATRIX.md` section 2's already-decided "Restock
   * batch"/"Restock price (Pitz)" columns for each of these rows -- a pre-existing design SSOT,
   * not a value invented in this revision (every `restockQuantity` here already matched the
   * matrix's own `minCount x 3` sizing; only `pricePitz` needed correcting to the matrix's own
   * non-uniform per-ingredient prices, see the EP4 Result report's Fresh Audit correction note).
   * Economy Tuning 1 (docs/reports/TETO_ECONOMY-TUNING-1_Implementation-Result.md) retunes every
   * one of these `pricePitz` values again to that task's own TARGET price table (`restockQuantity`
   * untouched throughout) -- see each ingredient's own inline comment below for its exact number.
   */
  {
    id: "olive-oil",
    category: "sauce",
    nameJa: "オリーブオイル",
    color: "#e9d9a0",
    emoji: "\u{1FAD2}",
    iconVisual: "olive-oil-bottle",
    placement: "spread",
    unlockCondition: { minTotalStars: 0 },
    // Economy Tuning 1 (docs/reports/TETO_ECONOMY-TUNING-1_Implementation-Result.md): restock
    // price only, per the task's TARGET price table -- restockQuantity is unchanged.
    pricePitz: 65,
    restockQuantity: 3,
    starterGrantOnly: true,
  },
  {
    id: "pesto",
    category: "sauce",
    nameJa: "ジェノベーゼソース",
    color: "#6b8e3d",
    emoji: "\u{1F33F}",
    placement: "spread",
    unlockCondition: { minTotalStars: 0 },
    pricePitz: 90,
    restockQuantity: 3,
    starterGrantOnly: true,
  },
  {
    id: "mozzarella",
    category: "cheese",
    nameJa: "モッツァレラ",
    color: "#fdf6e3",
    emoji: "\u{1F9C0}",
    iconVisual: "mozzarella-ball",
    placement: "scatter",
  },
  {
    id: "gorgonzola",
    category: "cheese",
    nameJa: "ゴルゴンゾーラ",
    color: "#e8e0c8",
    emoji: "\u{1F9C0}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
    pricePitz: 90,
    restockQuantity: 6,
    starterGrantOnly: true,
  },
  {
    id: "parmigiano",
    category: "cheese",
    nameJa: "パルミジャーノ",
    color: "#f6e6a8",
    emoji: "\u{1F9C0}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
    pricePitz: 90,
    restockQuantity: 6,
    starterGrantOnly: true,
  },
  {
    id: "fontina",
    category: "cheese",
    nameJa: "フォンティーナ",
    color: "#f0d9a0",
    emoji: "\u{1F9C0}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
    pricePitz: 90,
    restockQuantity: 6,
    starterGrantOnly: true,
  },
  {
    id: "basil",
    category: "topping",
    nameJa: "バジル",
    color: "#3f7d3a",
    emoji: "\u{1F33F}",
    iconVisual: "basil-leaves",
    placement: "scatter",
    bakeRoastResistant: true,
  },
  {
    id: "garlic",
    category: "topping",
    nameJa: "にんにく",
    color: "#f2ecd9",
    emoji: "\u{1F9C4}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
    pricePitz: 90,
    restockQuantity: 9,
    starterGrantOnly: true,
  },
  {
    id: "oregano",
    category: "topping",
    nameJa: "オレガノ",
    color: "#5f7a3d",
    emoji: "\u{1F343}",
    /** Ingredient Icons 2.0 herbs (Owner R2 decision 2026-11-06; provisional adoption, final = 390x844 / 360x800 + iPhone HV). */
    pieceVisual: "oregano-flakes",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
    pricePitz: 55,
    restockQuantity: 6,
    starterGrantOnly: true,
    bakeRoastResistant: true,
  },
  {
    id: "cherry-tomato",
    category: "topping",
    nameJa: "チェリートマト",
    color: "#e2412f",
    emoji: "\u{1F345}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
    pricePitz: 55,
    restockQuantity: 9,
    starterGrantOnly: true,
  },
  {
    id: "egg",
    category: "topping",
    nameJa: "たまご",
    descriptionAliases: ["卵"],
    color: "#f2c94c",
    emoji: "\u{1F95A}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
    pricePitz: 105,
    restockQuantity: 3,
    starterGrantOnly: true,
  },
  {
    id: "mushroom",
    category: "topping",
    nameJa: "マッシュルーム",
    color: "#b08968",
    emoji: "\u{1F344}",
    iconVisual: "button-mushrooms",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
    pricePitz: 150,
    restockQuantity: 9,
    starterGrantOnly: true,
  },
  /**
   * Phase 3C-6: the first non-Starter ingredient (see
   * docs/design/PIZZA_GAME_PROGRESSION_SSOT.md sections 6-7, 12 and
   * docs/reports/PIZZA_GAME_Phase3C-6_First-Progression_Result.md for the threshold/price
   * balancing that landed on these exact numbers, and for why this replaced an earlier
   * salami/salami-pizza draft -- onion/Fugazza matched a real-world pizza per PIZZA DB's
   * canonical data, per the project's "no invented ingredient combinations" policy,
   * `PIZZA_GAME_SSOT.md` section 1). Renders with the ordinary emoji-topping path (no dedicated
   * CSS treatment needed -- 🧅 already reads clearly as onion, distinct from every other
   * topping).
   *
   * EP3 (Economy & Progression 1.0, Shop 2.0 restock): `restockQuantity: 12` is the SSOT's
   * already-confirmed "Restock batch" for onion (TETO_ECONOMY-PROGRESSION-1_MATRIX.md section
   * 2) -- 12 units for the same 120 Pitz `pricePitz` already shipped above, unchanged since.
   *
   * EP4 (Economy & Progression 1.0, Starter Stock): the original Phase 3C-6 manual-purchase
   * path -- onion's *initial* ownership required a manual 120 Pitz Shop purchase once
   * `totalStars` reached 12 (`AVAILABLE_TO_BUY`), independently of whether `fugazza` itself was
   * anywhere near unlocked -- is retired. `onion` now sets `starterGrantOnly: true`, exactly
   * like the matrix's other 10 non-Starter rows above: Shop never shows a LOCKED/AVAILABLE_TO_BUY
   * row for it and `purchaseIngredient` rejects a direct `PURCHASE_INGREDIENT` the same
   * defensive way (see ../logic/economy.ts), so `unlockCondition.minTotalStars` below is now
   * inert, kept only as the original production value rather than renumbered to 0. `onion`'s
   * *only* path to its first unit is its free Starter Grant (../state/starterStock.ts), paid out
   * the moment `fugazza` itself unlocks: 4 onion x 10 plays = 40 units, credited to `inventory`
   * alongside `ownedIngredientIds` in the same step, exactly like every other EP4 Starter Grant
   * ingredient. `restockQuantity` below is unchanged -- still 12 units per restock, completely
   * independent from (never compounding with) the one-time 40-unit Starter Grant. See the EP4
   * Result report §7 for the finalized product decision retiring the old manual-purchase path.
   *
   * Economy Tuning 1 (docs/reports/TETO_ECONOMY-TUNING-1_Implementation-Result.md): `pricePitz`
   * raised from 120 to 170 (the task's TARGET price table) -- restock price only, never
   * compounding with the free 40-unit Starter Grant above, and `restockQuantity`/
   * `unlockCondition` are untouched.
   */
  {
    id: "onion",
    category: "topping",
    nameJa: "たまねぎ",
    descriptionAliases: ["玉ねぎ"],
    color: "#e8d9a8",
    emoji: "\u{1F9C5}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 12 },
    pricePitz: 170,
    restockQuantity: 12,
    starterGrantOnly: true,
  },
  /**
   * Recipe Expansion Batch 1A (see docs/reports/TETO_RECIPE-EXPANSION_BATCH-1A_Implementation-Result.md):
   * 4 new topping rows, one per new recipe (../data/recipes.ts's salsiccia/pepperoni/napoletana/
   * tonno-e-cipolla), each `newIngredientsIntroduced` per the Fresh Recipe Master Catalog
   * (data/recipes/pizza_master_catalog.json). Follows the exact same EP4/starterGrantOnly
   * pattern as every ingredient above: `unlockCondition: { minTotalStars: 0 }` (inert -- the
   * Shop row is suppressed entirely by `starterGrantOnly` regardless, matching the majority
   * convention of every EP4 row except `onion`'s own pre-EP4 legacy value), `starterGrantOnly:
   * true` (first unit always free via the governing recipe's Starter Grant, never a manual
   * purchase), `restockQuantity` = that recipe's own `minCount x 3` (the same "~3 recommended
   * plays" sizing every existing finite topping already uses -- mushroom/garlic/cherry-tomato/
   * onion). `pricePitz` has no ingredient-specific formula anywhere in this codebase (Economy
   * Tuning 1's own TARGET table was hand-tuned per ingredient, not derived) -- these four are
   * priced in the same upper-middle tier as the other "premium" flavor toppings (mushroom 150,
   * onion 170), since introducing meat/fish toppings is the same kind of catalog-expanding
   * event as those two were; see the Result Report's pricing-rationale section for the full
   * per-ingredient reasoning. Emoji: no exact Unicode glyph exists for any of these foods, so
   * each reuses the closest distinct existing glyph from the platform's food/animal set,
   * exactly like `pesto`/`basil` already sharing the herb emoji -- `IngredientPieceVisual`
   * only ever renders the emoji for a non-cheese ingredient, never a claim about visual realism.
   */
  {
    id: "sausage",
    category: "topping",
    nameJa: "ソーセージ",
    color: "#8b4a3f",
    emoji: "\u{1F32D}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
    pricePitz: 140,
    restockQuantity: 9,
    starterGrantOnly: true,
    pieceVisual: "sausage-slices",
  },
  {
    id: "pepperoni",
    category: "topping",
    nameJa: "ペパロニ",
    color: "#c1272d",
    emoji: "\u{1F534}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
    pricePitz: 130,
    restockQuantity: 12,
    starterGrantOnly: true,
  },
  {
    id: "anchovy",
    category: "topping",
    nameJa: "アンチョビ",
    color: "#8ba3b8",
    emoji: "\u{1F41F}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
    pricePitz: 110,
    restockQuantity: 9,
    starterGrantOnly: true,
  },
  {
    id: "tuna",
    category: "topping",
    nameJa: "ツナ",
    color: "#5b7c99",
    emoji: "\u{1F420}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
    pricePitz: 120,
    restockQuantity: 9,
    starterGrantOnly: true,
  },
  /**
   * Recipe Expansion Batch 1B-A (see docs/reports/TETO_RECIPE-EXPANSION_BATCH-1B-A_Result.md):
   * 2 new topping rows, one per new recipe (../data/recipes.ts's pizza-bianca/breakfast-pizza),
   * per the Fresh Recipe Master Catalog (data/recipes/pizza_master_catalog.json /
   * ingredient_master_catalog.json). Follows the exact same EP4/starterGrantOnly pattern as
   * every Batch 1A row above: `unlockCondition: { minTotalStars: 0 }` (inert -- the Shop row is
   * suppressed by `starterGrantOnly` regardless), `starterGrantOnly: true` (first unit always
   * free via the governing recipe's Starter Grant), `restockQuantity` = that recipe's own
   * `minCount x 3`. `pricePitz` reuses the existing tier convention (no new formula):
   * `rosemary` matches `oregano`'s herb tier (55), `bacon` matches `sausage`'s premium-meat tier
   * (140). Emoji: `bacon` uses the real Unicode bacon glyph (no existing ingredient needed a
   * substitute); `rosemary` reuses a sprig-like glyph distinct from `basil`/`pesto`'s 🌿 and
   * `oregano`'s 🍃, matching the "closest distinct existing glyph" convention `IngredientPieceVisual`
   * already relies on for every non-cheese ingredient.
   */
  {
    id: "rosemary",
    category: "topping",
    nameJa: "ローズマリー",
    color: "#7c8f5e",
    emoji: "\u{1F331}",
    /** Ingredient Icons 2.0 herbs (Owner R2 decision 2026-11-06; provisional adoption, final = 390x844 / 360x800 + iPhone HV). */
    pieceVisual: "rosemary-sprigs",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
    pricePitz: 55,
    restockQuantity: 9,
    starterGrantOnly: true,
    bakeRoastResistant: true,
  },
  {
    id: "bacon",
    category: "topping",
    nameJa: "ベーコン",
    color: "#c26b4e",
    emoji: "\u{1F953}",
    iconVisual: "bacon-rashers",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
    pricePitz: 140,
    restockQuantity: 9,
    starterGrantOnly: true,
  },
  /**
   * Recipe Expansion Batch 1B-B (see docs/reports/TETO_RECIPE-EXPANSION_BATCH-1B-B_Result.md):
   * 2 new topping rows for `capricciosa` (../data/recipes.ts), per the Fresh Recipe Master
   * Catalog (data/recipes/pizza_master_catalog.json / ingredient_master_catalog.json). Follows
   * the exact same EP4/starterGrantOnly pattern as every Batch 1A/1B-A row above:
   * `unlockCondition: { minTotalStars: 0 }` (inert -- the Shop row is suppressed by
   * `starterGrantOnly` regardless), `starterGrantOnly: true` (first unit always free via
   * capricciosa's own Starter Grant), `restockQuantity` = capricciosa's own `minCount x 3`.
   * `pricePitz` reuses the existing tier convention (no new formula): `ham` matches
   * `sausage`/`bacon`'s premium-meat tier (140); `black-olive` matches `garlic`/`gorgonzola`'s
   * mid-tier flavor topping tier (90). `restockQuantity` uses capricciosa's own actually-shipped
   * `minCount` (ham x1, black-olive x2 -- see ../data/recipes.ts's own comment for why this
   * rebalances the Fresh Design audit's original x2/x3 proposal down to fit the existing
   * 8-slot player-reference ring ceiling), not the audit's pre-rebalance numbers. Emoji: no
   * exact Unicode glyph exists for either food, so
   * each reuses the closest distinct existing glyph convention `IngredientPieceVisual` already
   * relies on for every non-cheese ingredient -- `ham` uses the generic meat-on-bone glyph
   * (distinct from `bacon`'s strip glyph and `sausage`'s link glyph); `black-olive` reuses the
   * plain-shape-emoji convention `pepperoni` already established (a small round olive has no
   * dedicated glyph either, and `olive-oil` already owns the literal olive emoji), so it uses a
   * black circle -- a small, dark, round piece, distinct in color from `pepperoni`'s red circle.
   */
  {
    id: "ham",
    category: "topping",
    nameJa: "ハム",
    color: "#e0a3a0",
    emoji: "\u{1F356}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
    pricePitz: 140,
    restockQuantity: 3,
    starterGrantOnly: true,
  },
  {
    id: "black-olive",
    category: "topping",
    nameJa: "ブラックオリーブ",
    descriptionAliases: ["オリーブ"],
    color: "#2f2a22",
    emoji: "⚫",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
    pricePitz: 90,
    restockQuantity: 6,
    starterGrantOnly: true,
  },
  /**
   * Progression 2.0 W1 Integration I5a (docs/reports/TETO_PROGRESS2_W1_I5A_Result.md): the 7 W1
   * materials, registered in the catalog only. Appended last so the existing tray order and paging
   * are untouched.
   *
   * - Finite materials (`unlockCondition` present, so never an unlimited starter), sold only by
   *   the REC-04 material Shop (../logic/materialShop.ts). No legacy `pricePitz`/`restockQuantity`/
   *   `starterGrantOnly`: prices and packs come from the Discovery Ladder tier and k, never from
   *   these rows.
   * - Not obtainable yet: no shipped recipe uses them (k = 0) and the current Discovery Ladder
   *   does not contain them, so `materialOffer` is null -- no Shop row, no unlock notice, no
   *   entitlement. They become reachable when the W1 recipes and their ladder ship together.
   * - Visuals are the W1 Human Visual Gate authority (7/7 HUMAN_PASS): capers / clam /
   *   fresh-tomato draw their dedicated `pieceVisual` (their `emoji` is only the required text
   *   fallback and is never drawn); corn / eggplant / potato use their emoji (pineapple moved to a dedicated visual in Pilot E, #715).
   * - `fresh-tomato` is its own id (a slice), never an alias of `cherry-tomato` or `tomato-sauce`.
   */
  {
    id: "capers",
    category: "topping",
    nameJa: "ケッパー",
    color: "#6f7f35",
    emoji: "\u{1F7E2}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
    pieceVisual: "caper-cluster",
  },
  {
    id: "clam",
    category: "topping",
    nameJa: "あさり",
    color: "#c9b89a",
    emoji: "\u{1F9AA}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
    pieceVisual: "clam-valve",
  },
  {
    id: "corn",
    category: "topping",
    nameJa: "コーン",
    color: "#f5cf3a",
    emoji: "\u{1F33D}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  {
    id: "eggplant",
    category: "topping",
    nameJa: "ナス",
    color: "#62407b",
    emoji: "\u{1F346}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  {
    id: "fresh-tomato",
    category: "topping",
    nameJa: "トマト",
    descriptionAliases: ["フレッシュトマト"],
    color: "#d9432f",
    emoji: "\u{1F345}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
    pieceVisual: "tomato-slice",
  },
  {
    id: "pineapple",
    category: "topping",
    nameJa: "パイナップル",
    color: "#f3c623",
    emoji: "\u{1F34D}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
    pieceVisual: "pineapple-wedges", // Ingredient Icons 2.0 Pilot E (#715): two wedges of cut flesh instead of the whole-fruit 🍍 (🍍 is only the text fallback)
  },
  {
    id: "potato",
    category: "topping",
    nameJa: "じゃがいも",
    color: "#d9b77e",
    emoji: "\u{1F954}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  /**
   * Discovery 3.0 No.27 (pesto-pollo): the 30th ingredient, a finite ladder material like the W1
   * seven -- unlocked at appended ladder step 25 (`POST_W1_APPENDED_STEPS`), sold only by the
   * material Shop, so no legacy `pricePitz` / `restockQuantity` / `starterGrantOnly` (price and
   * pack come from the ladder tier and k, never from this row). Family `meat` lives in
   * ../data/ingredientTaxonomy.ts. Emoji reuses the existing plain-emoji convention (no dedicated
   * `pieceVisual`; no new display mechanic); the poultry glyph is distinct from `ham`'s 🍖.
   */
  {
    id: "chicken",
    category: "topping",
    nameJa: "チキン",
    color: "#d9a066",
    emoji: "\u{1F357}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  /**
   * Expansion Slice 1 (pesto-gamberi): the 31st ingredient, a finite ladder material like `chicken`
   * -- unlocked at appended ladder step 26 (T3: first purchase 100 / refill 50 Pitz, pack 30 from
   * k = 3 x pack-pizzas), sold only by the material Shop, so no legacy `pricePitz` /
   * `restockQuantity` / `starterGrantOnly`. Family `seafood` lives in ./ingredientTaxonomy.ts.
   * Drawn by the dedicated `shrimp-curl` visual (a peeled shrimp: a slim C-curl, pale-pink flesh, orange outline, no eyes / feelers / legs; Owner-approved over the shelled 🦐);
   * 🦐 is only the required text fallback; the seafood Hint class symbol is 🌊 (hintClassDisplay.ts, G18).
   */
  {
    id: "shrimp",
    category: "topping",
    nameJa: "エビ",
    descriptionAliases: ["えび"],
    color: "#f08a6b",
    emoji: "\u{1F990}",
    pieceVisual: "shrimp-curl",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  /**
   * Expansion Wave 2: three finite ladder materials (parsley at step 27; bell-pepper and zucchini
   * together at step 28; all T3, sold only by the material Shop -- price / pack derive from the
   * economy authority, so no legacy `pricePitz` / `restockQuantity` / `starterGrantOnly`).
   * Families live in ./ingredientTaxonomy.ts. Glyphs are distinct from every Hint class symbol (G18).
   */
  {
    id: "parsley",
    category: "topping",
    nameJa: "パセリ",
    color: "#3f8a3a",
    emoji: "\u{2618}\u{FE0F}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
    bakeRoastResistant: true,
  },
  {
    id: "bell-pepper",
    category: "topping",
    nameJa: "パプリカ",
    color: "#d8402f",
    emoji: "\u{1FAD1}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
    pieceVisual: "bell-pepper-quarter", // Ingredient Icons 2.0 Pilot E (#715): a red quarter (🫑 is only the text fallback)
  },
  {
    id: "zucchini",
    category: "topping",
    nameJa: "ズッキーニ",
    color: "#5c9a3c",
    emoji: "\u{1F952}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  /**
   * Expansion Slice 3 (pesto-trapanese): the 35th ingredient, a finite ladder material like `shrimp` --
   * unlocked at appended ladder step 29 (T3), sold only by the material Shop, so no legacy `pricePitz` /
   * `restockQuantity` / `starterGrantOnly`. Family `other` ("egg, nuts and sweets share `other`") lives in
   * ./ingredientTaxonomy.ts; 🥜 is the ingredient glyph, distinct from every Hint class symbol (G18).
   */
  {
    id: "almond",
    category: "topping",
    nameJa: "アーモンド",
    color: "#c89b6a",
    emoji: "\u{1F95C}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  /**
   * Expansion Batch 1 (baba-ganoush-pizza): the 36th ingredient, a finite ladder material like `almond` --
   * appended ladder step 30 (T4), material Shop only. Family `other` (./ingredientTaxonomy.ts). 🌰 is distinct
   * from `almond`'s 🥜 and from every Hint class symbol (G18).
   */
  {
    id: "pine-nuts",
    category: "topping",
    nameJa: "松の実",
    color: "#e6d3a3",
    emoji: "\u{1F330}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  /**
   * Expansion Batch 1 (prosciutto-funghi): finite ladder material, step 31 (T4). Family `meat`. 🍥 (pink swirl)
   * reads as thin-sliced cured ham and is distinct from `ham` 🍖 / `bacon` 🥓 and the meat class symbol 🥩 (G18).
   */
  {
    id: "prosciutto-crudo",
    category: "topping",
    nameJa: "生ハム",
    color: "#d9728a",
    emoji: "\u{1F365}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  /**
   * Expansion Batch 1 (veggie-supreme-pizza): finite ladder material, step 32 (T4). Family `vegetable`. Its own
   * ingredient, never `bell-pepper` (パプリカ): the Japanese names differ (ピーマン / パプリカ) and, since Pilot E (#715), green strips vs a red quarter are drawn by dedicated visuals
   * (the 🌶️ / 🫑 emoji are only text fallbacks), so the two cannot be confused in the tray, Shop or Dex.
   */
  {
    id: "green-pepper",
    category: "topping",
    nameJa: "ピーマン",
    color: "#4aa03a",
    emoji: "\u{1F336}\u{FE0F}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
    pieceVisual: "green-pepper-strips", // Ingredient Icons 2.0 Pilot E (#715): green strips instead of the red chilli 🌶️ (🌶️ is only the text fallback)
  },
  /** Expansion Batch 2: finite ladder material, step 33 (T4). Cheese category like every cheese (shared 🧀 convention, told apart by name / colour). */
  {
    id: "cashew-cheese",
    category: "cheese",
    nameJa: "カシューチーズ",
    color: "#efe3c2",
    emoji: "\u{1F9C0}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  /** Expansion Batch 2: finite ladder material, step 34 (T4). Family `meat`. 🟤 is distinct from `pepperoni` 🔴 / `sausage` / `ham` and the meat class symbol 🥩 (G18). */
  {
    id: "salami",
    category: "topping",
    nameJa: "サラミ",
    color: "#a8433a",
    emoji: "\u{1F7E4}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  /** Expansion Batch 2: finite ladder material, step 35 (T4). Family `vegetable`. Drawn by the dedicated `arugula-leaves` visual (a sprig of lobed leaves, Owner-approved on iPhone); `emoji` (🥗, not the vegetable class symbol 🥬, so it stays distinct from every herb glyph) is only the required text fallback. */
  {
    id: "arugula",
    category: "topping",
    nameJa: "ルッコラ",
    color: "#4f8a3a",
    emoji: "\u{1F957}",
    pieceVisual: "arugula-leaves",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  /** Expansion Batch 2: finite ladder material, step 36 (T4). Cheese category (shared 🧀 convention). */
  {
    id: "grana-padano",
    category: "cheese",
    nameJa: "グラナ・パダーノ",
    color: "#f1de9a",
    emoji: "\u{1F9C0}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  /** Expansion Batch 2: finite ladder material, step 37 (T4, with salmon / lemon). Cheese category (shared 🧀 convention). */
  {
    id: "cream-cheese",
    category: "cheese",
    nameJa: "クリームチーズ",
    color: "#fbf7ec",
    emoji: "\u{1F9C0}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
    // Ingredient Icons 2.0 Pilot D (#623, Style Lock §1b A): a foil-wrapped block SVG. A cheese with a `pieceVisual` draws it inside the `.pizza-cheese` wrapper
    // (Style Lock §0-6 / §4.4), so the generic white CSS circle is no longer used for it.
    pieceVisual: "cream-cheese-block",
  },
  /** Expansion Batch 2: finite ladder material, step 37 (T4). Family `fruit`. 🍋 is distinct from `pineapple` 🍍. */
  {
    id: "lemon",
    category: "topping",
    nameJa: "レモン",
    color: "#f2d338",
    emoji: "\u{1F34B}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  /** Expansion Batch 2: finite ladder material, step 37 (T4). Family `seafood`. 🍣 is distinct from `tuna` 🐟 / `anchovy` 🐠 / `shrimp` 🦐. */
  {
    id: "salmon",
    category: "topping",
    nameJa: "サーモン",
    color: "#f08a6c",
    emoji: "\u{1F363}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
    // Ingredient Icons 2.0 Pilot D (#623, Style Lock §1b A): a dedicated fillet SVG (orange body, white fat stripes, silver skin) replaces the 🍣 sushi emoji.
    // `emoji` stays as the text fallback (never drawn while `pieceVisual` is set).
    pieceVisual: "salmon-fillet",
  },
  /** Expansion Batch 3: finite ladder material, step 38 (T4). Family `seafood`. 🐡 distinct from `anchovy` 🐟 / `tuna` 🐠 / `salmon` 🍣 / `shrimp` 🦐 / `clam` 🦪 and the seafood class symbol 🌊 (G18). */
  {
    id: "salt-cod",
    category: "topping",
    nameJa: "塩ダラ",
    color: "#e9e4d6",
    emoji: "\u{1F421}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  /** Expansion Batch 3: finite ladder material, step 39 (T4). Family `vegetable`. 🫘 beans; family `vegetable` by the existing rule (plant produce: corn / potato precedent; `other` stays egg / nuts). */
  {
    id: "baked-beans",
    category: "topping",
    nameJa: "ベイクドビーンズ",
    color: "#b5562b",
    emoji: "\u{1FAD8}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  /** Expansion Batch 3: finite ladder material, step 40 (T4). Family `vegetable`. 🌴 palm; distinct from every other glyph (G18). */
  {
    id: "palm-heart",
    category: "topping",
    nameJa: "パルミット",
    color: "#efe6c4",
    emoji: "\u{1F334}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  /** Expansion Batch 3: finite ladder material, step 41 (T4). Family `vegetable`. 🥫 (a jar / can of preserved cabbage); distinct from the vegetable class symbol 🥬 (G18). */
  {
    id: "sauerkraut",
    category: "topping",
    nameJa: "ザワークラウト",
    color: "#e4e0a6",
    emoji: "\u{1F96B}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  /** Expansion Batch 3: finite ladder material, step 42 (T4). Family `meat`. 🐖 pig; distinct from `ham` 🍖 / `bacon` 🥓 / `sausage` 🌭 and the meat class symbol 🥩 (G18). */
  {
    id: "pork",
    category: "topping",
    nameJa: "豚肉",
    color: "#e3a08f",
    emoji: "\u{1F416}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  /** Expansion Batch 3: finite ladder material, step 43 (T4). Family `vegetable`. 🥦 (broccoli-rabe); distinct from the vegetable class symbol 🥬 and every other glyph (G18). */
  {
    id: "friarielli",
    category: "topping",
    nameJa: "フリアリエッリ",
    color: "#3f7a3a",
    emoji: "\u{1F966}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  /** Expansion Batch 4: finite ladder material, step 44 (T4). Cheese category like every cheese (shared 🧀 convention, told apart by name / colour); no cheese subdivision. */
  {
    id: "catupiry",
    category: "cheese",
    nameJa: "カトゥピリ",
    color: "#f7efd8",
    emoji: "\u{1F9C0}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  /** Expansion Batch 4: finite ladder material, step 45 (T4). Family `vegetable` (OD: jalapeno = vegetable). 🟩 green square: distinct from `green-pepper` / `bell-pepper` / the vegetable class symbol 🥬 (G18); Owner HV confirms the glyph on Preview. */
  {
    id: "jalapeno",
    category: "topping",
    nameJa: "ハラペーニョ",
    color: "#4d8f2f",
    emoji: "\u{1F7E9}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  /** Expansion Batch 4: finite ladder material, step 46 (T4). Cheese category like every cheese (shared 🧀 convention); no cheese subdivision. */
  {
    id: "feta",
    category: "cheese",
    nameJa: "フェタ",
    color: "#f4f1e6",
    emoji: "\u{1F9C0}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
    pieceVisual: "feta-cubes",
  },
  /** Expansion Batch 4: finite ladder material, step 47 (T4). Family `seafood` (OD: sardine = seafood). 🎏 carp streamer: distinct from `anchovy` 🐟 / `tuna` 🐠 / `salmon` 🍣 / `salt-cod` 🐡 and the seafood class symbol 🌊 (G18); Owner HV confirms the glyph on Preview. */
  {
    id: "sardine",
    category: "topping",
    nameJa: "イワシ",
    color: "#9db4c4",
    emoji: "\u{1F38F}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  /** Expansion Batch 5: finite ladder material, step 48 (T4). Cheese category like every cheese (shared 🧀 convention, told apart by name / colour); no cheese subdivision. */
  {
    id: "ricotta",
    category: "cheese",
    nameJa: "リコッタ",
    color: "#f6f2e4",
    emoji: "\u{1F9C0}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
    pieceVisual: "ricotta-mound",
  },
  /** Expansion Batch 5: finite ladder material, step 49 (T4). Family `meat` (Owner: hot-dog = meat, never `other`: OD-DH4-2-9). 🍢 oden skewer: distinct from `sausage` 🌭 (an ingredient glyph is never reused) and from every class symbol (G18); Owner HV confirms the glyph on Preview. */
  {
    id: "hot-dog",
    category: "topping",
    nameJa: "ホットドッグ",
    color: "#c0583c",
    emoji: "\u{1F362}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
    iconVisual: "hot-dog-in-bun",
    pieceVisual: "hot-dog-slices",
  },
  /** Batch 6 PR-2 (#420): finite ladder material, step 50 (T4), unlocked by the Ladder alone. Family `vegetable`. 🥑 is the real avocado glyph. */
  {
    id: "avocado",
    category: "topping",
    nameJa: "アボカド",
    color: "#6f8f3a",
    emoji: "\u{1F951}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  /** Batch 6 PR-2 (#420): finite ladder material, step 50 (T4), star-gated at 120 cumulative stars (OD-420-1; the gate lives on the Ladder step's `starGates`, NOT on `unlockCondition`, which stays inert like every Ladder material). Cheese category (shared 🧀 convention, told apart by name / colour). */
  {
    id: "goat-cheese",
    category: "cheese",
    nameJa: "ヤギのチーズ",
    color: "#f4f1e6",
    emoji: "\u{1F9C0}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  /** Batch 6 PR-2 (#420): finite ladder material, step 51 (T4), unlocked by the Ladder alone. Family `vegetable`. 🌱 (Owner-specified; shares the glyph with `rosemary`, told apart by name / colour; Owner HV confirms on Preview). */
  {
    id: "artichoke",
    category: "topping",
    nameJa: "アーティチョーク",
    color: "#8a9a5b",
    emoji: "\u{1F331}",
    /** Ingredient Icons 2.0 herbs (Owner R2 decision 2026-11-06; provisional adoption, final = 390x844 / 360x800 + iPhone HV). */
    pieceVisual: "artichoke-quarter",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  /** Batch 6 PR-2 (#420): finite ladder material, step 51 (T4), star-gated at 130 cumulative stars (OD-420-1; gate on the Ladder step's `starGates`). Family `vegetable`. 🍃 (Owner-specified; shares the glyph with `oregano`, told apart by name / colour; Owner HV confirms on Preview). */
  {
    id: "spinach",
    category: "topping",
    nameJa: "ほうれん草",
    color: "#2f6b2f",
    emoji: "\u{1F343}",
    /** Ingredient Icons 2.0 herbs (Owner R2 decision 2026-11-06; provisional adoption, final = 390x844 / 360x800 + iPhone HV). */
    pieceVisual: "spinach-leaves",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  /** Batch 7a (OD-B7-1): finite ladder material, step 52 (T4), unlocked by the Ladder alone. Family `herb`. 🍀 is a provisional glyph (no apt unused emoji; shares nothing with any ingredient or class symbol, G18-checked); a dedicated SVG may follow. */
  {
    id: "mint",
    category: "topping",
    nameJa: "ミント",
    color: "#4f9a58",
    emoji: "\u{1F340}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
    bakeRoastResistant: true,
  },
  /** Batch 7a (OD-B7-1): finite ladder material, step 53 (T4), unlocked by the Ladder alone. Family `meat`. 🐑 is the real sheep glyph. */
  {
    id: "lamb",
    category: "topping",
    nameJa: "ラム",
    color: "#b5543f",
    emoji: "\u{1F411}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  /** Batch 7a (OD-B7-1): finite ladder material, step 53 (T4), unlocked by the Ladder alone (the cohort key of new-zealand-lamb-pizza: the last of the step's materials). Family `vegetable`. 🍠 is the real sweet-potato glyph. */
  {
    id: "sweet-potato",
    category: "topping",
    nameJa: "さつまいも",
    color: "#a8553a",
    emoji: "\u{1F360}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  /** Batch 8b (OD-B8-2, amended by the PR #580 Owner Decision): finite ladder material, step 54 (T4), unlocked by the Ladder alone (no star gate, OD-B8-1). Family `herb`. Drawn by the dedicated `shiso-leaf` visual (a green leaf); `emoji` is only the required, never-displayed text fallback (G18 keeps it unique). */
  {
    id: "shiso",
    category: "topping",
    nameJa: "大葉",
    color: "#3f8f4a",
    emoji: "\u{1F342}",
    pieceVisual: "shiso-leaf",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
    bakeRoastResistant: true,
  },
  /** Batch 8b (OD-B8-2, amended by the PR #580 Owner Decision): finite ladder material, step 54 (T4), unlocked by the Ladder alone (the cohort key of shirasu-pizza: the last of the step's materials). Family `seafood`. Drawn by the dedicated `whitebait-school` visual (small white fish); `emoji` is only the required, never-displayed text fallback (G18 keeps it unique). */
  {
    id: "whitebait",
    category: "topping",
    nameJa: "しらす",
    color: "#e6e1d3",
    emoji: "\u{26AA}",
    pieceVisual: "whitebait-school",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  /** New Sauces Phase A (Issue #578, Owner 2026-10-23): finite ladder material, step 55 (T4), unlocked by the Ladder alone (no star gate); the cohort key of `flammkuchen`. A spread sauce painted in the SAUCE step (the existing PAINT gesture). Sauces carry no topping family (ingredientTaxonomy is topping-only). Price / refill come from the T4 tier (materialShop.ts), not from per-ingredient fields. `color` `#fffdf8` is PROVISIONAL until the Owner HV on a real device (a near-white on the pale-gold dough: measured dE 13.7-36.9 against the dough at alpha 0.46-0.85, so no olive-oil style filter). `emoji` is only the text fallback. */
  {
    id: "fromage-blanc-sauce",
    category: "sauce",
    nameJa: "フロマージュブランソース",
    color: "#fffdf8",
    emoji: "\u{1F95B}",
    placement: "spread",
    unlockCondition: { minTotalStars: 0 },
  },
  /** New Sauces Phase B-1 (Issue #578, Owner 2026-10-23): finite ladder material, a material of the step after 55 (T4), unlocked by the Ladder alone (no star gate). A spread sauce painted in the SAUCE step (the existing PAINT gesture); the recipe that uses it is `sichuan-eggplant-pizza`. Sauces carry no topping family. Price / refill come from the T4 tier (materialShop.ts). `color` `#8a2b1c` (a dark red-brown) is PROVISIONAL until the Owner HV on a real device (the raw colour is dE ~22 from tomato-sauce `#c73b2e`; a lighter red such as `#a8321f` would be dE ~10 and is not used). `emoji` is only the text fallback (G18 keeps it unique). Its PIZZA DB use (painted before the bake) is a provisional assumption, not confirmed. */
  {
    id: "doubanjiang",
    category: "sauce",
    nameJa: "豆板醤",
    color: "#8a2b1c",
    emoji: "\u{1FAD9}",
    placement: "spread",
    unlockCondition: { minTotalStars: 0 },
  },
  /** New Sauces Phase B-1 (Issue #578, OD-B9-3): finite ladder material, the same step as `doubanjiang` (T4, no star gate; the step's last material = the Research cohort key of `sichuan-eggplant-pizza`). Family `herb` (L1 only, in ingredientTaxonomy.ts), size class `xs`. Drawn by the dedicated `green-onion-slices` visual (small ring slices); `emoji` is only the required, never-displayed text fallback (G18 keeps it unique). Placed BEFORE the bake is a provisional assumption (the original was not confirmed). */
  {
    id: "green-onion",
    category: "topping",
    nameJa: "青ねぎ",
    color: "#7fae4a",
    emoji: "\u{1F33E}",
    pieceVisual: "green-onion-slices",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
    bakeRoastResistant: true,
  },
  /** Expansion Batch 10 PR-1 (docs/decisions/TETO_EXPANSION-BATCH-10_PR1_OWNER-DECISIONS.md): finite ladder material, step 57 (T4, no star gate), the sole material of curry-pizza-japan's step. A NEW spread sauce painted in the SAUCE step (the existing PAINT gesture). Colour #d9892b is Owner-approved but PROVISIONAL (confirmed on a real device in HV). The base of all four curry recipes (curry-pizza-japan listed in the matrix; rendang / tandoori-paneer are a GAMEPLAY ASSUMPTION, D-B3). */
  {
    id: "curry-ketchup",
    category: "sauce",
    nameJa: "カレーケチャップ",
    color: "#d9892b",
    emoji: "\u{1F35B}",
    placement: "spread",
    unlockCondition: { minTotalStars: 0 },
  },
  /** Batch 10 PR-1: finite ladder material, step 58 (T4), the sole material of rendang-pizza's step (introduces beef on the ordinary side). Family `meat`. Provisional name. Drawn by the dedicated `beef-slices` visual (PR-2 late4, provisional adoption; the final adoption is the 390x844 / 360x800 HV); `emoji` is only the required, never-displayed text fallback. */
  {
    id: "beef",
    category: "topping",
    nameJa: "牛肉",
    color: "#8c3a2e",
    emoji: "\u{1F404}",
    pieceVisual: "beef-slices",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  /** Batch 10 PR-1: finite ladder material, step 59 (T4), first of currywurst's two materials. Family `spice`. Provisional name. Drawn by the dedicated `paprika-powder-pile` visual (a small red powder mound, Ingredient Visual V1, provisional adoption; the final adoption is the 390x844 / 360x800 HV); `emoji` is only the required, never-displayed text fallback. */
  {
    id: "paprika-powder",
    category: "topping",
    nameJa: "パプリカパウダー",
    descriptionAliases: ["パプリカ"],
    color: "#c2411f",
    emoji: "\u{1F7E7}",
    pieceVisual: "paprika-powder-pile",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  /** Batch 10 PR-1: finite ladder material, step 59 (T4), the last material of currywurst's step (= its Research cohort key). Family `meat`. Provisional name. Drawn by the dedicated `wurstel-links` visual (two scored, pale-orange sausages, Ingredient Visual V1, provisional adoption; the final adoption is the HV); `emoji` is only the required, never-displayed text fallback. */
  {
    id: "wurstel",
    category: "topping",
    nameJa: "ヴルステル",
    color: "#b8553f",
    emoji: "\u{1F32F}",
    pieceVisual: "wurstel-links",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  /** Batch 10 PR-1: finite ladder material, step 60 (T4), the sole material of tandoori-paneer-pizza's step. Cheese category (shared cheese convention, no family). Provisional name. */
  {
    id: "paneer",
    category: "cheese",
    nameJa: "パニール",
    color: "#f6f1de",
    emoji: "\u{1F9C0}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  /** Batch 10 PR-1: finite ladder material, step 61 (T4), first of cuban-pizza's three materials. A NEW spread sauce (Owner: `sauce`, PAINT). Colour is PROVISIONAL (a yellow-brown close to curry-ketchup, dE ~27; compared in HV). */
  {
    id: "mustard",
    category: "sauce",
    nameJa: "マスタード",
    color: "#d4b020",
    emoji: "\u{1F7E1}",
    placement: "spread",
    unlockCondition: { minTotalStars: 0 },
  },
  /** Batch 10 PR-1: finite ladder material, step 61 (T4). Family `vegetable` (Owner). Drawn by the dedicated `pickle-slices` visual (a wavy-cut round slice and a whole gherkin, Ingredient Visual V1, provisional adoption; the final adoption is the HV); `emoji` is only the required, never-displayed text fallback. */
  {
    id: "pickles",
    category: "topping",
    nameJa: "ピクルス",
    color: "#7a8f2a",
    emoji: "\u{1F348}",
    pieceVisual: "pickle-slices",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  /** Batch 10 PR-1: finite ladder material, step 61 (T4), the last material of cuban-pizza's step (= its Research cohort key). Cheese category (shared cheese convention, no family). Provisional name. */
  {
    id: "swiss-cheese",
    category: "cheese",
    nameJa: "スイスチーズ",
    color: "#f1dfa0",
    emoji: "\u{1F9C0}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  /**
   * B11 S1 (PROVISIONAL SPEC, ORIGINAL NOT CONFIRMED; GAMEPLAY ASSUMPTION): finite ladder material, step 62 (T4, no star gate), the sole material of boscaiola's step (key recipe; porcini-pizza shares it, REC-04 tie-break by recipe id). Family `vegetable` (L1 only).
   * Drawn by the dedicated `porcini-slice` visual (a lengthwise slice: a brown cap over a thick pale stem; provisional adoption, the final adoption is the 390x844 / 360x800 HV), kept apart from the plain `mushroom`; `emoji` is only the required, never-displayed text fallback (G18 keeps it unique).
   */
  {
    id: "porcini",
    category: "topping",
    nameJa: "ポルチーニ",
    color: "#9a6b3f",
    emoji: "\u{1FAB5}",
    pieceVisual: "porcini-slice",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  /**
   * B11 S1 (PROVISIONAL SPEC, ORIGINAL NOT CONFIRMED; GAMEPLAY ASSUMPTION): finite ladder material, step 63 (T4, no star gate), the sole material of pescatore's step. Family `seafood` (L1 only).
   * Drawn by the dedicated `mussel-shell` visual (an elongated dark shell with an orange body; provisional adoption, the final adoption is the HV), kept apart from the round pale `clam`; `emoji` is only the required, never-displayed text fallback (G18 keeps it unique).
   */
  {
    id: "mussel",
    category: "topping",
    nameJa: "ムール貝",
    color: "#2f3a52",
    emoji: "\u{1F41A}",
    pieceVisual: "mussel-shell",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  /**
   * Expansion Batch 12 (PROVISIONAL SPEC, ORIGINAL NOT CONFIRMED; GAMEPLAY ASSUMPTION): finite ladder material, step 64 (T4, no star gate), the sole material of pizza-alla-norma's step. Cheese category like every cheese (shared 🧀 convention; no cheese subdivision, so no topping family row).
   * Drawn by the dedicated `ricotta-salata-shavings` visual (thin curled white shavings with a dry grated look), kept apart from the round `ricotta` mound and the boxy `feta` cubes; `color` is PROVISIONAL until the 390x844 / 360x800 HV.
   */
  {
    id: "ricotta-salata",
    category: "cheese",
    nameJa: "リコッタサラータ",
    color: "#f1ecdc",
    emoji: "\u{1F9C0}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
    pieceVisual: "ricotta-salata-shavings",
  },
  /**
   * Expansion Batch 13 (Issue #708; PROVISIONAL SPEC, ORIGINAL NOT CONFIRMED; GAMEPLAY ASSUMPTION): finite ladder material, step 65 (T4, no star gate), the sole material of potato-mayo-pizza's step. Owner decision 2026-10-30: a topping (scatter) -- not a sauce -- family `spice`, size class `s`.
   * Drawn by the dedicated `mayo-drop` visual (a cream teardrop; iPhone HV 2026-10-31 found the first zigzag read as the letter M, Owner decision \"案A\"). In the TOPPING step it is placed by one stroke across the dough = one piece (../logic/squeeze.ts); a tap places the single droplet. `color` is PROVISIONAL until the 390x844 / 360x800 HV.
   */
  {
    id: "mayo",
    category: "topping",
    nameJa: "マヨネーズ",
    color: "#fff6dc",
    emoji: "\u{1F9F4}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
    pieceVisual: "mayo-drop",
  },
  /**
   * Expansion Batch 14 (Issue: none, Owner-directed; PROVISIONAL SPEC, ORIGINAL NOT CONFIRMED; GAMEPLAY ASSUMPTION): finite ladder material, step 66 (T4, no star gate), the sole material of moussaka-style-pizza's step.
   * Owner decision: a topping (scatter) -- not a sauce -- family `spice`, size class `s`, colour `#b9733a` (PROVISIONAL until the 390x844 / 360x800 HV), drawn as a powder pile (`cinnamon-powder-pile`, the `paprika-powder-pile` grammar in a lighter, flatter brown).
   * `emoji` 🍪 is only the required, never-displayed text fallback (G18: not the spice family symbol 🧂, and no other ingredient uses it). When the cinnamon is added (before or after the bake) is NOT confirmed against the original; it is placed in the TOPPING step.
   */
  {
    id: "cinnamon",
    category: "topping",
    nameJa: "シナモン",
    color: "#b9733a",
    emoji: "\u{1F36A}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
    pieceVisual: "cinnamon-powder-pile",
  },  /**
   * Expansion Batch 16 (Issue #736; PROVISIONAL SPEC, ORIGINAL (pizzadb.jp) NOT CONFIRMED; GAMEPLAY ASSUMPTION): finite ladder material, ordinary step 67 (T4, no star gate), the sole material of ume-shiso-pizza's step.
   * Owner decision (2026-11-03): a spread SAUCE painted in the SAUCE step (the existing PAINT gesture) -- the matrix names 梅肉 (plum flesh; the canonicalizer's id `umeboshi-paste`) and leaves the sauce field 'その他' unspecified, and reading 梅肉 as
   * the sauce is a B16-only provisional exception. A sauce carries no topping family (so no ingredientTaxonomy row; 梅肉 is not meat: `false_friend_not_meat`). Colour `#b8405a` and the emoji 🍑 (a sauce shows its emoji; G18: no other ingredient uses it)
   * are PROVISIONAL until the 390x844 / 360x800 HV.
   */
  {
    id: "umeboshi-paste",
    category: "sauce",
    nameJa: "梅肉",
    color: "#b8405a",
    emoji: "\u{1F351}",
    placement: "spread",
    unlockCondition: { minTotalStars: 0 },
    // Issue #739 (Owner P1, 2026-11): a paste dab with a plum blossom instead of the 🍑 (which read as a peach on the 390x844 / 360x800 HV). `emoji` stays only as the required text fallback (G18 keeps it unique). Presentation only.
    pieceVisual: "umeboshi-paste-dab",
  },  /**
   * Expansion Batch 17 (Issue #741; PROVISIONAL SPEC, ORIGINAL (pizzadb.jp) NOT CONFIRMED; GAMEPLAY ASSUMPTION): finite ladder material, ordinary step 68 (T4, no star gate), the sole material of goulash-pizza's step.
   * Owner decision (2026-11-03): a spread SAUCE painted in the SAUCE step (the existing PAINT gesture) -- the matrix names サワークリーム and leaves the sauce field 'その他' unspecified, and reading it as the sauce is a B17-only provisional exception.
   * A sauce carries no topping family (no ingredientTaxonomy row). Colour `#f1ecdc` is PROVISIONAL (a white sauce cannot reach DeltaE 20 against fromage-blanc-sauce `#fffdf8`, so the chip is told apart by its dedicated dab, plan A: a swirl with a peak, and the label).
   * `emoji` 🍦 is only the required text fallback (G18: not 🥣, which tahini uses; no other ingredient uses it).
   */
  {
    id: "sour-cream",
    category: "sauce",
    nameJa: "サワークリーム",
    color: "#f1ecdc",
    emoji: "\u{1F366}",
    placement: "spread",
    unlockCondition: { minTotalStars: 0 },
    pieceVisual: "sour-cream-dab",
  },
  /**
   * Expansion Batch 18 (Issue #748): `cilantro` PROMOTED from the late-only catalog (BBQ Chicken, #611 / #679) to an ordinary finite ladder material, ordinary step 69 (T4, no star gate). Same id, colour, emoji and dedicated `cilantro-leaf` visual
   * (Owner Final Design Gate 2026-10-27); family `herb` (ingredientTaxonomy.ts) and size class `xs` (toppingSizeClass.ts) moved with it. Saved stock / Dex / entitlements keyed by the id are unaffected. `emoji` is only the required, never-displayed
   * text fallback (G18 keeps it unique). Used BEFORE the bake by baingan-bharta-pizza and reina-pepiada-pizza (GAMEPLAY ASSUMPTION); bbq-chicken-pizza still sprinkles it AFTER the bake (POST_BAKE).
   */
  {
    id: "cilantro",
    category: "topping",
    nameJa: "パクチー",
    color: "#6cae3e",
    emoji: "\u{1F33C}",
    pieceVisual: "cilantro-leaf",
    placement: "scatter",
    bakeRoastResistant: true,
    unlockCondition: { minTotalStars: 0 },
  },
  /**
   * Expansion Batch 19 (Issue #774; PROVISIONAL SPEC, ORIGINAL NOT CONFIRMED): `burrata` (ブッラータ, Owner D1), a cheese; ordinary ladder step 70 (T4, no star gate), the key material of pesto-burrata-pizza (pizza-alla-crudaiola uses it too).
   * Dedicated art `burrata-torn-ball` (candidate C, a ball torn open with the cream showing; Owner R2 decision D5, 2026-11-06). `color` is a PROVISIONAL value (Preview HV adjusts it). `emoji` is only the required, never-displayed text fallback
   * (cheeses share the 🧀 convention, told apart by name / art). The matrix spelling 「ブラータ」 is a search alias only.
   */
  {
    id: "burrata",
    category: "cheese",
    nameJa: "ブッラータ",
    color: "#fdf9ee",
    emoji: "\u{1F9C0}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
    pieceVisual: "burrata-torn-ball",
  },
  /**
   * Expansion Batch 20-A (Issue #790; PROVISIONAL SPEC, ORIGINAL NOT CONFIRMED): `honey` (はちみつ), a finite ladder material (ordinary step 71, T4, no star gate), the SECOND sauce layer of pesto-noci-pizza (Owner 2026-11-08: honey is a
   * pre-bake second sauce layer, provisional). A spread sauce painted in the SAUCE step with the existing PAINT gesture (a plain, non-oil layer; the olive-oil CSS treatment does not apply). Sauces carry no topping family. `color` `#e8a93a` (amber)
   * is PROVISIONAL until the Owner HV on a real device. `emoji` is the tray / shop chip face (a sauce has no dedicated art; 🍯 is already miso-sauce's, so G18 keeps this one unique with the bee).
   */
  {
    id: "honey",
    category: "sauce",
    nameJa: "はちみつ",
    color: "#e8a93a",
    emoji: "\u{1F41D}",
    placement: "spread",
    unlockCondition: { minTotalStars: 0 },
  },
  /**
   * Expansion Batch 20-A (Issue #790; PROVISIONAL SPEC, ORIGINAL NOT CONFIRMED): `walnut` (くるみ), a finite ladder material (ordinary step 71, same step as honey), a scatter topping; Hint 5.0 family `spice` (provisional, Owner 2026-11-08), size class `s`.
   * Dedicated art `walnut-kernel` = the unwired #777 component, wired here unchanged (raw palette; the shared bake filter does the baking). `color` is PROVISIONAL. `emoji` is only the required, never-displayed text fallback (🌰 is pine-nuts', so G18 keeps this one unique).
   */
  {
    id: "walnut",
    category: "topping",
    nameJa: "くるみ",
    color: "#9a6a3c",
    emoji: "\u{1F9C6}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
    pieceVisual: "walnut-kernel",
  },
  /**
   * Expansion Batch 22 (#780; PROVISIONAL SPEC, ORIGINAL NOT CONFIRMED; Owner 2026-11-09): `brie` (ブリーチーズ), a finite ladder material (ordinary step 73, T4, no star gate), a scatter cheese (no topping family), size class `l` (Owner: like mozzarella / feta / cheddar).
   * Dedicated art `brie-wedge` = the #797 staged glyph (src/components/stagedGlyphs/, PROVISIONAL), wired here; so the `emoji` is only the hidden text fallback (G18 keeps it unique). `color` follows the glyph fill and is PROVISIONAL.
   */
  {
    id: "brie",
    category: "cheese",
    nameJa: "ブリーチーズ",
    color: "#f6edc6",
    emoji: "\u{1F315}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
    pieceVisual: "brie-wedge",
  },
  /**
   * Expansion Batch 22 (#780; PROVISIONAL SPEC, ORIGINAL NOT CONFIRMED; Owner 2026-11-09): `buffalo-sauce` (バッファローソース), a finite ladder material (ordinary step 72, T4, no star gate), the PRIMARY sauce of buffalo-chicken, painted BEFORE the bake with the existing PAINT gesture
   * (Owner: a pre-bake PAINT sauce, NOT a post-bake liquid and NOT on the M7 allow-list). Sauces carry no topping family. No dedicated art: the `emoji` (🦬, Owner-accepted provisionally) IS DISPLAYED as the tray / shop chip face. `color` `#ec5a12` (Owner-approved value) keeps dE >= 25 from every other sauce (measured:
   * tomato-sauce 26.0, curry-ketchup 31.3, doubanjiang 42.8). PROVISIONAL until the Owner HV on a real device.
   */
  {
    id: "buffalo-sauce",
    category: "sauce",
    nameJa: "バッファローソース",
    color: "#ec5a12",
    emoji: "\u{1F9AC}",
    placement: "spread",
    unlockCondition: { minTotalStars: 0 },
  },
  /**
   * Expansion Batch 23 (#780; PROVISIONAL SPEC, ORIGINAL NOT CONFIRMED; Owner 2026-11-10): `apple` (りんご), a finite ladder material (ordinary step 74, T4, no star gate), a scatter topping, family `fruit`, size class `s`. Dedicated art `apple-dessert` = the B23 dessert glyph (src/components/dessertGlyphs/, PROVISIONAL),
   * wired here; so the `emoji` is only the hidden text fallback (G18 keeps it unique). `color` follows the glyph fill and is PROVISIONAL. The Owner's priority HV item: small-size legibility on the pizza.
   */
  {
    id: "apple",
    category: "topping",
    nameJa: "りんご",
    color: "#d9453a",
    emoji: "\u{1F34E}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
    pieceVisual: "apple-dessert",
  },
  // Expansion Batch 24 (#780; train spec `T24-R1`, generated by tools/train-kit -- PROVISIONAL SPEC, GAMEPLAY ASSUMPTION unless its Result Report says otherwise): aji-amarillo, chutney, cucumber, peanut-sauce, peking-duck, spicy-salami, squid, sweet-bean-sauce
  {
    id: "aji-amarillo",
    category: "sauce",
    nameJa: "アヒアマリージョ",
    color: "#ffe60f",
    emoji: "\u{1F7E8}",
    placement: "spread",
    unlockCondition: { minTotalStars: 0 },
  },
  {
    id: "chutney",
    category: "sauce",
    nameJa: "チャツネ",
    color: "#876e00",
    emoji: "\u{1F96D}",
    placement: "spread",
    unlockCondition: { minTotalStars: 0 },
  },
  {
    id: "cucumber",
    category: "topping",
    nameJa: "きゅうり",
    color: "#7fae5a",
    emoji: "\u{1F95D}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  {
    id: "peanut-sauce",
    category: "sauce",
    nameJa: "ピーナッツソース",
    color: "#faa078",
    emoji: "\u{1F944}",
    placement: "spread",
    unlockCondition: { minTotalStars: 0 },
  },
  {
    id: "peking-duck",
    category: "topping",
    nameJa: "北京ダック",
    color: "#a6542b",
    emoji: "\u{1F986}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  {
    id: "spicy-salami",
    category: "topping",
    nameJa: "サラミピカンテ",
    descriptionAliases: ["サラミ"],
    color: "#b3261e",
    emoji: "\u{1F352}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  {
    id: "squid",
    category: "topping",
    nameJa: "イカ",
    color: "#e8dccb",
    emoji: "\u{1F419}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
  },
  {
    id: "sweet-bean-sauce",
    category: "sauce",
    nameJa: "甜麺醤",
    color: "#50001e",
    emoji: "\u{1F7EA}",
    placement: "spread",
    unlockCondition: { minTotalStars: 0 },
  },


  // Expansion Batch 25 independent (#780; train spec `T25-R2c-independent`, generated by tools/train-kit -- PROVISIONAL SPEC, GAMEPLAY ASSUMPTION unless its Result Report says otherwise): cauliflower
  {
    id: "cauliflower",
    category: "topping",
    nameJa: "カリフラワー",
    color: "#f1ead2",
    emoji: "\u{1FAB8}",
    placement: "scatter",
    unlockCondition: { minTotalStars: 0 },
    pieceVisual: "cauliflower-floret",
  },
];

/**
 * Every ingredient the running build knows: `BASE_INGREDIENTS` plus the late-only ingredients when the build-time late catalog is
 * enabled (./lateCatalog.ts); with it off (Production) this is `BASE_INGREDIENTS` itself.
 */
export const INGREDIENTS: Ingredient[] = mergeLate(BASE_INGREDIENTS, LATE_INGREDIENTS, lateCatalogEnabled()) as Ingredient[];

export const CATEGORY_ORDER: IngredientCategory[] = ["sauce", "cheese", "topping"];

// Player-facing role labels. `topping` reads 「具材」 (OD-4; the internal id is unchanged). Natural-language uses of
// 「トッピング」 elsewhere (Hint / Research copy, dialogue) are separate strings and are deliberately not touched.
export const CATEGORY_LABEL: Record<IngredientCategory, string> = {
  sauce: "ソース",
  cheese: "チーズ",
  topping: "具材",
};

// Progression 2.0 I4b-4: `EARLY_GAME_HINT_THRESHOLD` (the Shop's old "レシピを解放すると…" hint
// cutoff) was removed -- the Shop now shows the Discovery Ladder progress line instead
// (../logic/materialShop.ts's `nextMaterialHint`).

export function getIngredient(id: string): Ingredient | undefined {
  return INGREDIENTS.find((i) => i.id === id);
}

export function ingredientsByCategory(category: IngredientCategory): Ingredient[] {
  return INGREDIENTS.filter((i) => i.category === category);
}

/**
 * Phase 4A-1B Human Feel Fix 2: the Ingredient Palette (`IngredientTray.tsx`) is a fixed
 * 3x2 grid with no scrolling -- scrolling the tray and dragging a piece onto the pizza were
 * two touch gestures competing for the same swipe, which iPhone testing pinned as the actual
 * cause of "feels unresponsive" (not the drag tuning Fix 1 already shipped). Every category
 * today owns <=6 ingredients so this cap is a no-op in practice, but it's enforced
 * unconditionally so a future category (or the 7th `onion`-style unlock) can't silently
 * regress back into needing scroll. This is also the constant a future "seat at most N
 * ingredients on the countertop" loadout feature (see
 * docs/design/PIZZA_GAME_Phase4A-1B_Ingredient-Palette-Fixed-Grid_Design.md) is expected to
 * reuse for its own cap, rather than inventing a second one.
 */
export const MAX_INGREDIENT_PALETTE_SLOTS = 6;

/**
 * EP4 (Economy & Progression 1.0, Starter Stock): only `tomato-sauce`/`mozzarella`/`basil`
 * remain Starter Set now -- Margherita's own three ingredients, permanently unlimited by design
 * (see docs/reports/TETO_ECONOMY-PROGRESSION_EP4_Starter-Stock_Result.md), never touched by this
 * revision even though several of them (`tomato-sauce`, `mozzarella`) are also required by other,
 * lockable recipes. Every other pre-EP4 Starter ingredient (mushroom/garlic/oregano/egg/pesto/
 * cherry-tomato/olive-oil/gorgonzola/parmigiano/fontina) now has its own `unlockCondition` and is
 * OWNED only via its governing recipe's Starter Grant (../state/starterStock.ts), not
 * unconditionally. Still derived from `unlockCondition` being absent rather than a
 * hand-maintained id list, so this set shrinks/grows automatically as ingredient data changes --
 * nothing here needed to change for EP4 itself, only the ingredient data above did.
 */
export const STARTER_INGREDIENT_IDS: readonly string[] = INGREDIENTS.filter(
  (i) => !i.unlockCondition,
).map((i) => i.id);
