/**
 * Phase 4A-1A (Post-Codex-Fix): Reference Pizza data.
 *
 * Prototype target is Margherita's tomato sauce only (Mozzarella/Basil reference matching
 * are explicitly deferred to Phase 4A-1B -- see the Phase 4A-1A result report's Scope
 * Guard section).
 *
 * IMPORTANT -- these are NOT real-world quantities. The PIZZA DB backing this game has no
 * quantity evidence for any ingredient (no grams/ml, no volume), so `quantity`/`coverage`
 * below are internal, normalized [0, 1] game-balance targets in the same unit as
 * `SauceMetrics` (../logic/sauceField.ts) and `SAUCE_MAX_QUANTITY` (../logic/sauceQuantity.ts)
 * -- chosen purely so the Reference UI and shadow scoring have something to compare the
 * player's sauce against. Never add a grams/ml field here, and never register one of these
 * numbers as a "canonical fact" about the dish.
 *
 * Codex Broad Review MUST FIX 6 (Reachable Reference): picking `quantity`/`coverage` as two
 * independent round numbers risked describing a combination the field model can't actually
 * produce together (`computeSauceMetrics`'s quantity and coverage are related, not free
 * variables). Instead, `IDEAL_MARGHERITA_SAUCE_FIXTURE` below is a concrete, literally
 * paintable deposit sequence -- concentric rings covering the dough evenly while leaving a
 * bare rim margin, exactly the "spread it edge to edge, not to the crust" description the
 * Reference popover shows -- and the target is *derived* from that fixture's own computed
 * metrics, not the other way around. Reachability is therefore true by construction: see
 * referencePizza.test.ts's "Reference fixture -> target within tolerance -> high shadow
 * similarity" test, which would fail immediately if this ever drifted out of sync (e.g. a
 * future sauceField.ts tuning change).
 *
 * B2 (see docs/reports/TETO_SCORING2-B2_REFERENCE-COVERAGE_Result.md): the types below
 * (`ReferencePizza.recipeId`, `ReferencePieceGroup.ingredientId`) are widened past
 * Margherita-only so other recipes' Reference data can use this same shape, and the ideal
 * sauce fixture is exposed as a generic, ingredient-agnostic builder
 * (`buildIdealSauceFixture`/`computeMechanicalSauceReference`) reusable for any recipe's sauce
 * target. Coverage itself (`getReferencePizza`) is now all 7 recipes (PART A + PART C1 +
 * PART C2) -- see that function's own doc comment for the review trail behind each entry.
 */
import { computeSauceMetrics, type SauceDepositLike, type SauceMetrics } from "../logic/sauceField";
import { SAUCE_RATE_PER_TICK } from "../logic/sauceQuantity";
import { isGatedOffRecipeId } from "./lateCatalog";
import type { RecipeId } from "./recipes";
import { getRecipeSauceProfile, type NoSauceRecipeId } from "./recipeSauceProfiles";

export type InteractionFamily =
  | "SPREAD"
  | "HOLD_SCATTER"
  | "TAP_PLACE"
  | "SPRINKLE"
  | "DRIZZLE"
  | "SPECIAL"
  | "NON_INTERACTIVE";

export interface ReferencePieceGroup {
  /** Any topping ingredient id (not just Margherita's mozzarella/basil) -- B2 (Scoring 2.0
   *  Reference coverage, see docs/reports/TETO_SCORING2-B2_REFERENCE-COVERAGE_Result.md)
   *  widened this from a Margherita-only union so future recipes' reviewed piece groups can
   *  use this same type without another type-level change. Widening this field alone adds no
   *  new Reference data -- see that report for exactly what a real 6-recipe entry still needs
   *  (reviewed positions/tolerance radii), which this type change does not provide. */
  readonly ingredientId: string;
  readonly positions: readonly { readonly x: number; readonly y: number }[];
  readonly interaction: {
    readonly family: "TAP_PLACE";
    readonly primaryInput: "DRAG_FROM_TRAY";
    readonly fallbackInput: "TAP_ON_PIZZA";
    readonly landingStyle: "HEAVY_SQUASH" | "LIGHT_LEAF";
  };
  readonly matching: {
    readonly fullCreditRadius: number;
    readonly zeroCreditRadius: number;
  };
}

export interface ReferenceSauce {
  readonly ingredientId: string;
  /** Target normalized quantity, 0.0-1.0. Derived from `IDEAL_MARGHERITA_SAUCE_FIXTURE`'s
   *  own computed metrics below -- not an independently chosen number. */
  readonly quantity: number;
  /** Target coverage (fraction of the dough painted), 0.0-1.0. Same derivation as above. */
  readonly coverage: number;
}

export interface ReferencePizza {
  /** Widened from a Margherita-only literal to `RecipeId` (B2, see the Reference-coverage
   *  report cited above) -- a type-level prerequisite for adding other recipes' References,
   *  not itself new Reference data. */
  readonly recipeId: RecipeId;
  /** The sauce target, or `null` for a recipe made without a spread sauce (TQ-1D: `aussie`, the
   *  Technique `no-sauce`). Every other production recipe has exactly one. */
  readonly sauce: ReferenceSauce | null;
  /** Phase 4A-1B game-authored prototype layout; never a PIZZA DB quantity claim. */
  readonly pieceGroups: readonly ReferencePieceGroup[];
}

/** Concentric rings (radius, point count) the fixture paints along, staying inside the
 *  dough (radius 48) with a bare rim margin -- matching the Reference popover's own caption
 *  ("生地全体にまんべんなく、ふちを少し残して塗る"). Point counts are chosen so consecutive
 *  deposits (on a ring, and between adjacent rings) sit close enough for their brush
 *  falloff to overlap, the same way a real slow, deliberate hold-and-drag coat would --
 *  a single thin spiral pass, by contrast, leaves gaps between its own loops no real
 *  "painted the whole thing" gesture would. */
const FIXTURE_RINGS: ReadonlyArray<{ radius: number; count: number }> = [
  { radius: 6, count: 4 },
  { radius: 16, count: 9 },
  { radius: 26, count: 14 },
  { radius: 36, count: 19 },
];

/**
 * A concrete, literally-paintable deposit sequence representing "painted well": evenly spread
 * across most of the dough's interior in overlapping concentric passes, leaving the rim bare,
 * at a moderate per-point amount (one dispense tick's worth each -- see
 * ../logic/sauceQuantity.ts) exactly as a real hold-and-drag gesture would produce.
 *
 * B2 (Scoring 2.0 Reference coverage): this geometry was always ingredient-agnostic -- it
 * never referenced tomato sauce specifically, only dough-space coordinates and a generic
 * per-tick amount -- so it is renamed/exposed here as the general-purpose builder. "Painted
 * evenly, rim left bare" is the same physical quality standard regardless of which sauce
 * ingredient a recipe uses (see ../logic/scoringV2/sauceComponent.ts, which never reads
 * `ingredientId` when comparing metrics), so reusing this one fixture's geometry for every
 * sauce-based recipe is a mechanical derivation, not a fabricated per-recipe number -- see
 * `computeMechanicalSauceReference` below and
 * docs/reports/TETO_SCORING2-B2_REFERENCE-COVERAGE_Result.md.
 */
export function buildIdealSauceFixture(): SauceDepositLike[] {
  const deposits: SauceDepositLike[] = [];
  for (const { radius, count } of FIXTURE_RINGS) {
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2;
      deposits.push({
        x: 50 + Math.cos(angle) * radius,
        y: 50 + Math.sin(angle) * radius,
        amount: SAUCE_RATE_PER_TICK,
      });
    }
  }
  return deposits;
}

/** Preserved name/signature for existing callers (referencePizza.test.ts's reachability
 *  suite) -- Margherita's fixture was never actually Margherita-specific geometry, so this is
 *  now a thin, byte-identical alias of the general builder above rather than a duplicate. */
export function buildIdealMargheritaSauceFixture(): SauceDepositLike[] {
  return buildIdealSauceFixture();
}

export const IDEAL_MARGHERITA_SAUCE_FIXTURE: SauceDepositLike[] = buildIdealMargheritaSauceFixture();

/** Metrics of the ideal fixture -- the reference target below is this, rounded to 2 decimals
 *  for a clean, human-readable number in the Reference popover's bars. */
export const IDEAL_MARGHERITA_SAUCE_METRICS: SauceMetrics = computeSauceMetrics(
  IDEAL_MARGHERITA_SAUCE_FIXTURE,
);

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * B2: mechanically derives a `ReferenceSauce` target for any recipe from its own
 * `RecipeSauceProfile` (../data/recipeSauceProfiles.ts) and the shared ideal-fixture geometry
 * above -- the exact same derivation Margherita's own `sauce` field already uses (see
 * `MARGHERITA_REFERENCE` below, which is defined in terms of this same fixture's metrics).
 * This produces a real, reachable, non-fabricated sauce target for every one of the 7 recipes
 * today -- it does NOT by itself make `getReferencePizza` return non-null for a recipe, since
 * a `ReferencePizza` also needs its `pieceGroups`, which this function does not and cannot
 * provide (see the file-level Scope Guard and the B2 report for exactly why). Exported so a
 * future authoring pass can read off ready-to-use sauce numbers without recomputing them by
 * hand, and so this file's own tests can prove the derivation is consistent across recipes.
 */
export function computeMechanicalSauceReference(recipeId: Exclude<RecipeId, NoSauceRecipeId>): ReferenceSauce;
export function computeMechanicalSauceReference(recipeId: RecipeId): ReferenceSauce | null;
export function computeMechanicalSauceReference(recipeId: RecipeId): ReferenceSauce | null {
  const profile = getRecipeSauceProfile(recipeId);
  if (profile === null) return null;
  return {
    ingredientId: profile.ingredientId,
    quantity: round2(IDEAL_MARGHERITA_SAUCE_METRICS.quantity),
    coverage: round2(IDEAL_MARGHERITA_SAUCE_METRICS.coverage),
  };
}

export const MARGHERITA_REFERENCE: ReferencePizza = {
  recipeId: "margherita",
  // Byte-identical to the previous hand-written literal ({ tomato-sauce, 0.92, 0.72 }) --
  // now expressed via the shared mechanical derivation so it can never silently drift from
  // what `computeMechanicalSauceReference` produces for every other recipe.
  sauce: computeMechanicalSauceReference("margherita"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 35, y: 35 },
        { x: 65, y: 36 },
        { x: 50, y: 66 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "basil",
      positions: [
        { x: 31, y: 62 },
        { x: 69, y: 62 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "LIGHT_LEAF",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * B2 PART A (docs/reports/TETO_SCORING2-B2_REFERENCE-COVERAGE_Result.md section 10): reviewed
 * and ChatGPT-approved piece geometry for marinara (garlic x3, oregano x2). Positions/tolerance
 * are exactly the candidate proposed in that report's section 9.2 -- unchanged by
 * implementation, per the review process this project uses (design proposal -> human/ChatGPT
 * review -> implement the approved numbers verbatim, never re-derive or "improve" them at
 * implementation time).
 */
export const MARINARA_REFERENCE: ReferencePizza = {
  recipeId: "marinara",
  sauce: computeMechanicalSauceReference("marinara"),
  pieceGroups: [
    {
      ingredientId: "garlic",
      positions: [
        { x: 33, y: 41 },
        { x: 69, y: 43 },
        { x: 50, y: 68 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "oregano",
      positions: [
        { x: 38, y: 63 },
        { x: 64, y: 60 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "LIGHT_LEAF",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * B2 PART A: reviewed and ChatGPT-approved piece geometry for funghi (mozzarella x2,
 * mushroom x3). Positions/tolerance are exactly the candidate proposed in the B2 report's
 * section 9.3.
 */
export const FUNGHI_REFERENCE: ReferencePizza = {
  recipeId: "funghi",
  sauce: computeMechanicalSauceReference("funghi"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 36, y: 38 },
        { x: 66, y: 40 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "mushroom",
      positions: [
        { x: 50, y: 30 },
        { x: 30, y: 62 },
        { x: 70, y: 64 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * B2 PART C1 (docs/reports/TETO_SCORING2-B2_REFERENCE-COVERAGE_Result.md section 12): reviewed
 * and ChatGPT-approved piece geometry for genovese (mozzarella x2, cherry-tomato x3). Positions
 * are the interleaved-ring layout proposed in the report's section 11.1 -- deliberately not a
 * Margherita/Funghi two-cluster reskin (see that section's rationale) -- implemented verbatim.
 */
export const GENOVESE_REFERENCE: ReferencePizza = {
  recipeId: "genovese",
  sauce: computeMechanicalSauceReference("genovese"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 33, y: 42 },
        { x: 59, y: 65 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "cherry-tomato",
      positions: [
        { x: 48, y: 32 },
        { x: 40, y: 70 },
        { x: 70, y: 47 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * B2 PART C1: reviewed and ChatGPT-approved piece geometry for fugazza (onion x4, oregano x1).
 * Positions are exactly the candidate proposed in the report's section 11.2; the 8/22 tolerance
 * was explicitly reconsidered there (onion has no dedicated rendered-size treatment in
 * ingredients.ts/IngredientPieceVisual) and approved for this recipe specifically -- not a
 * universal rule for every future ingredient (see that section and section 13.4's own caveat).
 */
export const FUGAZZA_REFERENCE: ReferencePizza = {
  recipeId: "fugazza",
  sauce: computeMechanicalSauceReference("fugazza"),
  pieceGroups: [
    {
      ingredientId: "onion",
      positions: [
        { x: 30, y: 36 },
        { x: 69, y: 35 },
        { x: 33, y: 67 },
        { x: 67, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "oregano",
      positions: [{ x: 51, y: 46 }],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "LIGHT_LEAF",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * B2 PART C2 (docs/reports/TETO_SCORING2-B2_REFERENCE-COVERAGE_Result.md section 13.1):
 * reviewed and ChatGPT-approved piece geometry for bismarck (mozzarella x3, egg x1).
 * Mozzarella reuses the standard 8/22 tolerance (identical physical piece as every other
 * recipe's mozzarella); egg uses a deliberately wider 14/30 -- not derived from any rendered
 * size difference (egg has none -- it renders through the same generic emoji path as every
 * other topping), but from a semantic argument specific to a single, centered hero piece with
 * no quantity/placement pattern to read. See section 13.1 for the full rationale; this does
 * not establish 14/30 (or 8/22) as a rule for any future single-piece group.
 */
export const BISMARCK_REFERENCE: ReferencePizza = {
  recipeId: "bismarck",
  sauce: computeMechanicalSauceReference("bismarck"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 31, y: 32 },
        { x: 70, y: 34 },
        { x: 48, y: 72 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "egg",
      positions: [{ x: 50, y: 50 }],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 14, zeroCreditRadius: 30 },
    },
  ],
};

/**
 * B2 PART C2: reviewed and ChatGPT-approved piece geometry for quattro-formaggi (mozzarella x2,
 * gorgonzola x2, parmigiano x2, fontina x2). Two concentric rings -- mozzarella/gorgonzola
 * inner, parmigiano/fontina outer, each pair diametrically opposite within its own ring --
 * deliberately not a rigid quadrant split (see section 13.2). All four groups use the standard
 * 8/22 tolerance: each cheese's own `.pizza-cheese--<id>` shape is a similarly small physical
 * size to mozzarella's baseline, none egg-sized, so none has bismarck's kind of justification
 * to diverge.
 */
export const QUATTRO_FORMAGGI_REFERENCE: ReferencePizza = {
  recipeId: "quattro-formaggi",
  sauce: computeMechanicalSauceReference("quattro-formaggi"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 53, y: 33 },
        { x: 47, y: 67 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "gorgonzola",
      positions: [
        { x: 33, y: 47 },
        { x: 67, y: 53 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "parmigiano",
      positions: [
        { x: 72, y: 35 },
        { x: 28, y: 65 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "fontina",
      positions: [
        { x: 35, y: 28 },
        { x: 65, y: 72 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Recipe Expansion Batch 1A (see docs/reports/TETO_RECIPE-EXPANSION_BATCH-1A_Implementation-Result.md):
 * Scoring 2.0 Reference fixtures for the 4 new recipes -- without one of these,
 * `computeScoringV2` (../logic/scoringV2/index.ts) returns `available: false` for that recipe
 * and BAKE/RESULT can never produce a real score, so this is required production data, not an
 * optional polish pass. No external review process (ChatGPT/human) was run for Batch 1A the
 * way B2's PART A/C1/C2 entries above were -- positions below are authored directly against
 * the same visual-balance criteria those entries already established (evenly spread within the
 * dough's radius-48 interior, no two pieces of one group colliding, standard 8/22 full/zero
 * credit tolerance for every group since none of these ingredients has an established physical
 * size difference from mozzarella/mushroom/onion -- the same generic emoji-chip rendering as
 * every other topping, see ../components/IngredientPieceVisual.tsx). `HEAVY_SQUASH` landing
 * style for every meat/fish group (matching mushroom/onion/garlic/cherry-tomato/egg's own
 * chunky-piece treatment); `oregano`'s existing `LIGHT_LEAF` treatment (from `FUGAZZA_REFERENCE`
 * above) is reused unchanged for napoletana's own oregano group.
 */
export const SALSICCIA_REFERENCE: ReferencePizza = {
  recipeId: "salsiccia",
  sauce: computeMechanicalSauceReference("salsiccia"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 35, y: 35 },
        // テストプレイ88回目: (65, 65) sat under the sausage at (70, 62), so the 見本 showed only one of the two mozzarella.
        { x: 54, y: 74 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "sausage",
      positions: [
        { x: 50, y: 28 },
        { x: 30, y: 60 },
        { x: 70, y: 62 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

export const PEPPERONI_REFERENCE: ReferencePizza = {
  recipeId: "pepperoni",
  sauce: computeMechanicalSauceReference("pepperoni"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 35 },
        { x: 50, y: 65 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "pepperoni",
      positions: [
        { x: 30, y: 32 },
        { x: 70, y: 32 },
        { x: 30, y: 68 },
        { x: 70, y: 68 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

export const NAPOLETANA_REFERENCE: ReferencePizza = {
  recipeId: "napoletana",
  sauce: computeMechanicalSauceReference("napoletana"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 36, y: 38 },
        { x: 66, y: 40 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "anchovy",
      positions: [
        { x: 50, y: 30 },
        { x: 32, y: 62 },
        { x: 68, y: 64 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "oregano",
      positions: [{ x: 50, y: 50 }],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "LIGHT_LEAF",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

export const TONNO_E_CIPOLLA_REFERENCE: ReferencePizza = {
  recipeId: "tonno-e-cipolla",
  sauce: computeMechanicalSauceReference("tonno-e-cipolla"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 33, y: 40 },
        { x: 63, y: 38 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "onion",
      positions: [
        { x: 38, y: 66 },
        { x: 62, y: 66 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "tuna",
      positions: [
        { x: 50, y: 26 },
        { x: 30, y: 52 },
        { x: 70, y: 52 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Recipe Expansion Batch 1B-A (see docs/reports/TETO_RECIPE-EXPANSION_BATCH-1B-A_Result.md):
 * Scoring 2.0 Reference fixtures for the 2 new recipes -- without one of these,
 * `computeScoringV2` (../logic/scoringV2/index.ts) returns `available: false` for that recipe,
 * so this is required production data, not optional polish, exactly like Batch 1A's own
 * SALSICCIA/PEPPERONI/NAPOLETANA/TONNO_E_CIPOLLA entries above. No external review process was
 * run for this batch either -- positions below are authored directly against the same
 * visual-balance criteria those entries already established (evenly spread within the dough's
 * radius-48 interior, no two pieces of one group colliding, standard 8/22 full/zero credit
 * tolerance). `rosemary` uses `LIGHT_LEAF` landing (a herb sprig, matching `oregano`'s own
 * treatment); `bacon`/`mozzarella` use `HEAVY_SQUASH` (matching every other chunky topping);
 * `egg` reuses `BISMARCK_REFERENCE`'s own deliberate 14/30 tolerance -- same semantic
 * justification (a single, centered hero piece with no quantity/placement pattern to read), not
 * a new default.
 */
export const PIZZA_BIANCA_REFERENCE: ReferencePizza = {
  recipeId: "pizza-bianca",
  sauce: computeMechanicalSauceReference("pizza-bianca"),
  pieceGroups: [
    {
      ingredientId: "rosemary",
      positions: [
        { x: 50, y: 28 },
        { x: 30, y: 62 },
        { x: 70, y: 62 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "LIGHT_LEAF",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

export const BREAKFAST_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "breakfast-pizza",
  sauce: computeMechanicalSauceReference("breakfast-pizza"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 35, y: 40 },
        { x: 65, y: 40 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "egg",
      positions: [{ x: 50, y: 58 }],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 14, zeroCreditRadius: 30 },
    },
    {
      ingredientId: "bacon",
      positions: [
        { x: 50, y: 26 },
        { x: 30, y: 66 },
        { x: 70, y: 66 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Recipe Expansion Batch 1B-B (see docs/reports/TETO_RECIPE-EXPANSION_BATCH-1B-B_Result.md):
 * Scoring 2.0 Reference fixture for capricciosa -- without this, `computeScoringV2`
 * (../logic/scoringV2/index.ts) returns `available: false` for it, so this is required
 * production data, exactly like every other Batch 1A/1B-A entry above. No external review
 * process was run for this batch either -- positions below are authored directly against the
 * same visual-balance criteria those entries established: mozzarella/mushroom on an inner
 * radius-18 ring (opposite-pair layout, matching `QUATTRO_FORMAGGI_REFERENCE`'s own two-cheese-
 * pair convention above), ham/black-olive/oregano on an outer radius-32 ring (four evenly
 * spaced points -- ham/oregano each a single hero piece, black-olive an opposite pair).
 * `minCount` here is capricciosa's own actually-shipped x1 ham / x2 black-olive (see
 * ../data/recipes.ts's own comment: rebalanced down from the Fresh Design audit's original
 * x2/x3 proposal to fit the existing 8-slot player-reference ring ceiling
 * `PIECE_RING_POSITIONS`, ../logic/pizzaReferenceLayout.ts, already enforces -- a constraint
 * specific to that separate, generic player-facing layout, not this file's own hand-authored
 * Scoring 2.0 geometry, but the same production minCount numbers apply here too). Standard
 * 8/22 full/zero credit tolerance for every group (none of these five ingredients has an
 * established physical size difference from mozzarella/mushroom/onion -- the same generic
 * emoji-chip rendering as every other topping). `HEAVY_SQUASH` landing for
 * mozzarella/mushroom/ham/black-olive (matching every other chunky topping); `oregano` reuses
 * its existing `LIGHT_LEAF` treatment (from `FUGAZZA_REFERENCE` above), unchanged for
 * capricciosa's own oregano group.
 */
export const CAPRICCIOSA_REFERENCE: ReferencePizza = {
  recipeId: "capricciosa",
  sauce: computeMechanicalSauceReference("capricciosa"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 63, y: 37 },
        { x: 37, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "mushroom",
      positions: [
        { x: 37, y: 37 },
        { x: 63, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "ham",
      positions: [{ x: 82, y: 50 }],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "black-olive",
      positions: [
        { x: 66, y: 22 },
        { x: 34, y: 78 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "oregano",
      positions: [{ x: 18, y: 50 }],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "LIGHT_LEAF",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Recipe Expansion Batch 1B-C: positions reuse the exact same 8-point octagon geometry as
 * `PIECE_RING_POSITIONS` (../logic/pizzaReferenceLayout.ts, also what
 * `playerReference.ts`'s independent player-facing reference generator walks for this same
 * recipe) -- already proven collision-free and within dough bounds for an 8-piece recipe
 * (quattro-formaggi/capricciosa reach the same 8-piece ceiling). Reusing it here is a
 * coordinate choice, not a dependency: this file stays fully independent of
 * `pizzaReferenceLayout.ts`/`playerReference.ts` (see this file's own header comment), it
 * simply reaches the same well-spaced 8-point layout by hand for the same reason that file's
 * generator does -- 8 non-overlapping points spread evenly across the dough.
 */
export const MEAT_LOVERS_REFERENCE: ReferencePizza = {
  recipeId: "meat-lovers",
  sauce: computeMechanicalSauceReference("meat-lovers"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 22, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "bacon",
      positions: [
        { x: 73, y: 36 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "ham",
      positions: [{ x: 76, y: 63 }],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "pepperoni",
      positions: [{ x: 58, y: 79 }],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "sausage",
      positions: [
        { x: 38, y: 79 },
        { x: 50, y: 52 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Progression 2.0 W1 I5b-3 (docs/reports/TETO_PROGRESS2_W1_I5B_FRESH-AUDIT.md §7-§8, MD-01 +
 * RT-01c): the 10 W1 recipes' Reference Truth, authored and reviewed as unwired fixtures in I5b-2
 * and registered here unchanged.
 *
 * - positions are literals: the RT-01 reference layout for each recipe's own non-sauce
 *   `requiredIngredients` (in order, `minCount` each) -- the legacy ring filled interleaved per ingredient (Scoring 3.0 finding 1 (a)) for
 *   7 pieces (the `MEAT_LOVERS_REFERENCE` precedent), the approved Candidate B multi-ring,
 *   interleaved, for 9-10 (RT-01-OD-1). This file still never imports the layout code;
 *   referencePizza.w1.test.ts pins literal == generator output and == the player reference.
 * - sauce is the mechanical derivation for the recipe's own sauce profile.
 * - landing / tolerance follow production: LIGHT_LEAF for basil (the leafy herb), HEAVY_SQUASH
 *   otherwise; 8/22, except egg's 14/30.
 */
export const MELANZANE_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "melanzane-pizza",
  sauce: computeMechanicalSauceReference("melanzane-pizza"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "eggplant",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "basil",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "LIGHT_LEAF",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * RT-01c: 9 pieces -> the approved Candidate B multi-ring layout, ingredients interleaved (min gap
 * 21.43, max radius 28).
 */
export const PARMIGIANA_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "parmigiana-pizza",
  sauce: computeMechanicalSauceReference("parmigiana-pizza"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 22 },
        { x: 50, y: 78 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "eggplant",
      positions: [
        { x: 69.8, y: 30.2 },
        { x: 30.2, y: 69.8 },
        { x: 50, y: 50 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "parmigiano",
      positions: [
        { x: 78, y: 50 },
        { x: 22, y: 50 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "basil",
      positions: [
        { x: 69.8, y: 69.8 },
        { x: 30.2, y: 30.2 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "LIGHT_LEAF",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

export const BAMBINO_REFERENCE: ReferencePizza = {
  recipeId: "bambino",
  sauce: computeMechanicalSauceReference("bambino"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "ham",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "corn",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

export const HAWAIIAN_REFERENCE: ReferencePizza = {
  recipeId: "hawaiian",
  sauce: computeMechanicalSauceReference("hawaiian"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "ham",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "pineapple",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * RT-01c: 10 pieces -> the approved Candidate B multi-ring layout, ingredients interleaved (min gap
 * 19.15, max radius 28). egg keeps 14/30 (OD-I5B-3: the Bismarck / Breakfast Pizza egg precedent;
 * RT-01's standard 8/22 means the multi-ring layout changes no tolerance).
 */
export const PIZZA_PORTUGUESA_REFERENCE: ReferencePizza = {
  recipeId: "pizza-portuguesa",
  sauce: computeMechanicalSauceReference("pizza-portuguesa"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 22 },
        { x: 40.42, y: 76.31 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "ham",
      positions: [
        { x: 68, y: 28.55 },
        { x: 25.75, y: 64 },
        { x: 50, y: 50 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "egg",
      positions: [{ x: 77.57, y: 45.14 }],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 14, zeroCreditRadius: 30 },
    },
    {
      ingredientId: "onion",
      positions: [
        { x: 74.25, y: 64 },
        { x: 32, y: 28.55 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "black-olive",
      positions: [
        { x: 59.58, y: 76.31 },
        { x: 22.43, y: 45.14 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

export const PESTO_TONNO_REFERENCE: ReferencePizza = {
  recipeId: "pesto-tonno",
  sauce: computeMechanicalSauceReference("pesto-tonno"),
  pieceGroups: [
    {
      ingredientId: "tuna",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "black-olive",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "onion",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

export const NEW_HAVEN_APIZZA_REFERENCE: ReferencePizza = {
  recipeId: "new-haven-apizza",
  sauce: computeMechanicalSauceReference("new-haven-apizza"),
  pieceGroups: [
    {
      ingredientId: "parmigiano",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "clam",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "garlic",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

export const PESTO_CAPRESE_REFERENCE: ReferencePizza = {
  recipeId: "pesto-caprese",
  sauce: computeMechanicalSauceReference("pesto-caprese"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "fresh-tomato",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "basil",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "LIGHT_LEAF",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

export const PESTO_PATATE_REFERENCE: ReferencePizza = {
  recipeId: "pesto-patate",
  sauce: computeMechanicalSauceReference("pesto-patate"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "potato",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "bacon",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * RT-01c: 9 pieces -> the approved Candidate B multi-ring layout, ingredients interleaved (min gap
 * 21.43, max radius 28).
 */
export const PUTTANESCA_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "puttanesca-pizza",
  sauce: computeMechanicalSauceReference("puttanesca-pizza"),
  pieceGroups: [
    {
      ingredientId: "anchovy",
      positions: [
        { x: 50, y: 22 },
        { x: 50, y: 78 },
        { x: 50, y: 50 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "black-olive",
      positions: [
        { x: 69.8, y: 30.2 },
        { x: 30.2, y: 69.8 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "capers",
      positions: [
        { x: 78, y: 50 },
        { x: 22, y: 50 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "garlic",
      positions: [
        { x: 69.8, y: 69.8 },
        { x: 30.2, y: 30.2 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Discovery 3.0 PR-4b-B: Reference Truth for `brazilian-calabresa`. Pieces (sausage 3, onion 2,
 * black-olive 2, oregano 1 = 8 non-sauce) take the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in
 * `requiredIngredients` order (the `MEAT_LOVERS_REFERENCE` precedent); literal == generator output
 * == the player reference (pinned by recipes.brazilianCalabresa.test.ts). The slot assignment is
 * Owner-approved GAMEPLAY / REFERENCE CALIBRATION (PR-4b-B Human Review): it is NOT source authority
 * and does not claim to show how the real dish is plated.
 */
export const BRAZILIAN_CALABRESA_REFERENCE: ReferencePizza = {
  recipeId: "brazilian-calabresa",
  sauce: computeMechanicalSauceReference("brazilian-calabresa"),
  pieceGroups: [
    {
      ingredientId: "sausage",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
        { x: 50, y: 52 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "onion",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "black-olive",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "oregano",
      positions: [
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "LIGHT_LEAF",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/** Freezes Reference data in place, all the way down. The registry is authoritative scoring
 *  data: a caller that mutates a returned Reference (or an exported constant) must not be able
 *  to change what every later score is measured against (Codex review on #271). */
function deepFreezeReference<T>(value: T): T {
  if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreezeReference(child);
  }
  return value;
}

/**
 * Discovery 3.0 No.27: Reference Truth for `pesto-pollo`. Pieces (mozzarella 2, fresh-tomato 2,
 * chicken 3 = 7 non-sauce) take the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order
 * (the `PESTO_CAPRESE_REFERENCE` / `BRAZILIAN_CALABRESA_REFERENCE` precedent). Slot assignment is
 * GAMEPLAY / REFERENCE CALIBRATION, not source authority.
 */
export const PESTO_POLLO_REFERENCE: ReferencePizza = {
  recipeId: "pesto-pollo",
  sauce: computeMechanicalSauceReference("pesto-pollo"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "fresh-tomato",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "chicken",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Expansion Slice 1: Reference Truth for `pesto-gamberi`. Pieces (fresh-tomato 2, garlic 2,
 * shrimp 3 = 7 non-sauce) take the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients`
 * order (the `PESTO_POLLO_REFERENCE` precedent). Slot assignment is GAMEPLAY / REFERENCE
 * CALIBRATION, not source authority.
 */
export const PESTO_GAMBERI_REFERENCE: ReferencePizza = {
  recipeId: "pesto-gamberi",
  sauce: computeMechanicalSauceReference("pesto-gamberi"),
  pieceGroups: [
    {
      ingredientId: "fresh-tomato",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "garlic",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "shrimp",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Expansion Wave 2: Reference Truth for `vongole`. Pieces (clam 3, garlic 2, parsley 2 = 7
 * non-sauce; the olive-oil sauce is not a piece) take the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in
 * `requiredIngredients` order. Slot assignment is GAMEPLAY / REFERENCE CALIBRATION, not source authority.
 */
export const VONGOLE_REFERENCE: ReferencePizza = {
  recipeId: "vongole",
  sauce: computeMechanicalSauceReference("vongole"),
  pieceGroups: [
    {
      ingredientId: "clam",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "garlic",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "parsley",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "LIGHT_LEAF",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Expansion Wave 2: Reference Truth for `pesto-vegetariana`. Pieces (mozzarella 2, eggplant 2,
 * zucchini 2, bell-pepper 2 = 8 non-sauce) fill the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in
 * `requiredIngredients` order. Slot assignment is GAMEPLAY / REFERENCE CALIBRATION.
 */
export const PESTO_VEGETARIANA_REFERENCE: ReferencePizza = {
  recipeId: "pesto-vegetariana",
  sauce: computeMechanicalSauceReference("pesto-vegetariana"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "eggplant",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "zucchini",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "bell-pepper",
      positions: [
        { x: 58, y: 79 },
        { x: 50, y: 52 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Expansion Wave 2: Reference Truth for `ratatouille-pizza`. Pieces (eggplant 2, zucchini 2,
 * bell-pepper 2, oregano 1 = 7 non-sauce) take the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in
 * `requiredIngredients` order. Slot assignment is GAMEPLAY / REFERENCE CALIBRATION.
 */
export const RATATOUILLE_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "ratatouille-pizza",
  sauce: computeMechanicalSauceReference("ratatouille-pizza"),
  pieceGroups: [
    {
      ingredientId: "eggplant",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "zucchini",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "bell-pepper",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "oregano",
      positions: [
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "LIGHT_LEAF",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * TQ-1D: Reference Truth for `aussie`, the first recipe made without a sauce (`sauce: null`, so
 * Scoring 2.0 selects the NO_SAUCE weight profile). Pieces (mozzarella 2, bacon 2, egg 1, onion 2 =
 * 7) take the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment is
 * GAMEPLAY / REFERENCE CALIBRATION, not source authority. The single egg keeps the 14 / 30
 * tolerance every other single-egg group uses.
 */
export const AUSSIE_REFERENCE: ReferencePizza = {
  recipeId: "aussie",
  sauce: computeMechanicalSauceReference("aussie"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "bacon",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "egg",
      positions: [{ x: 76, y: 63 }],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 14, zeroCreditRadius: 30 },
    },
    {
      ingredientId: "onion",
      positions: [
        { x: 58, y: 79 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Expansion Slice 3: Reference Truth for `pesto-trapanese`. Pieces (fresh-tomato 2, garlic 2,
 * almond 3 = 7 non-sauce) take the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients`
 * order (the `PESTO_POLLO_REFERENCE` precedent). Slot assignment is GAMEPLAY / REFERENCE
 * CALIBRATION, not source authority.
 */
export const PESTO_TRAPANESE_REFERENCE: ReferencePizza = {
  recipeId: "pesto-trapanese",
  sauce: computeMechanicalSauceReference("pesto-trapanese"),
  pieceGroups: [
    {
      ingredientId: "fresh-tomato",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "garlic",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "almond",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Expansion Batch 1: Reference Truth for `baba-ganoush-pizza`. Pieces take the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in
 * `requiredIngredients` order (slot assignment is GAMEPLAY / REFERENCE CALIBRATION).
 */
export const BABA_GANOUSH_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "baba-ganoush-pizza",
  sauce: computeMechanicalSauceReference("baba-ganoush-pizza"),
  pieceGroups: [
    {
      ingredientId: "eggplant",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "parsley",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "LIGHT_LEAF",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "pine-nuts",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Expansion Batch 1: Reference Truth for `prosciutto-funghi`. Pieces take the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in
 * `requiredIngredients` order (slot assignment is GAMEPLAY / REFERENCE CALIBRATION).
 */
export const PROSCIUTTO_FUNGHI_REFERENCE: ReferencePizza = {
  recipeId: "prosciutto-funghi",
  sauce: computeMechanicalSauceReference("prosciutto-funghi"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "mushroom",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "prosciutto-crudo",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Expansion Batch 1: Reference Truth for `veggie-supreme-pizza`. Pieces take the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in
 * `requiredIngredients` order (slot assignment is GAMEPLAY / REFERENCE CALIBRATION).
 */
export const VEGGIE_SUPREME_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "veggie-supreme-pizza",
  sauce: computeMechanicalSauceReference("veggie-supreme-pizza"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 50, y: 52 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "black-olive",
      positions: [
        { x: 73, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "fresh-tomato",
      positions: [
        { x: 76, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "mushroom",
      positions: [
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "onion",
      positions: [
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "green-pepper",
      positions: [
        { x: 22, y: 63 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Expansion Batch 2: Reference Truth for `vegan-cashew-cheese-pizza`. Pieces take the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in
 * `requiredIngredients` order (slot assignment is GAMEPLAY / REFERENCE CALIBRATION).
 */
export const VEGAN_CASHEW_CHEESE_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "vegan-cashew-cheese-pizza",
  sauce: computeMechanicalSauceReference("vegan-cashew-cheese-pizza"),
  pieceGroups: [
    {
      ingredientId: "cashew-cheese",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "bell-pepper",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "zucchini",
      positions: [
        { x: 76, y: 63 },
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Expansion Batch 2: Reference Truth for `calabresa-argentina`. Pieces take the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in
 * `requiredIngredients` order (slot assignment is GAMEPLAY / REFERENCE CALIBRATION).
 */
export const CALABRESA_ARGENTINA_REFERENCE: ReferencePizza = {
  recipeId: "calabresa-argentina",
  sauce: computeMechanicalSauceReference("calabresa-argentina"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "salami",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "black-olive",
      positions: [
        { x: 76, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "oregano",
      positions: [
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "LIGHT_LEAF",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Expansion Batch 2: Reference Truth for `jamon-serrano-pizza`. Pieces take the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in
 * `requiredIngredients` order (slot assignment is GAMEPLAY / REFERENCE CALIBRATION).
 */
export const JAMON_SERRANO_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "jamon-serrano-pizza",
  sauce: computeMechanicalSauceReference("jamon-serrano-pizza"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "prosciutto-crudo",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "arugula",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Pinsa Romana (#577 P3-b-1): Reference Truth. Same 7 non-sauce pieces as `jamon-serrano-pizza` (mozzarella 2 / prosciutto-crudo 3 / arugula 2), interleaved per ingredient (Scoring 3.0 finding 1 (a)) on the RT-01
 * 8-piece ring in `requiredIngredients` order. The arugula is the POST_BAKE group (placed in FINISH); its slots are GAMEPLAY / REFERENCE CALIBRATION (R4: tuned in the
 * real-device Human Verification before publishing), not source authority.
 */
export const PINSA_ROMANA_REFERENCE: ReferencePizza = {
  recipeId: "pinsa-romana",
  sauce: computeMechanicalSauceReference("pinsa-romana"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "prosciutto-crudo",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "arugula",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};


/**
 * Expansion Batch 2: Reference Truth for `rucola-e-grana`. Pieces take the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in
 * `requiredIngredients` order (slot assignment is GAMEPLAY / REFERENCE CALIBRATION).
 */
export const RUCOLA_E_GRANA_REFERENCE: ReferencePizza = {
  recipeId: "rucola-e-grana",
  sauce: computeMechanicalSauceReference("rucola-e-grana"),
  pieceGroups: [
    {
      ingredientId: "prosciutto-crudo",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "arugula",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "grana-padano",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Expansion Batch 2: Reference Truth for `pesto-salmone`. Pieces take the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in
 * `requiredIngredients` order (slot assignment is GAMEPLAY / REFERENCE CALIBRATION).
 */
export const PESTO_SALMONE_REFERENCE: ReferencePizza = {
  recipeId: "pesto-salmone",
  sauce: computeMechanicalSauceReference("pesto-salmone"),
  pieceGroups: [
    {
      ingredientId: "salmon",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "cream-cheese",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "lemon",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Expansion Batch 3: Reference Truth for `bacalhau` (NO_SAUCE: `sauce: null`, the `aussie` shape). Pieces (mozzarella 2 onion 2 black-olive 1 salt-cod 2 = 7) take
 * the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment is GAMEPLAY / REFERENCE CALIBRATION,
 * not source authority.
 */
export const BACALHAU_REFERENCE: ReferencePizza = {
  recipeId: "bacalhau",
  sauce: computeMechanicalSauceReference("bacalhau"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "onion",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "black-olive",
      positions: [{ x: 76, y: 63 }],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "salt-cod",
      positions: [
        { x: 58, y: 79 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Expansion Batch 3: Reference Truth for `full-english-pizza` (NO_SAUCE: `sauce: null`, the `aussie` shape). Pieces (mozzarella 2 bacon 1 egg 1 sausage 2 baked-beans 2 = 8) take
 * the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment is GAMEPLAY / REFERENCE CALIBRATION,
 * not source authority.
 */
export const FULL_ENGLISH_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "full-english-pizza",
  sauce: computeMechanicalSauceReference("full-english-pizza"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 22, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "bacon",
      positions: [{ x: 73, y: 36 }],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "egg",
      positions: [{ x: 76, y: 63 }],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 14, zeroCreditRadius: 30 },
    },
    {
      ingredientId: "sausage",
      positions: [
        { x: 58, y: 79 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "baked-beans",
      positions: [
        { x: 38, y: 79 },
        { x: 50, y: 52 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Expansion Batch 3: Reference Truth for `palmito-pizza` (NO_SAUCE: `sauce: null`, the `aussie` shape). Pieces (mozzarella 2 black-olive 2 palm-heart 3 = 7) take
 * the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment is GAMEPLAY / REFERENCE CALIBRATION,
 * not source authority.
 */
export const PALMITO_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "palmito-pizza",
  sauce: computeMechanicalSauceReference("palmito-pizza"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "black-olive",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "palm-heart",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Expansion Batch 3: Reference Truth for `polish-kielbasa` (NO_SAUCE: `sauce: null`, the `aussie` shape). Pieces (mozzarella 2 sausage 2 onion 1 sauerkraut 2 = 7) take
 * the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment is GAMEPLAY / REFERENCE CALIBRATION,
 * not source authority.
 */
export const POLISH_KIELBASA_REFERENCE: ReferencePizza = {
  recipeId: "polish-kielbasa",
  sauce: computeMechanicalSauceReference("polish-kielbasa"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "sausage",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "onion",
      positions: [{ x: 76, y: 63 }],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "sauerkraut",
      positions: [
        { x: 58, y: 79 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Expansion Batch 3: Reference Truth for `porchetta-pizza` (NO_SAUCE: `sauce: null`, the `aussie` shape). Pieces (mozzarella 2 pork 3 rosemary 2 = 7) take
 * the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment is GAMEPLAY / REFERENCE CALIBRATION,
 * not source authority.
 */
export const PORCHETTA_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "porchetta-pizza",
  sauce: computeMechanicalSauceReference("porchetta-pizza"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "pork",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "rosemary",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "LIGHT_LEAF",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Expansion Batch 3: Reference Truth for `salsiccia-e-friarielli` (NO_SAUCE: `sauce: null`, the `aussie` shape). Pieces (mozzarella 2 sausage 3 friarielli 2 = 7) take
 * the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment is GAMEPLAY / REFERENCE CALIBRATION,
 * not source authority.
 */
export const SALSICCIA_E_FRIARIELLI_REFERENCE: ReferencePizza = {
  recipeId: "salsiccia-e-friarielli",
  sauce: computeMechanicalSauceReference("salsiccia-e-friarielli"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "sausage",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "friarielli",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Expansion Batch 4: Reference Truth for `brazilian-catupiry-corn-pizza` (NO_SAUCE: `sauce: null`, the `aussie` shape). Pieces (mozzarella 2 / catupiry 3 / corn 2 = 7) take
 * the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment is GAMEPLAY / REFERENCE CALIBRATION,
 * not source authority.
 */
export const BRAZILIAN_CATUPIRY_CORN_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "brazilian-catupiry-corn-pizza",
  sauce: computeMechanicalSauceReference("brazilian-catupiry-corn-pizza"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "catupiry",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "corn",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Expansion Batch 4: Reference Truth for `jalapeno-popper-pizza` (NO_SAUCE: `sauce: null`, the `aussie` shape). Pieces (mozzarella 2 / cream-cheese 1 / bacon 2 / jalapeno 2 = 7) take
 * the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment is GAMEPLAY / REFERENCE CALIBRATION,
 * not source authority.
 */
export const JALAPENO_POPPER_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "jalapeno-popper-pizza",
  sauce: computeMechanicalSauceReference("jalapeno-popper-pizza"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "cream-cheese",
      positions: [{ x: 73, y: 36 }],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "bacon",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "jalapeno",
      positions: [
        { x: 58, y: 79 },
        { x: 22, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Expansion Batch 4: Reference Truth for `pizza-feta-eliniki` (olive-oil PAINT_TEMPORARY sauce (the olive-oil sauce is not a piece)). Pieces (feta 3 / black-olive 1 / fresh-tomato 2 / oregano 1 = 7) take
 * the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment is GAMEPLAY / REFERENCE CALIBRATION,
 * not source authority.
 */
export const PIZZA_FETA_ELINIKI_REFERENCE: ReferencePizza = {
  recipeId: "pizza-feta-eliniki",
  sauce: computeMechanicalSauceReference("pizza-feta-eliniki"),
  pieceGroups: [
    {
      ingredientId: "feta",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
        { x: 22, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "black-olive",
      positions: [{ x: 73, y: 36 }],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "fresh-tomato",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "oregano",
      positions: [{ x: 58, y: 79 }],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "LIGHT_LEAF",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Expansion Batch 5: Reference Truth for `pizza-bianca-ricotta` (olive-oil PAINT_TEMPORARY sauce (the olive-oil sauce is not a piece)). Pieces (mozzarella 2 / ricotta 3 / rosemary 2 = 7) take
 * the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment is GAMEPLAY / REFERENCE CALIBRATION,
 * not source authority.
 */
export const PIZZA_BIANCA_RICOTTA_REFERENCE: ReferencePizza = {
  recipeId: "pizza-bianca-ricotta",
  sauce: computeMechanicalSauceReference("pizza-bianca-ricotta"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "ricotta",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "rosemary",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "LIGHT_LEAF",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Expansion Batch 5: Reference Truth for `pizza-overload` (tomato-sauce PAINT sauce). Pieces (mozzarella 2 / pineapple 2 / ham 1 / bacon 1 / hot-dog 2 = 8) take
 * the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment is GAMEPLAY / REFERENCE CALIBRATION,
 * not source authority.
 */
export const PIZZA_OVERLOAD_REFERENCE: ReferencePizza = {
  recipeId: "pizza-overload",
  sauce: computeMechanicalSauceReference("pizza-overload"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 22, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "pineapple",
      positions: [
        { x: 73, y: 36 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "ham",
      positions: [{ x: 76, y: 63 }],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "bacon",
      positions: [{ x: 58, y: 79 }],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "hot-dog",
      positions: [
        { x: 38, y: 79 },
        { x: 50, y: 52 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Expansion Batch 4: Reference Truth for `pizza-moscow` (NO_SAUCE: `sauce: null`, the `aussie` shape). Pieces (mozzarella 2 / onion 1 / salmon 1 / sardine 2 / tuna 2 = 8) take
 * the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment is GAMEPLAY / REFERENCE CALIBRATION,
 * not source authority.
 */
export const PIZZA_MOSCOW_REFERENCE: ReferencePizza = {
  recipeId: "pizza-moscow",
  sauce: computeMechanicalSauceReference("pizza-moscow"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 22, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "onion",
      positions: [{ x: 73, y: 36 }],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "salmon",
      positions: [{ x: 76, y: 63 }],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "sardine",
      positions: [
        { x: 58, y: 79 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "tuna",
      positions: [
        { x: 38, y: 79 },
        { x: 50, y: 52 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Batch 6 PR-2: Reference Truth for `california-style-pizza` (NO_SAUCE: `sauce: null`, the `aussie` shape). Pieces (goat-cheese 2 / fresh-tomato 2 / arugula 2 / avocado 2 = 8) take
 * the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment is GAMEPLAY / REFERENCE CALIBRATION,
 * not source authority.
 */
export const CALIFORNIA_STYLE_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "california-style-pizza",
  sauce: computeMechanicalSauceReference("california-style-pizza"),
  pieceGroups: [
    {
      ingredientId: "goat-cheese",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "fresh-tomato",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "arugula",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "avocado",
      positions: [
        { x: 58, y: 79 },
        { x: 50, y: 52 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Batch 6 PR-2: Reference Truth for `spinach-artichoke-pizza` (NO_SAUCE: `sauce: null`, the `aussie` shape). Pieces (mozzarella 2 / cream-cheese 1 / parmigiano 1 / spinach 2 / artichoke 2 = 8) take
 * the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment is GAMEPLAY / REFERENCE CALIBRATION,
 * not source authority.
 */
export const SPINACH_ARTICHOKE_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "spinach-artichoke-pizza",
  sauce: computeMechanicalSauceReference("spinach-artichoke-pizza"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 22, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "cream-cheese",
      positions: [
        { x: 73, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "parmigiano",
      positions: [
        { x: 76, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "spinach",
      positions: [
        { x: 58, y: 79 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "artichoke",
      positions: [
        { x: 38, y: 79 },
        { x: 50, y: 52 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Batch 7a: Reference Truth for `eggplant-ricotta-pizza` (olive-oil PAINT_TEMPORARY sauce; the olive-oil sauce is not a piece). Pieces (ricotta 3 / eggplant 3 / mint 2 = 8) take
 * the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order (mint is a leafy herb: LIGHT_LEAF, like every `bakeRoastResistant` material). Slot assignment is GAMEPLAY / REFERENCE CALIBRATION,
 * not source authority.
 */
export const EGGPLANT_RICOTTA_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "eggplant-ricotta-pizza",
  sauce: computeMechanicalSauceReference("eggplant-ricotta-pizza"),
  pieceGroups: [
    {
      ingredientId: "ricotta",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
        { x: 50, y: 52 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "eggplant",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "mint",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "LIGHT_LEAF",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Batch 8a: Reference Truth for `chilean-napolitana` (NO_SAUCE: `sauce: null`, the `aussie` shape). Pieces (mozzarella 2 / fresh-tomato 3 / oregano 1 = 6) take the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order (oregano: LIGHT_LEAF). Slot assignment is GAMEPLAY / REFERENCE CALIBRATION, not source authority.
 */
export const CHILEAN_NAPOLITANA_REFERENCE: ReferencePizza = {
  recipeId: "chilean-napolitana",
  sauce: computeMechanicalSauceReference("chilean-napolitana"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "fresh-tomato",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "oregano",
      positions: [
        { x: 76, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "LIGHT_LEAF",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Batch 8a: Reference Truth for `spanish-chorizo-pizza` (NO_SAUCE). Pieces (mozzarella 2 / sausage 3 / bell-pepper 2 / onion 1 = 8) take the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment is GAMEPLAY / REFERENCE CALIBRATION, not source authority.
 */
export const SPANISH_CHORIZO_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "spanish-chorizo-pizza",
  sauce: computeMechanicalSauceReference("spanish-chorizo-pizza"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "sausage",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
        { x: 50, y: 52 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "bell-pepper",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "onion",
      positions: [
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Batch 8a: Reference Truth for `frango-catupiry` (NO_SAUCE). Pieces (mozzarella 2 / chicken 3 / catupiry 2 / oregano 1 = 8) take the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order (oregano: LIGHT_LEAF). Slot assignment is GAMEPLAY / REFERENCE CALIBRATION, not source authority.
 */
export const FRANGO_CATUPIRY_REFERENCE: ReferencePizza = {
  recipeId: "frango-catupiry",
  sauce: computeMechanicalSauceReference("frango-catupiry"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "chicken",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
        { x: 50, y: 52 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "catupiry",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "oregano",
      positions: [
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "LIGHT_LEAF",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Batch 8b: Reference Truth for `shirasu-pizza` (NO_SAUCE: `sauce: null`, the `aussie` shape). Pieces (mozzarella 2 / lemon 2 / shiso 1 / whitebait 3 = 8) take
 * the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order (shiso is a leafy herb: LIGHT_LEAF, like every `bakeRoastResistant` material). Slot assignment is GAMEPLAY / REFERENCE CALIBRATION,
 * not source authority.
 */
export const SHIRASU_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "shirasu-pizza",
  sauce: computeMechanicalSauceReference("shirasu-pizza"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "lemon",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "shiso",
      positions: [
        { x: 76, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "LIGHT_LEAF",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "whitebait",
      positions: [
        { x: 58, y: 79 },
        { x: 25, y: 36 },
        { x: 50, y: 52 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * New Sauces Phase A (#578): Reference Truth for `flammkuchen` (fromage-blanc-sauce PAINT sauce; the sauce is not a piece). Pieces (onion 3 / bacon 3 = 6) take the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order
 * (the first 6 of the 8 slots). Slot assignment and the sauce quantity / coverage (the shared mechanical derivation) are GAMEPLAY / REFERENCE CALIBRATION, not source authority.
 */
export const FLAMMKUCHEN_REFERENCE: ReferencePizza = {
  recipeId: "flammkuchen",
  sauce: computeMechanicalSauceReference("flammkuchen"),
  pieceGroups: [
    {
      ingredientId: "onion",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
        { x: 76, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "bacon",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * New Sauces Phase B-1 (#578): Reference Truth for `sichuan-eggplant-pizza` (doubanjiang PAINT sauce; the sauce is not a piece). Pieces (mozzarella 2 / eggplant 3 / garlic 1 / green-onion 2 = 8) take the RT-01 8-piece ring
 * interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order (the whole ring; green onion is a light garnish: LIGHT_LEAF, like every `bakeRoastResistant` material). Slot assignment and the sauce quantity / coverage (the shared mechanical
 * derivation) are GAMEPLAY / REFERENCE CALIBRATION, not source authority.
 */
export const SICHUAN_EGGPLANT_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "sichuan-eggplant-pizza",
  sauce: computeMechanicalSauceReference("sichuan-eggplant-pizza"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "eggplant",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
        { x: 50, y: 52 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "garlic",
      positions: [{ x: 76, y: 63 }],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "green-onion",
      positions: [
        { x: 58, y: 79 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "LIGHT_LEAF",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Expansion Batch 10 PR-1: Reference Truth for `curry-pizza-japan` (curry-ketchup PAINT sauce; the sauce is not a piece). Pieces take the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment and the sauce quantity / coverage (the shared mechanical derivation) are GAMEPLAY / REFERENCE CALIBRATION, not source authority.
 */
export const CURRY_PIZZA_JAPAN_REFERENCE: ReferencePizza = {
  recipeId: "curry-pizza-japan",
  sauce: computeMechanicalSauceReference("curry-pizza-japan"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "chicken",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "onion",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
        { x: 50, y: 52 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Expansion Batch 10 PR-1: Reference Truth for `rendang-pizza` (curry-ketchup PAINT sauce; the sauce is not a piece). Pieces take the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment and the sauce quantity / coverage (the shared mechanical derivation) are GAMEPLAY / REFERENCE CALIBRATION, not source authority.
 */
export const RENDANG_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "rendang-pizza",
  sauce: computeMechanicalSauceReference("rendang-pizza"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "beef",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "onion",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
        { x: 50, y: 52 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Expansion Batch 10 PR-1: Reference Truth for `currywurst` (curry-ketchup PAINT sauce; the sauce is not a piece). Pieces take the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment and the sauce quantity / coverage (the shared mechanical derivation) are GAMEPLAY / REFERENCE CALIBRATION, not source authority.
 */
export const CURRYWURST_REFERENCE: ReferencePizza = {
  recipeId: "currywurst",
  sauce: computeMechanicalSauceReference("currywurst"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "wurstel",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
        { x: 58, y: 79 },
        { x: 50, y: 52 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "paprika-powder",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Expansion Batch 10 PR-1: Reference Truth for `tandoori-paneer-pizza` (curry-ketchup PAINT sauce; the sauce is not a piece). Pieces take the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment and the sauce quantity / coverage (the shared mechanical derivation) are GAMEPLAY / REFERENCE CALIBRATION, not source authority.
 */
export const TANDOORI_PANEER_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "tandoori-paneer-pizza",
  sauce: computeMechanicalSauceReference("tandoori-paneer-pizza"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "paneer",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "green-pepper",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "onion",
      positions: [
        { x: 58, y: 79 },
        { x: 50, y: 52 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Expansion Batch 10 PR-1: Reference Truth for `cuban-pizza` (mustard PAINT sauce; the sauce is not a piece). Pieces take the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment and the sauce quantity / coverage (the shared mechanical derivation) are GAMEPLAY / REFERENCE CALIBRATION, not source authority.
 */
export const CUBAN_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "cuban-pizza",
  sauce: computeMechanicalSauceReference("cuban-pizza"),
  pieceGroups: [
    {
      ingredientId: "swiss-cheese",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "pork",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
        { x: 50, y: 52 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "ham",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "pickles",
      positions: [
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Batch 8c: Reference Truth for `ikura-salmon-pizza` (NO_SAUCE: `sauce: null`). Pieces (cream-cheese 2 / salmon 3 / shiso 1 / salmon-roe 2 = 8) take
 * the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order (shiso is a leafy herb: LIGHT_LEAF). Slot assignment is GAMEPLAY / REFERENCE CALIBRATION,
 * not source authority.
 */
export const IKURA_SALMON_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "ikura-salmon-pizza",
  sauce: computeMechanicalSauceReference("ikura-salmon-pizza"),
  pieceGroups: [
    {
      ingredientId: "cream-cheese",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "salmon",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
        { x: 50, y: 52 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "shiso",
      positions: [
        { x: 76, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "LIGHT_LEAF",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "salmon-roe",
      positions: [
        { x: 58, y: 79 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * New Sauces Phase B U1 (Issue #578, late catalog): Reference Truth for `yuzu-shrimp-pizza` (the yuzu-kosho PAINT sauce is not a piece). Pieces (mozzarella 2 / shrimp 3 / shiso 1 = 6) take the
 * RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. The shiso is the POST_BAKE group (placed in FINISH; a leafy herb: LIGHT_LEAF). Slot assignment is GAMEPLAY / REFERENCE
 * CALIBRATION (tuned in the real-device Human Verification), not source authority.
 */
export const YUZU_SHRIMP_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "yuzu-shrimp-pizza",
  sauce: computeMechanicalSauceReference("yuzu-shrimp-pizza"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "shrimp",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "shiso",
      positions: [
        { x: 76, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "LIGHT_LEAF",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * New Sauces Phase B U1 (Issue #578, late catalog): Reference Truth for `eggplant-dengaku-pizza` (the miso-sauce PAINT sauce is not a piece). Pieces (mozzarella 2 / eggplant 3 / white-sesame 1 = 6) take the
 * RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. The white-sesame is the POST_BAKE group (placed in FINISH; a fine grain, not a leaf: HEAVY_SQUASH like the other non-leafy pieces). Slot assignment is GAMEPLAY / REFERENCE
 * CALIBRATION (tuned in the real-device Human Verification), not source authority.
 */
export const EGGPLANT_DENGAKU_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "eggplant-dengaku-pizza",
  sauce: computeMechanicalSauceReference("eggplant-dengaku-pizza"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "eggplant",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "white-sesame",
      positions: [
        { x: 76, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

export const EGGPLANT_TAHINI_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "eggplant-tahini-pizza",
  sauce: computeMechanicalSauceReference("eggplant-tahini-pizza"),
  pieceGroups: [
    { ingredientId: "eggplant", positions: [{ x: 50, y: 24 }, { x: 38, y: 79 }, { x: 58, y: 79 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "parsley", positions: [{ x: 73, y: 36 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "LIGHT_LEAF" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "pomegranate", positions: [{ x: 76, y: 63 }, { x: 22, y: 63 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
  ],
};

/**
 * Expansion Batch 16 (Issue #736; PROVISIONAL SPEC, ORIGINAL NOT CONFIRMED): Reference Truth for `ume-shiso-pizza` (the umeboshi-paste PAINT sauce is not a piece). Pieces (mozzarella 2 / whitebait 4 / shiso 2 = 8 non-sauce, ALL before the bake) take the RT-01
 * 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment is GAMEPLAY / REFERENCE CALIBRATION, not source; the shiso leaves use the leafy-herb `LIGHT_LEAF` landing like every other bakeRoastResistant herb.
 */
export const UME_SHISO_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "ume-shiso-pizza",
  sauce: computeMechanicalSauceReference("ume-shiso-pizza"),
  pieceGroups: [
    { ingredientId: "mozzarella", positions: [{ x: 50, y: 24 }, { x: 38, y: 79 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "whitebait", positions: [{ x: 73, y: 36 }, { x: 22, y: 63 }, { x: 58, y: 79 }, { x: 50, y: 52 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "shiso", positions: [{ x: 76, y: 63 }, { x: 25, y: 36 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "LIGHT_LEAF" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
  ],
};

/**
 * Expansion Batch 17 (Issue #741; PROVISIONAL SPEC, ORIGINAL NOT CONFIRMED): Reference Truth for `goulash-pizza` (the sour-cream PAINT sauce is not a piece). Pieces (beef 3 / onion 3 / paprika-powder 2 = 8 non-sauce, ALL before the bake) take the RT-01
 * 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment is GAMEPLAY / REFERENCE CALIBRATION, not source.
 */
export const GOULASH_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "goulash-pizza",
  sauce: computeMechanicalSauceReference("goulash-pizza"),
  pieceGroups: [
    { ingredientId: "beef", positions: [{ x: 50, y: 24 }, { x: 38, y: 79 }, { x: 50, y: 52 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "onion", positions: [{ x: 73, y: 36 }, { x: 22, y: 63 }, { x: 58, y: 79 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "paprika-powder", positions: [{ x: 76, y: 63 }, { x: 25, y: 36 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
  ],
};

/**
 * Expansion Batch 18 (Issue #748; PROVISIONAL SPEC, ORIGINAL NOT CONFIRMED): Reference Truth for `baingan-bharta-pizza` (the curry-ketchup PAINT sauce is not a piece). Pieces (mozzarella 2 / eggplant 2 / fresh-tomato 1 / onion 1 / cilantro 2 = 8 non-sauce, ALL before the bake) take the RT-01
 * 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment is GAMEPLAY / REFERENCE CALIBRATION, not source.
 */
export const BAINGAN_BHARTA_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "baingan-bharta-pizza",
  sauce: computeMechanicalSauceReference("baingan-bharta-pizza"),
  pieceGroups: [
    { ingredientId: "mozzarella", positions: [{ x: 50, y: 24 }, { x: 22, y: 63 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "eggplant", positions: [{ x: 73, y: 36 }, { x: 25, y: 36 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "fresh-tomato", positions: [{ x: 76, y: 63 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "onion", positions: [{ x: 58, y: 79 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "cilantro", positions: [{ x: 38, y: 79 }, { x: 50, y: 52 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "LIGHT_LEAF" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
  ],
};

/**
 * Expansion Batch 18 (Issue #748; PROVISIONAL SPEC, ORIGINAL NOT CONFIRMED): Reference Truth for `reina-pepiada-pizza` (the fromage-blanc-sauce PAINT sauce is not a piece). Pieces (mozzarella 2 / chicken 2 / avocado 1 / mayo 1 / cilantro 2 = 8 non-sauce, ALL before the bake) take the RT-01
 * 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment is GAMEPLAY / REFERENCE CALIBRATION, not source.
 */
export const REINA_PEPIADA_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "reina-pepiada-pizza",
  sauce: computeMechanicalSauceReference("reina-pepiada-pizza"),
  pieceGroups: [
    { ingredientId: "mozzarella", positions: [{ x: 50, y: 24 }, { x: 22, y: 63 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "chicken", positions: [{ x: 73, y: 36 }, { x: 25, y: 36 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "avocado", positions: [{ x: 76, y: 63 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "mayo", positions: [{ x: 58, y: 79 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "cilantro", positions: [{ x: 38, y: 79 }, { x: 50, y: 52 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "LIGHT_LEAF" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
  ],
};

/**
 * Expansion Batch 19 (Issue #774; PROVISIONAL SPEC, ORIGINAL NOT CONFIRMED): Reference Truth for `pesto-burrata-pizza` (the pesto PAINT sauce is the Reference target; the second sauce, olive-oil, is scored by presence and is not a piece). Pieces (burrata 2 / fresh-tomato 2 = 4 non-sauce = 8 non-sauce... ALL before the bake) take the first slots of the RT-01
 * 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment is GAMEPLAY / REFERENCE CALIBRATION, not source.
 */
export const PESTO_BURRATA_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "pesto-burrata-pizza",
  sauce: computeMechanicalSauceReference("pesto-burrata-pizza"),
  pieceGroups: [
    { ingredientId: "burrata", positions: [{ x: 50, y: 24 }, { x: 58, y: 79 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "fresh-tomato", positions: [{ x: 73, y: 36 }, { x: 76, y: 63 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
  ],
};

/**
 * Expansion Batch 19 (Issue #774; PROVISIONAL SPEC, ORIGINAL NOT CONFIRMED): Reference Truth for `pizza-alla-crudaiola` (the tomato-sauce PAINT sauce is the Reference target; the second sauce, olive-oil, is scored by presence and is not a piece). Pieces (mozzarella 2 / burrata 2 / fresh-tomato 2 / arugula 2 = 8 non-sauce = 8 non-sauce, ALL before the bake) take the RT-01
 * 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment is GAMEPLAY / REFERENCE CALIBRATION, not source.
 */
export const PIZZA_ALLA_CRUDAIOLA_REFERENCE: ReferencePizza = {
  recipeId: "pizza-alla-crudaiola",
  sauce: computeMechanicalSauceReference("pizza-alla-crudaiola"),
  pieceGroups: [
    { ingredientId: "mozzarella", positions: [{ x: 50, y: 24 }, { x: 38, y: 79 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "burrata", positions: [{ x: 73, y: 36 }, { x: 22, y: 63 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "fresh-tomato", positions: [{ x: 76, y: 63 }, { x: 25, y: 36 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "arugula", positions: [{ x: 58, y: 79 }, { x: 50, y: 52 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
  ],
};

/**
 * Expansion Batch 20-A (Issue #790; PROVISIONAL SPEC, ORIGINAL NOT CONFIRMED): Reference Truth for `pesto-noci-pizza` (the pesto PAINT sauce is the Reference target; the second sauce, honey, is scored by presence and is not a piece). Pieces (gorgonzola 2 / walnut 3 = 5 non-sauce, ALL before the bake)
 * take the first slots of the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment is GAMEPLAY / REFERENCE CALIBRATION, not source.
 */
export const PESTO_NOCI_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "pesto-noci-pizza",
  sauce: computeMechanicalSauceReference("pesto-noci-pizza"),
  pieceGroups: [
    { ingredientId: "gorgonzola", positions: [{ x: 50, y: 24 }, { x: 38, y: 79 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "walnut", positions: [{ x: 73, y: 36 }, { x: 58, y: 79 }, { x: 76, y: 63 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
  ],
};

/**
 * BBQ Chicken (Issue #611, late catalog): Reference Truth for `bbq-chicken-pizza` (the bbq-sauce PAINT sauce is not a piece). Pieces (mozzarella 2 / onion 1 / chicken 3 / cilantro 2 = 8 non-sauce, the last 2 POST_BAKE) take the
 * RT-01 reference layout interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order (post-bake pieces use the same slots, like `ikura-salmon-pizza`): slots 1-8 of `getReferenceSlots(8)`, the last being the dough centre. Slot assignment is
 * GAMEPLAY / REFERENCE CALIBRATION, not source authority; no piece-count limit is defined by this recipe (RT-01 generates a multi-ring layout above 8).
 */
export const BBQ_CHICKEN_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "bbq-chicken-pizza",
  sauce: computeMechanicalSauceReference("bbq-chicken-pizza"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "onion",
      positions: [
        { x: 73, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "chicken",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
        { x: 50, y: 52 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "cilantro",
      positions: [
        { x: 58, y: 79 },
        { x: 22, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "LIGHT_LEAF",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * PR-2 late4 (Issue #578 / #611, late catalog): Reference Truth for `wasabi-beef-pizza` (mozzarella 2 / onion 1 / beef 3 / wasabi 1 = 7 non-sauce, the last POST_BAKE; the PAINT sauce is not a piece). Pieces take the RT-01 reference layout interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order
 * (post-bake pieces use the same slots, like `ikura-salmon-pizza`): slots 1-7 of `getReferenceSlots(8)`. Slot assignment is GAMEPLAY / REFERENCE CALIBRATION, not source authority.
 */
export const WASABI_BEEF_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "wasabi-beef-pizza",
  sauce: computeMechanicalSauceReference("wasabi-beef-pizza"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "onion",
      positions: [
        { x: 73, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "beef",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
        { x: 22, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "wasabi",
      positions: [
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * PR-2 late4 (Issue #578 / #611, late catalog): Reference Truth for `tarako-cream-pizza` (mozzarella 2 / cod-roe 2 / nori 1 / shiso 1 = 6 non-sauce, the last 4 POST_BAKE; the PAINT sauce is not a piece). Pieces take the RT-01 reference layout interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order
 * (post-bake pieces use the same slots, like `ikura-salmon-pizza`): slots 1-6 of `getReferenceSlots(8)`. Slot assignment is GAMEPLAY / REFERENCE CALIBRATION, not source authority.
 */
export const TARAKO_CREAM_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "tarako-cream-pizza",
  sauce: computeMechanicalSauceReference("tarako-cream-pizza"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "cod-roe",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "nori",
      positions: [
        { x: 76, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "shiso",
      positions: [
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "LIGHT_LEAF",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Expansion Batch 21 (#780, late catalog): Reference Truth for `taco-pizza` (cheddar 2 / beef 3 / fresh-tomato 2 / lettuce 2 / tortilla-chips 2 = 11 non-sauce, the last 4 POST_BAKE; the PAINT tomato-sauce is not a piece). 11 pieces -> the RT-01 multi-ring layout (`assignReferenceSlots`, ingredients interleaved, RT-01-OD-1).
 * Slot assignment is GAMEPLAY / REFERENCE CALIBRATION, not source authority.
 */
export const TACO_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "taco-pizza",
  sauce: computeMechanicalSauceReference("taco-pizza"),
  pieceGroups: [
    {
      ingredientId: "cheddar",
      positions: [
        { x: 50, y: 22 },
        { x: 40.42, y: 76.31 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "beef",
      positions: [
        { x: 68, y: 28.55 },
        { x: 25.75, y: 64 },
        { x: 60, y: 50 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "fresh-tomato",
      positions: [
        { x: 77.57, y: 45.14 },
        { x: 22.43, y: 45.14 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "lettuce",
      positions: [
        { x: 74.25, y: 64 },
        { x: 32, y: 28.55 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "tortilla-chips",
      positions: [
        { x: 59.58, y: 76.31 },
        { x: 40, y: 50 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Expansion Batch 21 (#780, late catalog): Reference Truth for `okonomiyaki-style-pizza` (cabbage 3 / pork 3 / mayo 1 / bonito-flakes 2 / nori 1 = 10 non-sauce, the last (nori) POST_BAKE; the PAINT okonomiyaki-sauce is not a piece). 10 pieces -> the RT-01 multi-ring layout (`assignReferenceSlots`, interleaved).
 * Slot assignment is GAMEPLAY / REFERENCE CALIBRATION, not source authority.
 */
export const OKONOMIYAKI_STYLE_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "okonomiyaki-style-pizza",
  sauce: computeMechanicalSauceReference("okonomiyaki-style-pizza"),
  pieceGroups: [
    {
      ingredientId: "cabbage",
      positions: [
        { x: 50, y: 22 },
        { x: 40.42, y: 76.31 },
        { x: 22.43, y: 45.14 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "pork",
      positions: [
        { x: 68, y: 28.55 },
        { x: 25.75, y: 64 },
        { x: 50, y: 50 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "mayo",
      positions: [
        { x: 77.57, y: 45.14 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "bonito-flakes",
      positions: [
        { x: 74.25, y: 64 },
        { x: 32, y: 28.55 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "nori",
      positions: [
        { x: 59.58, y: 76.31 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Expansion Batch 22 (#780, PROVISIONAL, ORIGINAL NOT CONFIRMED; Owner 2026-11-09): Reference Truth for `pizza-finocchi-salad` (mozzarella 3 / black-olive 2 / fennel 2 / mint 2 / orange 2 = 11 non-sauce pieces; the PAINT sauce is not a piece). 11 pieces -> the RT-01 multi-ring layout (`assignReferenceSlots`, interleaved). Slot assignment is GAMEPLAY / REFERENCE CALIBRATION, not source authority.
 */
export const PIZZA_FINOCCHI_SALAD_REFERENCE: ReferencePizza = {
  recipeId: "pizza-finocchi-salad",
  sauce: computeMechanicalSauceReference("pizza-finocchi-salad"),
  pieceGroups: [
    { ingredientId: "mozzarella", positions: [{ x: 50, y: 22 }, { x: 40.42, y: 76.31 }, { x: 60, y: 50 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "black-olive", positions: [{ x: 68, y: 28.55 }, { x: 25.75, y: 64 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "fennel", positions: [{ x: 77.57, y: 45.14 }, { x: 22.43, y: 45.14 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "mint", positions: [{ x: 74.25, y: 64 }, { x: 32, y: 28.55 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "LIGHT_LEAF" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "orange", positions: [{ x: 59.58, y: 76.31 }, { x: 40, y: 50 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
  ],
};

/**
 * Expansion Batch 22 (#780, PROVISIONAL, ORIGINAL NOT CONFIRMED; Owner 2026-11-09): Reference Truth for `pizza-cavolo-carote` (mozzarella 3 / carrot 2 / sunflower-seeds 2 / lemon 2 / red-cabbage 2 = 11 non-sauce pieces; the PAINT sauce is not a piece). 11 pieces -> the RT-01 multi-ring layout (`assignReferenceSlots`, interleaved). Slot assignment is GAMEPLAY / REFERENCE CALIBRATION, not source authority.
 */
export const PIZZA_CAVOLO_CAROTE_REFERENCE: ReferencePizza = {
  recipeId: "pizza-cavolo-carote",
  sauce: computeMechanicalSauceReference("pizza-cavolo-carote"),
  pieceGroups: [
    { ingredientId: "mozzarella", positions: [{ x: 50, y: 22 }, { x: 40.42, y: 76.31 }, { x: 60, y: 50 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "carrot", positions: [{ x: 68, y: 28.55 }, { x: 25.75, y: 64 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "sunflower-seeds", positions: [{ x: 77.57, y: 45.14 }, { x: 22.43, y: 45.14 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "lemon", positions: [{ x: 74.25, y: 64 }, { x: 32, y: 28.55 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "red-cabbage", positions: [{ x: 59.58, y: 76.31 }, { x: 40, y: 50 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
  ],
};

/**
 * Expansion Batch 22 (#780, PROVISIONAL, ORIGINAL NOT CONFIRMED; Owner 2026-11-09): Reference Truth for `pizza-radicchio-noci` (mozzarella 3 / walnut 2 / radicchio 2 = 7 non-sauce pieces; the PAINT sauce is not a piece). 7 pieces take the first 7 slots of the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment is GAMEPLAY / REFERENCE CALIBRATION, not source authority.
 */
export const PIZZA_RADICCHIO_NOCI_REFERENCE: ReferencePizza = {
  recipeId: "pizza-radicchio-noci",
  sauce: computeMechanicalSauceReference("pizza-radicchio-noci"),
  pieceGroups: [
    { ingredientId: "mozzarella", positions: [{ x: 50, y: 24 }, { x: 38, y: 79 }, { x: 58, y: 79 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "walnut", positions: [{ x: 73, y: 36 }, { x: 22, y: 63 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "radicchio", positions: [{ x: 76, y: 63 }, { x: 25, y: 36 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
  ],
};

/**
 * Expansion Batch 22 (#780, PROVISIONAL, ORIGINAL NOT CONFIRMED; Owner 2026-11-09): Reference Truth for `black-truffle-pizza` (mozzarella 3 / parmigiano 3 / truffle 2 = 8 non-sauce pieces; NO_SAUCE: the mechanical sauce reference of a `null` profile, like new-zealand-lamb-pizza). 8 pieces take the first 8 slots of the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment is GAMEPLAY / REFERENCE CALIBRATION, not source authority.
 */
export const BLACK_TRUFFLE_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "black-truffle-pizza",
  sauce: computeMechanicalSauceReference("black-truffle-pizza"),
  pieceGroups: [
    { ingredientId: "mozzarella", positions: [{ x: 50, y: 24 }, { x: 38, y: 79 }, { x: 50, y: 52 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "parmigiano", positions: [{ x: 73, y: 36 }, { x: 22, y: 63 }, { x: 58, y: 79 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "truffle", positions: [{ x: 76, y: 63 }, { x: 25, y: 36 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
  ],
};

/**
 * Expansion Batch 22 (#780, PROVISIONAL, ORIGINAL NOT CONFIRMED; Owner 2026-11-09): Reference Truth for `speck-e-brie` (brie 3 / mozzarella 3 / prosciutto-crudo 2 / walnut 2 = 10 non-sauce pieces; NO_SAUCE: the mechanical sauce reference of a `null` profile, like new-zealand-lamb-pizza). 10 pieces -> the RT-01 multi-ring layout (`assignReferenceSlots`, interleaved). Slot assignment is GAMEPLAY / REFERENCE CALIBRATION, not source authority.
 */
export const SPECK_E_BRIE_REFERENCE: ReferencePizza = {
  recipeId: "speck-e-brie",
  sauce: computeMechanicalSauceReference("speck-e-brie"),
  pieceGroups: [
    { ingredientId: "brie", positions: [{ x: 50, y: 22 }, { x: 59.58, y: 76.31 }, { x: 50, y: 50 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "mozzarella", positions: [{ x: 68, y: 28.55 }, { x: 25.75, y: 64 }, { x: 40.42, y: 76.31 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "prosciutto-crudo", positions: [{ x: 77.57, y: 45.14 }, { x: 22.43, y: 45.14 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "walnut", positions: [{ x: 74.25, y: 64 }, { x: 32, y: 28.55 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
  ],
};

/**
 * Expansion Batch 22 (#780, PROVISIONAL, ORIGINAL NOT CONFIRMED; Owner 2026-11-09): Reference Truth for `buffalo-chicken` (mozzarella 3 / gorgonzola 3 / chicken 2 = 8 non-sauce pieces; the PAINT sauce is not a piece). 8 pieces take the first 8 slots of the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment is GAMEPLAY / REFERENCE CALIBRATION, not source authority.
 */
export const BUFFALO_CHICKEN_REFERENCE: ReferencePizza = {
  recipeId: "buffalo-chicken",
  sauce: computeMechanicalSauceReference("buffalo-chicken"),
  pieceGroups: [
    { ingredientId: "mozzarella", positions: [{ x: 50, y: 24 }, { x: 38, y: 79 }, { x: 50, y: 52 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "gorgonzola", positions: [{ x: 73, y: 36 }, { x: 22, y: 63 }, { x: 58, y: 79 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "chicken", positions: [{ x: 76, y: 63 }, { x: 25, y: 36 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
  ],
};

/**
 * Expansion Batch 23 (#780, PROVISIONAL, ORIGINAL NOT CONFIRMED; Owner 2026-11-10): Reference Truth for `apple-cinnamon-dessert` (apple 2 / cinnamon 2 / cream-cheese 3 / walnut 2 = 9 non-sauce pieces; NO_SAUCE (Owner Q-1: an explicit GAMEPLAY decision, not a fact about the original): the mechanical sauce reference of a `null` profile, like speck-e-brie). 9 pieces -> the RT-01 multi-ring layout (`assignReferenceSlots`, interleaved). Slot assignment is GAMEPLAY / REFERENCE CALIBRATION, not source authority.
 */
export const APPLE_CINNAMON_DESSERT_REFERENCE: ReferencePizza = {
  recipeId: "apple-cinnamon-dessert",
  sauce: computeMechanicalSauceReference("apple-cinnamon-dessert"),
  pieceGroups: [
    { ingredientId: "apple", positions: [{ x: 50, y: 22 }, { x: 50, y: 78 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "cinnamon", positions: [{ x: 69.8, y: 30.2 }, { x: 30.2, y: 69.8 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "cream-cheese", positions: [{ x: 78, y: 50 }, { x: 22, y: 50 }, { x: 50, y: 50 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "walnut", positions: [{ x: 69.8, y: 69.8 }, { x: 30.2, y: 30.2 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
  ],
};

/**
 * Expansion Batch 23-b (#780, PROVISIONAL, ORIGINAL NOT CONFIRMED; Owner 2026-11-10): Reference Truth for `nutella-dessert-pizza` (cream-cheese 2 / banana 2 / chocolate 2 / powdered-sugar 2 = 8 non-sauce pieces; NO_SAUCE: the mechanical sauce reference of a `null` profile; chocolate is a scattered topping, Owner Q-2; the cream-cheese is the B23-b cheese base). 8 pieces take the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment is GAMEPLAY / REFERENCE CALIBRATION, not source authority.
 */
export const NUTELLA_DESSERT_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "nutella-dessert-pizza",
  sauce: computeMechanicalSauceReference("nutella-dessert-pizza"),
  pieceGroups: [
    { ingredientId: "cream-cheese", positions: [{ x: 50, y: 24 }, { x: 38, y: 79 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "banana", positions: [{ x: 73, y: 36 }, { x: 22, y: 63 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "chocolate", positions: [{ x: 76, y: 63 }, { x: 25, y: 36 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "powdered-sugar", positions: [{ x: 58, y: 79 }, { x: 50, y: 52 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
  ],
};

/**
 * Expansion Batch 23-b (#780, PROVISIONAL, ORIGINAL NOT CONFIRMED; Owner 2026-11-10): Reference Truth for `smore-dessert-pizza` (cream-cheese 2 / chocolate 2 / graham-cracker 2 / marshmallow 2 = 8 non-sauce pieces; NO_SAUCE (Owner Q-1: an explicit GAMEPLAY decision, not a fact about the original): the mechanical sauce reference of a `null` profile; the cream-cheese is the B23-b cheese base). 8 pieces take the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment is GAMEPLAY / REFERENCE CALIBRATION, not source authority.
 */
export const SMORE_DESSERT_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "smore-dessert-pizza",
  sauce: computeMechanicalSauceReference("smore-dessert-pizza"),
  pieceGroups: [
    { ingredientId: "cream-cheese", positions: [{ x: 50, y: 24 }, { x: 38, y: 79 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "chocolate", positions: [{ x: 73, y: 36 }, { x: 22, y: 63 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "graham-cracker", positions: [{ x: 76, y: 63 }, { x: 25, y: 36 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "marshmallow", positions: [{ x: 58, y: 79 }, { x: 50, y: 52 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
  ],
};

/**
 * Batch 7a: Reference Truth for `new-zealand-lamb-pizza` (NO_SAUCE: `sauce: null`, the `aussie` shape). Pieces (mozzarella 2 / rosemary 1 / lamb 3 / sweet-potato 2 = 8) take
 * the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment is GAMEPLAY / REFERENCE CALIBRATION,
 * not source authority.
 */
export const NEW_ZEALAND_LAMB_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "new-zealand-lamb-pizza",
  sauce: computeMechanicalSauceReference("new-zealand-lamb-pizza"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "rosemary",
      positions: [
        { x: 73, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "LIGHT_LEAF",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "lamb",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
        { x: 50, y: 52 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "sweet-potato",
      positions: [
        { x: 58, y: 79 },
        { x: 22, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * B11 S1 (olive-oil PAINT_TEMPORARY sauce; PROVISIONAL SPEC, ORIGINAL NOT CONFIRMED): Reference Truth for `boscaiola`. Pieces take the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment and the sauce quantity / coverage (the shared mechanical derivation) are GAMEPLAY / REFERENCE CALIBRATION, not source authority.
 */
export const BOSCAIOLA_REFERENCE: ReferencePizza = {
  recipeId: "boscaiola",
  sauce: computeMechanicalSauceReference("boscaiola"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "porcini",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "sausage",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
        { x: 50, y: 52 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * B11 S1 (NO_SAUCE; PROVISIONAL SPEC, ORIGINAL NOT CONFIRMED): Reference Truth for `porcini-pizza`. Pieces take the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment and the sauce quantity / coverage (the shared mechanical derivation) are GAMEPLAY / REFERENCE CALIBRATION, not source authority.
 */
export const PORCINI_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "porcini-pizza",
  sauce: computeMechanicalSauceReference("porcini-pizza"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
        { x: 50, y: 52 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "porcini",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "garlic",
      positions: [
        { x: 76, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "parsley",
      positions: [
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "LIGHT_LEAF",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * B11 S1 (tomato-sauce PAINT; PROVISIONAL SPEC, ORIGINAL NOT CONFIRMED): Reference Truth for `pescatore`. Pieces take the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment and the sauce quantity / coverage (the shared mechanical derivation) are GAMEPLAY / REFERENCE CALIBRATION, not source authority.
 */
export const PESCATORE_REFERENCE: ReferencePizza = {
  recipeId: "pescatore",
  sauce: computeMechanicalSauceReference("pescatore"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 50, y: 52 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "shrimp",
      positions: [
        { x: 73, y: 36 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "clam",
      positions: [
        { x: 76, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "mussel",
      positions: [
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "garlic",
      positions: [
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "parsley",
      positions: [
        { x: 22, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "LIGHT_LEAF",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Expansion Batch 12 (tomato-sauce PAINT; PROVISIONAL SPEC, ORIGINAL NOT CONFIRMED): Reference Truth for `supreme-pizza`. Pieces take the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment and the sauce quantity / coverage (the shared mechanical derivation) are GAMEPLAY / REFERENCE CALIBRATION, not source authority.
 */
export const SUPREME_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "supreme-pizza",
  sauce: computeMechanicalSauceReference("supreme-pizza"),
  pieceGroups: [
    {
      ingredientId: "pepperoni",
      positions: [
        { x: 50, y: 24 },
        { x: 50, y: 52 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "sausage",
      positions: [
        { x: 73, y: 36 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "mushroom",
      positions: [
        { x: 76, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "onion",
      positions: [
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "bell-pepper",
      positions: [
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "black-olive",
      positions: [
        { x: 22, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Expansion Batch 12 (tomato-sauce PAINT; PROVISIONAL SPEC, ORIGINAL NOT CONFIRMED): Reference Truth for `pizza-alla-norma`. Pieces take the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment and the sauce quantity / coverage (the shared mechanical derivation) are GAMEPLAY / REFERENCE CALIBRATION, not source authority.
 */
export const PIZZA_ALLA_NORMA_REFERENCE: ReferencePizza = {
  recipeId: "pizza-alla-norma",
  sauce: computeMechanicalSauceReference("pizza-alla-norma"),
  pieceGroups: [
    {
      ingredientId: "eggplant",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
        { x: 50, y: 52 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "ricotta-salata",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "basil",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "LIGHT_LEAF",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Multi-Sauce S3 / Square Dough E-2 (#521): Reference Truth for `grandma-pizza` (two required sauces, square pan). `sauce` is the PRIMARY tomato-sauce target only (RECIPE_SAUCE_PROFILES); on the tray Scoring 2.0 and the
 * Completion Gate swap it for the square Reference (../logic/pan/squareReference.ts, E-1). The olive-oil is a presence-only secondary sauce, neither a piece nor a Reference target.
 * Pieces (mozzarella 3 / garlic 2 = 5) sit on a square grid inside the pan: mozzarella on the upper row, garlic on the lower row (kept within REFERENCE_SLOT_MAX_RADIUS of the centre).
 * Slot assignment is GAMEPLAY / REFERENCE CALIBRATION, not source authority.
 */
export const GRANDMA_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "grandma-pizza",
  sauce: computeMechanicalSauceReference("grandma-pizza"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 30, y: 30 },
        { x: 50, y: 30 },
        { x: 70, y: 30 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "garlic",
      positions: [
        { x: 38, y: 70 },
        { x: 62, y: 70 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Expansion Batch 13 (Issue #708; NO_SAUCE; PROVISIONAL SPEC, ORIGINAL NOT CONFIRMED): Reference Truth for `potato-mayo-pizza`. Pieces take the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment and the sauce quantity / coverage (the shared mechanical derivation) are GAMEPLAY / REFERENCE CALIBRATION, not source authority.
 */
export const POTATO_MAYO_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "potato-mayo-pizza",
  sauce: computeMechanicalSauceReference("potato-mayo-pizza"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 22, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "potato",
      positions: [
        { x: 73, y: 36 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "bacon",
      positions: [
        { x: 76, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "corn",
      positions: [
        { x: 58, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "mayo",
      positions: [
        { x: 38, y: 79 },
        { x: 50, y: 52 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Expansion Batch 14 (PAINT fromage-blanc-sauce; PROVISIONAL SPEC, ORIGINAL NOT CONFIRMED): Reference Truth for `moussaka-style-pizza`. Pieces (feta 2 / eggplant 2 / lamb 2 / cinnamon 2 = 8; the sauce is not a piece) take the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment and the sauce quantity / coverage (the shared mechanical derivation) are GAMEPLAY / REFERENCE CALIBRATION, not source authority.
 */
export const MOUSSAKA_STYLE_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "moussaka-style-pizza",
  sauce: computeMechanicalSauceReference("moussaka-style-pizza"),
  pieceGroups: [
    {
      ingredientId: "feta",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "eggplant",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "lamb",
      positions: [
        { x: 76, y: 63 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "cinnamon",
      positions: [
        { x: 58, y: 79 },
        { x: 50, y: 52 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * B12 (Issue #706; NO_SAUCE; PROVISIONAL SPEC, ORIGINAL NOT CONFIRMED): Reference Truth for `jamaican-jerk-chicken-pizza`. Pieces take the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order. Slot assignment and the sauce quantity / coverage (the shared mechanical derivation) are GAMEPLAY / REFERENCE CALIBRATION, not source authority.
 */
export const JAMAICAN_JERK_CHICKEN_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "jamaican-jerk-chicken-pizza",
  sauce: computeMechanicalSauceReference("jamaican-jerk-chicken-pizza"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "chicken",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
        { x: 50, y: 52 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "green-pepper",
      positions: [
        { x: 76, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "pineapple",
      positions: [
        { x: 58, y: 79 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/**
 * Expansion Batch 15 (Issue #728; NO_SAUCE = a suya-only Owner exception; PROVISIONAL SPEC, ORIGINAL (pizzadb.jp) NOT CONFIRMED): Reference Truth for `nigerian-suya-pizza`. Pieces (mozzarella 2 / beef 3 / green-pepper 1 / onion 2 = 8) take the RT-01 8-piece ring interleaved per ingredient (Scoring 3.0 finding 1 (a)) in `requiredIngredients` order, the same slot geometry as `jamaican-jerk-chicken-pizza` (same counts). Slot assignment and the sauce quantity / coverage are GAMEPLAY ASSUMPTIONS, not source.
 */
export const NIGERIAN_SUYA_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "nigerian-suya-pizza",
  sauce: computeMechanicalSauceReference("nigerian-suya-pizza"),
  pieceGroups: [
    {
      ingredientId: "mozzarella",
      positions: [
        { x: 50, y: 24 },
        { x: 38, y: 79 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "beef",
      positions: [
        { x: 73, y: 36 },
        { x: 22, y: 63 },
        { x: 50, y: 52 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "green-pepper",
      positions: [
        { x: 76, y: 63 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
    {
      ingredientId: "onion",
      positions: [
        { x: 58, y: 79 },
        { x: 25, y: 36 },
      ],
      interaction: {
        family: "TAP_PLACE",
        primaryInput: "DRAG_FROM_TRAY",
        fallbackInput: "TAP_ON_PIZZA",
        landingStyle: "HEAVY_SQUASH",
      },
      matching: { fullCreditRadius: 8, zeroCreditRadius: 22 },
    },
  ],
};

/** Expansion Batch 24 (#780; train spec `T24-R1`, generated by tools/train-kit -- PROVISIONAL SPEC, GAMEPLAY ASSUMPTION unless its Result Report says otherwise): Reference Truth for `diavola-pizza`; slots from assignReferenceSlots (RT-01) in requiredIngredients order. GAMEPLAY / REFERENCE CALIBRATION, not source authority. */
export const DIAVOLA_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "diavola-pizza",
  sauce: computeMechanicalSauceReference("diavola-pizza"),
  pieceGroups: [
    { ingredientId: "mozzarella", positions: [{ x: 50, y: 24 }, { x: 38, y: 79 }, { x: 76, y: 63 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "spicy-salami", positions: [{ x: 73, y: 36 }, { x: 58, y: 79 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
  ],
};

/** Expansion Batch 24 (#780; train spec `T24-R1`, generated by tools/train-kit -- PROVISIONAL SPEC, GAMEPLAY ASSUMPTION unless its Result Report says otherwise): Reference Truth for `frutti-di-mare`; slots from assignReferenceSlots (RT-01) in requiredIngredients order. GAMEPLAY / REFERENCE CALIBRATION, not source authority. */
export const FRUTTI_DI_MARE_REFERENCE: ReferencePizza = {
  recipeId: "frutti-di-mare",
  sauce: computeMechanicalSauceReference("frutti-di-mare"),
  pieceGroups: [
    { ingredientId: "clam", positions: [{ x: 50, y: 24 }, { x: 38, y: 79 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "mussel", positions: [{ x: 73, y: 36 }, { x: 22, y: 63 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "shrimp", positions: [{ x: 76, y: 63 }, { x: 25, y: 36 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "squid", positions: [{ x: 58, y: 79 }, { x: 50, y: 52 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
  ],
};

/** Expansion Batch 24 (#780; train spec `T24-R1`, generated by tools/train-kit -- PROVISIONAL SPEC, GAMEPLAY ASSUMPTION unless its Result Report says otherwise): Reference Truth for `peruvian-aji-amarillo`; slots from assignReferenceSlots (RT-01) in requiredIngredients order. GAMEPLAY / REFERENCE CALIBRATION, not source authority. */
export const PERUVIAN_AJI_AMARILLO_REFERENCE: ReferencePizza = {
  recipeId: "peruvian-aji-amarillo",
  sauce: computeMechanicalSauceReference("peruvian-aji-amarillo"),
  pieceGroups: [
    { ingredientId: "mozzarella", positions: [{ x: 50, y: 24 }, { x: 38, y: 79 }, { x: 58, y: 79 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "black-olive", positions: [{ x: 73, y: 36 }, { x: 22, y: 63 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "chicken", positions: [{ x: 76, y: 63 }, { x: 25, y: 36 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
  ],
};

/** Expansion Batch 24 (#780; train spec `T24-R1`, generated by tools/train-kit -- PROVISIONAL SPEC, GAMEPLAY ASSUMPTION unless its Result Report says otherwise): Reference Truth for `south-african-boerewors`; slots from assignReferenceSlots (RT-01) in requiredIngredients order. GAMEPLAY / REFERENCE CALIBRATION, not source authority. */
export const SOUTH_AFRICAN_BOEREWORS_REFERENCE: ReferencePizza = {
  recipeId: "south-african-boerewors",
  sauce: computeMechanicalSauceReference("south-african-boerewors"),
  pieceGroups: [
    { ingredientId: "mozzarella", positions: [{ x: 50, y: 24 }, { x: 38, y: 79 }, { x: 58, y: 79 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "onion", positions: [{ x: 73, y: 36 }, { x: 22, y: 63 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "sausage", positions: [{ x: 76, y: 63 }, { x: 25, y: 36 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
  ],
};

/** Expansion Batch 24 (#780; train spec `T24-R1`, generated by tools/train-kit -- PROVISIONAL SPEC, GAMEPLAY ASSUMPTION unless its Result Report says otherwise): Reference Truth for `thai-chicken-pizza`; slots from assignReferenceSlots (RT-01) in requiredIngredients order. GAMEPLAY / REFERENCE CALIBRATION, not source authority. */
export const THAI_CHICKEN_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "thai-chicken-pizza",
  sauce: computeMechanicalSauceReference("thai-chicken-pizza"),
  pieceGroups: [
    { ingredientId: "mozzarella", positions: [{ x: 50, y: 24 }, { x: 38, y: 79 }, { x: 58, y: 79 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "chicken", positions: [{ x: 73, y: 36 }, { x: 22, y: 63 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "cilantro", positions: [{ x: 76, y: 63 }, { x: 25, y: 36 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "LIGHT_LEAF" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
  ],
};

/** Expansion Batch 24 (#780; train spec `T24-R1`, generated by tools/train-kit -- PROVISIONAL SPEC, GAMEPLAY ASSUMPTION unless its Result Report says otherwise): Reference Truth for `peking-duck-pizza`; slots from assignReferenceSlots (RT-01) in requiredIngredients order. GAMEPLAY / REFERENCE CALIBRATION, not source authority. */
export const PEKING_DUCK_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "peking-duck-pizza",
  sauce: computeMechanicalSauceReference("peking-duck-pizza"),
  pieceGroups: [
    { ingredientId: "mozzarella", positions: [{ x: 50, y: 22 }, { x: 50, y: 78 }, { x: 50, y: 50 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "cucumber", positions: [{ x: 69.8, y: 30.2 }, { x: 30.2, y: 69.8 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "green-onion", positions: [{ x: 78, y: 50 }, { x: 22, y: 50 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "LIGHT_LEAF" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "peking-duck", positions: [{ x: 69.8, y: 69.8 }, { x: 30.2, y: 30.2 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
  ],
};
/** Expansion Batch 25 independent (#780; train spec `T25-R2c-independent`, generated by tools/train-kit -- PROVISIONAL SPEC, GAMEPLAY ASSUMPTION unless its Result Report says otherwise): Reference Truth for `buffalo-cauliflower-pizza`; slots from assignReferenceSlots (RT-01) in requiredIngredients order. GAMEPLAY / REFERENCE CALIBRATION, not source authority. */
export const BUFFALO_CAULIFLOWER_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "buffalo-cauliflower-pizza",
  sauce: computeMechanicalSauceReference("buffalo-cauliflower-pizza"),
  pieceGroups: [
    { ingredientId: "mozzarella", positions: [{ x: 50, y: 24 }, { x: 38, y: 79 }, { x: 50, y: 52 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "gorgonzola", positions: [{ x: 73, y: 36 }, { x: 22, y: 63 }, { x: 58, y: 79 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "cauliflower", positions: [{ x: 76, y: 63 }, { x: 25, y: 36 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
  ],
};

/** Expansion Batch 25 independent (#780; train spec `T25-R2c-independent`, generated by tools/train-kit -- PROVISIONAL SPEC, GAMEPLAY ASSUMPTION unless its Result Report says otherwise): Reference Truth for `swedish-kebab-pizza`; slots from assignReferenceSlots (RT-01) in requiredIngredients order. GAMEPLAY / REFERENCE CALIBRATION, not source authority. */
export const SWEDISH_KEBAB_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "swedish-kebab-pizza",
  sauce: computeMechanicalSauceReference("swedish-kebab-pizza"),
  pieceGroups: [
    { ingredientId: "mozzarella", positions: [{ x: 50, y: 24 }, { x: 38, y: 79 }, { x: 76, y: 63 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "lettuce", positions: [{ x: 73, y: 36 }, { x: 58, y: 79 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
  ],
};

/** Expansion Batch 25 independent (#780; train spec `T25-R2c-independent`, generated by tools/train-kit -- PROVISIONAL SPEC, GAMEPLAY ASSUMPTION unless its Result Report says otherwise): Reference Truth for `banh-mi-pizza`; slots from assignReferenceSlots (RT-01) in requiredIngredients order. GAMEPLAY / REFERENCE CALIBRATION, not source authority. */
export const BANH_MI_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "banh-mi-pizza",
  sauce: computeMechanicalSauceReference("banh-mi-pizza"),
  pieceGroups: [
    { ingredientId: "mozzarella", positions: [{ x: 50, y: 20 }, { x: 24.02, y: 65 }, { x: 50, y: 62 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "carrot", positions: [{ x: 69.28, y: 27.02 }, { x: 20.46, y: 44.79 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "cilantro", positions: [{ x: 79.54, y: 44.79 }, { x: 30.72, y: 27.02 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "LIGHT_LEAF" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "daikon", positions: [{ x: 75.98, y: 65 }, { x: 39.61, y: 44 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "ham", positions: [{ x: 60.26, y: 78.19 }, { x: 60.39, y: 44 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "liver-pate", positions: [{ x: 39.74, y: 78.19 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
  ],
};

/** Expansion Batch 25 independent (#780; train spec `T25-R2c-independent`, generated by tools/train-kit -- PROVISIONAL SPEC, GAMEPLAY ASSUMPTION unless its Result Report says otherwise): Reference Truth for `mexican-elote-pizza`; slots from assignReferenceSlots (RT-01) in requiredIngredients order. GAMEPLAY / REFERENCE CALIBRATION, not source authority. */
export const MEXICAN_ELOTE_PIZZA_REFERENCE: ReferencePizza = {
  recipeId: "mexican-elote-pizza",
  sauce: computeMechanicalSauceReference("mexican-elote-pizza"),
  pieceGroups: [
    { ingredientId: "feta", positions: [{ x: 50, y: 22 }, { x: 40.42, y: 76.31 }, { x: 60, y: 50 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "corn", positions: [{ x: 68, y: 28.55 }, { x: 25.75, y: 64 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "mayo", positions: [{ x: 77.57, y: 45.14 }, { x: 22.43, y: 45.14 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "paprika-powder", positions: [{ x: 74.25, y: 64 }, { x: 32, y: 28.55 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "lime", positions: [{ x: 59.58, y: 76.31 }, { x: 40, y: 50 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
  ],
};

/** Expansion Batch 25 independent (#780; train spec `T25-R2c-independent`, generated by tools/train-kit -- PROVISIONAL SPEC, GAMEPLAY ASSUMPTION unless its Result Report says otherwise): Reference Truth for `pizza-asparagi-limone`; slots from assignReferenceSlots (RT-01) in requiredIngredients order. GAMEPLAY / REFERENCE CALIBRATION, not source authority. */
export const PIZZA_ASPARAGI_LIMONE_REFERENCE: ReferencePizza = {
  recipeId: "pizza-asparagi-limone",
  sauce: computeMechanicalSauceReference("pizza-asparagi-limone"),
  pieceGroups: [
    { ingredientId: "mozzarella", positions: [{ x: 50, y: 22 }, { x: 59.58, y: 76.31 }, { x: 50, y: 50 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "parmigiano", positions: [{ x: 68, y: 28.55 }, { x: 25.75, y: 64 }, { x: 40.42, y: 76.31 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "asparagus", positions: [{ x: 77.57, y: 45.14 }, { x: 22.43, y: 45.14 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "lemon", positions: [{ x: 74.25, y: 64 }, { x: 32, y: 28.55 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
  ],
};
/** Expansion Batch 25 I-7 final (#780; train spec `T25-I7-final`, generated by tools/train-kit -- PROVISIONAL SPEC, GAMEPLAY ASSUMPTION unless its Result Report says otherwise): Reference Truth for `pizza-salad`; slots from assignReferenceSlots (RT-01) in requiredIngredients order. GAMEPLAY / REFERENCE CALIBRATION, not source authority. */
export const PIZZA_SALAD_REFERENCE: ReferencePizza = {
  recipeId: "pizza-salad",
  sauce: computeMechanicalSauceReference("pizza-salad"),
  pieceGroups: [
    { ingredientId: "mozzarella", positions: [{ x: 50, y: 22 }, { x: 50, y: 78 }, { x: 50, y: 50 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "corn", positions: [{ x: 69.8, y: 30.2 }, { x: 30.2, y: 69.8 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "cucumber", positions: [{ x: 78, y: 50 }, { x: 22, y: 50 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
    { ingredientId: "lettuce", positions: [{ x: 69.8, y: 69.8 }, { x: 30.2, y: 30.2 }], interaction: { family: "TAP_PLACE", primaryInput: "DRAG_FROM_TRAY", fallbackInput: "TAP_ON_PIZZA", landingStyle: "HEAVY_SQUASH" }, matching: { fullCreditRadius: 8, zeroCreditRadius: 22 } },
  ],
};
const REFERENCE_PIZZAS: ReadonlyMap<RecipeId, ReferencePizza> = new Map([
  [MARGHERITA_REFERENCE.recipeId, MARGHERITA_REFERENCE],
  [MARINARA_REFERENCE.recipeId, MARINARA_REFERENCE],
  [FUNGHI_REFERENCE.recipeId, FUNGHI_REFERENCE],
  [GENOVESE_REFERENCE.recipeId, GENOVESE_REFERENCE],
  [FUGAZZA_REFERENCE.recipeId, FUGAZZA_REFERENCE],
  [BISMARCK_REFERENCE.recipeId, BISMARCK_REFERENCE],
  [QUATTRO_FORMAGGI_REFERENCE.recipeId, QUATTRO_FORMAGGI_REFERENCE],
  [SALSICCIA_REFERENCE.recipeId, SALSICCIA_REFERENCE],
  [PEPPERONI_REFERENCE.recipeId, PEPPERONI_REFERENCE],
  [NAPOLETANA_REFERENCE.recipeId, NAPOLETANA_REFERENCE],
  [TONNO_E_CIPOLLA_REFERENCE.recipeId, TONNO_E_CIPOLLA_REFERENCE],
  [PIZZA_BIANCA_REFERENCE.recipeId, PIZZA_BIANCA_REFERENCE],
  [BREAKFAST_PIZZA_REFERENCE.recipeId, BREAKFAST_PIZZA_REFERENCE],
  [CAPRICCIOSA_REFERENCE.recipeId, CAPRICCIOSA_REFERENCE],
  [MEAT_LOVERS_REFERENCE.recipeId, MEAT_LOVERS_REFERENCE],
  [MELANZANE_PIZZA_REFERENCE.recipeId, MELANZANE_PIZZA_REFERENCE],
  [PARMIGIANA_PIZZA_REFERENCE.recipeId, PARMIGIANA_PIZZA_REFERENCE],
  [BAMBINO_REFERENCE.recipeId, BAMBINO_REFERENCE],
  [HAWAIIAN_REFERENCE.recipeId, HAWAIIAN_REFERENCE],
  [PIZZA_PORTUGUESA_REFERENCE.recipeId, PIZZA_PORTUGUESA_REFERENCE],
  [PESTO_TONNO_REFERENCE.recipeId, PESTO_TONNO_REFERENCE],
  [NEW_HAVEN_APIZZA_REFERENCE.recipeId, NEW_HAVEN_APIZZA_REFERENCE],
  [PESTO_CAPRESE_REFERENCE.recipeId, PESTO_CAPRESE_REFERENCE],
  [PESTO_PATATE_REFERENCE.recipeId, PESTO_PATATE_REFERENCE],
  [PUTTANESCA_PIZZA_REFERENCE.recipeId, PUTTANESCA_PIZZA_REFERENCE],
  [BRAZILIAN_CALABRESA_REFERENCE.recipeId, BRAZILIAN_CALABRESA_REFERENCE],
  [PESTO_POLLO_REFERENCE.recipeId, PESTO_POLLO_REFERENCE],
  [PESTO_GAMBERI_REFERENCE.recipeId, PESTO_GAMBERI_REFERENCE],
  [VONGOLE_REFERENCE.recipeId, VONGOLE_REFERENCE],
  [PESTO_VEGETARIANA_REFERENCE.recipeId, PESTO_VEGETARIANA_REFERENCE],
  [RATATOUILLE_PIZZA_REFERENCE.recipeId, RATATOUILLE_PIZZA_REFERENCE],
  [AUSSIE_REFERENCE.recipeId, AUSSIE_REFERENCE],
  [PESTO_TRAPANESE_REFERENCE.recipeId, PESTO_TRAPANESE_REFERENCE],
  [BABA_GANOUSH_PIZZA_REFERENCE.recipeId, BABA_GANOUSH_PIZZA_REFERENCE],
  [PROSCIUTTO_FUNGHI_REFERENCE.recipeId, PROSCIUTTO_FUNGHI_REFERENCE],
  [VEGGIE_SUPREME_PIZZA_REFERENCE.recipeId, VEGGIE_SUPREME_PIZZA_REFERENCE],
  [VEGAN_CASHEW_CHEESE_PIZZA_REFERENCE.recipeId, VEGAN_CASHEW_CHEESE_PIZZA_REFERENCE],
  [CALABRESA_ARGENTINA_REFERENCE.recipeId, CALABRESA_ARGENTINA_REFERENCE],
  [JAMON_SERRANO_PIZZA_REFERENCE.recipeId, JAMON_SERRANO_PIZZA_REFERENCE],
  [RUCOLA_E_GRANA_REFERENCE.recipeId, RUCOLA_E_GRANA_REFERENCE],
  [PESTO_SALMONE_REFERENCE.recipeId, PESTO_SALMONE_REFERENCE],
  [BACALHAU_REFERENCE.recipeId, BACALHAU_REFERENCE],
  [FULL_ENGLISH_PIZZA_REFERENCE.recipeId, FULL_ENGLISH_PIZZA_REFERENCE],
  [PALMITO_PIZZA_REFERENCE.recipeId, PALMITO_PIZZA_REFERENCE],
  [POLISH_KIELBASA_REFERENCE.recipeId, POLISH_KIELBASA_REFERENCE],
  [PORCHETTA_PIZZA_REFERENCE.recipeId, PORCHETTA_PIZZA_REFERENCE],
  [SALSICCIA_E_FRIARIELLI_REFERENCE.recipeId, SALSICCIA_E_FRIARIELLI_REFERENCE],
  [BRAZILIAN_CATUPIRY_CORN_PIZZA_REFERENCE.recipeId, BRAZILIAN_CATUPIRY_CORN_PIZZA_REFERENCE],
  [JALAPENO_POPPER_PIZZA_REFERENCE.recipeId, JALAPENO_POPPER_PIZZA_REFERENCE],
  [PIZZA_FETA_ELINIKI_REFERENCE.recipeId, PIZZA_FETA_ELINIKI_REFERENCE],
  [PIZZA_MOSCOW_REFERENCE.recipeId, PIZZA_MOSCOW_REFERENCE],
  [PIZZA_BIANCA_RICOTTA_REFERENCE.recipeId, PIZZA_BIANCA_RICOTTA_REFERENCE],
  [PIZZA_OVERLOAD_REFERENCE.recipeId, PIZZA_OVERLOAD_REFERENCE],
  [CALIFORNIA_STYLE_PIZZA_REFERENCE.recipeId, CALIFORNIA_STYLE_PIZZA_REFERENCE],
  [SPINACH_ARTICHOKE_PIZZA_REFERENCE.recipeId, SPINACH_ARTICHOKE_PIZZA_REFERENCE],
  [EGGPLANT_RICOTTA_PIZZA_REFERENCE.recipeId, EGGPLANT_RICOTTA_PIZZA_REFERENCE],
  [NEW_ZEALAND_LAMB_PIZZA_REFERENCE.recipeId, NEW_ZEALAND_LAMB_PIZZA_REFERENCE],
  [CHILEAN_NAPOLITANA_REFERENCE.recipeId, CHILEAN_NAPOLITANA_REFERENCE],
  [SPANISH_CHORIZO_PIZZA_REFERENCE.recipeId, SPANISH_CHORIZO_PIZZA_REFERENCE],
  [FRANGO_CATUPIRY_REFERENCE.recipeId, FRANGO_CATUPIRY_REFERENCE],
  [SHIRASU_PIZZA_REFERENCE.recipeId, SHIRASU_PIZZA_REFERENCE],
  [FLAMMKUCHEN_REFERENCE.recipeId, FLAMMKUCHEN_REFERENCE],
  [SICHUAN_EGGPLANT_PIZZA_REFERENCE.recipeId, SICHUAN_EGGPLANT_PIZZA_REFERENCE],
  [CURRY_PIZZA_JAPAN_REFERENCE.recipeId, CURRY_PIZZA_JAPAN_REFERENCE],
  [RENDANG_PIZZA_REFERENCE.recipeId, RENDANG_PIZZA_REFERENCE],
  [CURRYWURST_REFERENCE.recipeId, CURRYWURST_REFERENCE],
  [TANDOORI_PANEER_PIZZA_REFERENCE.recipeId, TANDOORI_PANEER_PIZZA_REFERENCE],
  [CUBAN_PIZZA_REFERENCE.recipeId, CUBAN_PIZZA_REFERENCE],
  [BOSCAIOLA_REFERENCE.recipeId, BOSCAIOLA_REFERENCE],
  [PORCINI_PIZZA_REFERENCE.recipeId, PORCINI_PIZZA_REFERENCE],
  [PESCATORE_REFERENCE.recipeId, PESCATORE_REFERENCE],
  [JAMAICAN_JERK_CHICKEN_PIZZA_REFERENCE.recipeId, JAMAICAN_JERK_CHICKEN_PIZZA_REFERENCE],
  [SUPREME_PIZZA_REFERENCE.recipeId, SUPREME_PIZZA_REFERENCE],
  [PIZZA_ALLA_NORMA_REFERENCE.recipeId, PIZZA_ALLA_NORMA_REFERENCE],
  [POTATO_MAYO_PIZZA_REFERENCE.recipeId, POTATO_MAYO_PIZZA_REFERENCE],
  [MOUSSAKA_STYLE_PIZZA_REFERENCE.recipeId, MOUSSAKA_STYLE_PIZZA_REFERENCE],
  [NIGERIAN_SUYA_PIZZA_REFERENCE.recipeId, NIGERIAN_SUYA_PIZZA_REFERENCE],
  [GRANDMA_PIZZA_REFERENCE.recipeId, GRANDMA_PIZZA_REFERENCE],
  [IKURA_SALMON_PIZZA_REFERENCE.recipeId, IKURA_SALMON_PIZZA_REFERENCE],
  [YUZU_SHRIMP_PIZZA_REFERENCE.recipeId, YUZU_SHRIMP_PIZZA_REFERENCE],
  [EGGPLANT_TAHINI_PIZZA_REFERENCE.recipeId, EGGPLANT_TAHINI_PIZZA_REFERENCE],
  [BBQ_CHICKEN_PIZZA_REFERENCE.recipeId, BBQ_CHICKEN_PIZZA_REFERENCE],
  [UME_SHISO_PIZZA_REFERENCE.recipeId, UME_SHISO_PIZZA_REFERENCE],
  [GOULASH_PIZZA_REFERENCE.recipeId, GOULASH_PIZZA_REFERENCE],
  [BAINGAN_BHARTA_PIZZA_REFERENCE.recipeId, BAINGAN_BHARTA_PIZZA_REFERENCE],
  [REINA_PEPIADA_PIZZA_REFERENCE.recipeId, REINA_PEPIADA_PIZZA_REFERENCE],
  [PESTO_BURRATA_PIZZA_REFERENCE.recipeId, PESTO_BURRATA_PIZZA_REFERENCE],
  [PIZZA_ALLA_CRUDAIOLA_REFERENCE.recipeId, PIZZA_ALLA_CRUDAIOLA_REFERENCE],
  [PESTO_NOCI_PIZZA_REFERENCE.recipeId, PESTO_NOCI_PIZZA_REFERENCE],
  [WASABI_BEEF_PIZZA_REFERENCE.recipeId, WASABI_BEEF_PIZZA_REFERENCE],
  [TARAKO_CREAM_PIZZA_REFERENCE.recipeId, TARAKO_CREAM_PIZZA_REFERENCE],
  [EGGPLANT_DENGAKU_PIZZA_REFERENCE.recipeId, EGGPLANT_DENGAKU_PIZZA_REFERENCE],
  [TACO_PIZZA_REFERENCE.recipeId, TACO_PIZZA_REFERENCE],
  [OKONOMIYAKI_STYLE_PIZZA_REFERENCE.recipeId, OKONOMIYAKI_STYLE_PIZZA_REFERENCE],
  [PIZZA_FINOCCHI_SALAD_REFERENCE.recipeId, PIZZA_FINOCCHI_SALAD_REFERENCE],
  [PIZZA_CAVOLO_CAROTE_REFERENCE.recipeId, PIZZA_CAVOLO_CAROTE_REFERENCE],
  [PIZZA_RADICCHIO_NOCI_REFERENCE.recipeId, PIZZA_RADICCHIO_NOCI_REFERENCE],
  [BLACK_TRUFFLE_PIZZA_REFERENCE.recipeId, BLACK_TRUFFLE_PIZZA_REFERENCE],
  [SPECK_E_BRIE_REFERENCE.recipeId, SPECK_E_BRIE_REFERENCE],
  [BUFFALO_CHICKEN_REFERENCE.recipeId, BUFFALO_CHICKEN_REFERENCE],
  [APPLE_CINNAMON_DESSERT_REFERENCE.recipeId, APPLE_CINNAMON_DESSERT_REFERENCE],
  [NUTELLA_DESSERT_PIZZA_REFERENCE.recipeId, NUTELLA_DESSERT_PIZZA_REFERENCE],
  [SMORE_DESSERT_PIZZA_REFERENCE.recipeId, SMORE_DESSERT_PIZZA_REFERENCE],
  [DIAVOLA_PIZZA_REFERENCE.recipeId, DIAVOLA_PIZZA_REFERENCE],
  [FRUTTI_DI_MARE_REFERENCE.recipeId, FRUTTI_DI_MARE_REFERENCE],
  [PERUVIAN_AJI_AMARILLO_REFERENCE.recipeId, PERUVIAN_AJI_AMARILLO_REFERENCE],
  [SOUTH_AFRICAN_BOEREWORS_REFERENCE.recipeId, SOUTH_AFRICAN_BOEREWORS_REFERENCE],
  [THAI_CHICKEN_PIZZA_REFERENCE.recipeId, THAI_CHICKEN_PIZZA_REFERENCE],
  [PEKING_DUCK_PIZZA_REFERENCE.recipeId, PEKING_DUCK_PIZZA_REFERENCE],
  [BUFFALO_CAULIFLOWER_PIZZA_REFERENCE.recipeId, BUFFALO_CAULIFLOWER_PIZZA_REFERENCE],
  [SWEDISH_KEBAB_PIZZA_REFERENCE.recipeId, SWEDISH_KEBAB_PIZZA_REFERENCE],
  [BANH_MI_PIZZA_REFERENCE.recipeId, BANH_MI_PIZZA_REFERENCE],
  [MEXICAN_ELOTE_PIZZA_REFERENCE.recipeId, MEXICAN_ELOTE_PIZZA_REFERENCE],
  [PIZZA_ASPARAGI_LIMONE_REFERENCE.recipeId, PIZZA_ASPARAGI_LIMONE_REFERENCE],
  [PIZZA_SALAD_REFERENCE.recipeId, PIZZA_SALAD_REFERENCE],
  [PINSA_ROMANA_REFERENCE.recipeId, PINSA_ROMANA_REFERENCE],
]);
for (const ref of REFERENCE_PIZZAS.values()) deepFreezeReference(ref);

/**
 * Returns the Reference Pizza for `recipeId`, or null for an unrecognized id.
 *
 * B2 PART C2 (see docs/reports/TETO_SCORING2-B2_REFERENCE-COVERAGE_Result.md section 14):
 * coverage is now all 7 recipes -- every entry's `pieceGroups` is the exact geometry that
 * report proposed (sections 9/11/13) and ChatGPT's review approved for that recipe
 * specifically, never a fabricated stand-in. Bismarck's `egg` group is the one deliberate
 * departure from the otherwise-universal 8/22 tolerance (14/30, section 13.1) -- that is a
 * one-off, recipe-specific judgment call, not a new default for any future single-piece group.
 */
export function getReferencePizza(recipeId: string): ReferencePizza | null {
  if (isGatedOffRecipeId(recipeId)) return null; // a gated late recipe (Pinsa while PINSA_PRODUCTION is false) has a row but no reference
  return REFERENCE_PIZZAS.get(recipeId as RecipeId) ?? null;
}

/** Every production Reference, in registration order. */
export function listReferencePizzas(): readonly ReferencePizza[] {
  return [...REFERENCE_PIZZAS.values()].filter((ref) => !isGatedOffRecipeId(ref.recipeId));
}
