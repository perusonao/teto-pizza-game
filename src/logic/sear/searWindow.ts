import { t } from "../../i18n";
/**
 * Cooking Sear (Issue #941): the pure sear stage / window contract.
 *
 * Aligns the five player-facing stages with the existing colour stops (./sausageSear.ts)
 * and look thresholds (./searHold.ts):
 *   - raw      (undefined / 0)     : 生
 *   - light    (0 < amount < 0.30) : ほんのり  -> UNDERSEARED
 *   - golden   (0.30 <= a < 0.62)  : こんがり  -> IN_WINDOW
 *   - deep     (0.62 <= a < 0.90)  : しっかり  -> IN_WINDOW
 *   - charred  (0.90 <= a <= 1.00) : まっくろ  -> OVERSEARED
 *
 * The window is a gate (completion / identity), never a score axis.
 * Scope for #941: salsiccia's sausage only; other recipes and ingredients are untouched.
 */

export type SearStage = "raw" | "light" | "golden" | "deep" | "charred";

export interface SearTarget {
  /** Minimum sear amount (inclusive, 0..1). Unseared or `< min` = UNDERSEARED. */
  readonly min: number;
  /** Maximum sear amount (exclusive, 0..1). `>= max` = OVERSEARED (charred). */
  readonly max: number;
}

export interface SearStageMeta {
  readonly stage: SearStage;
  readonly labelJa: string;
  /** Representative amount for one-tap preset selection (0..1), matching ./sausageSear.ts stops. */
  readonly presetAmount: number;
}

/**
 * Default sear window for salsiccia's sausage: こんがり〜しっかり ([0.30, 0.90)).
 * Below 0.30 (生 / ほんのり) is incomplete (UNDERSEARED); 0.90+ (まっくろ) is burnt (OVERSEARED).
 */
export const SAUSAGE_SEAR_WINDOW: SearTarget = { min: 0.3, max: 0.9 };

export const SEAR_STAGES: readonly SearStageMeta[] = [
  { stage: "raw", labelJa: t("sear.raw"), presetAmount: 0 },
  { stage: "light", labelJa: t("sear.stage.light"), presetAmount: 0.2 },
  { stage: "golden", labelJa: t("sear.stage.golden"), presetAmount: 0.5 },
  { stage: "deep", labelJa: t("sear.stage.well"), presetAmount: 0.75 },
  { stage: "charred", labelJa: t("sear.stage.black"), presetAmount: 1 },
];

export const SEAR_STAGE_LABEL_JA: Readonly<Record<SearStage, string>> = {
  raw: t("sear.raw"),
  light: t("sear.stage.light"),
  golden: t("sear.stage.golden"),
  deep: t("sear.stage.well"),
  charred: t("sear.stage.black"),
};

/** Classifies an optional sear amount (0..1) into the five player-facing stages. */
export function searStageOf(amount: number | undefined): SearStage {
  if (amount === undefined || !Number.isFinite(amount) || amount <= 0) return "raw";
  if (amount < 0.3) return "light";
  if (amount < 0.62) return "golden";
  if (amount < 0.9) return "deep";
  return "charred";
}

export function searStageLabelJa(amount: number | undefined): string {
  return SEAR_STAGE_LABEL_JA[searStageOf(amount)];
}

export type SearVerdict = "UNDERSEARED" | "IN_WINDOW" | "OVERSEARED";

function isValidSearTarget(target: SearTarget): boolean {
  return Number.isFinite(target.min) && Number.isFinite(target.max) && target.min < target.max;
}

/** Evaluates a sear amount against a recipe's window `[min, max)`. */
export function evaluateSearAmount(amount: number | undefined, target: SearTarget): SearVerdict {
  if (amount === undefined || !Number.isFinite(amount) || !isValidSearTarget(target) || amount < target.min) {
    return "UNDERSEARED";
  }
  if (amount >= target.max) return "OVERSEARED";
  return "IN_WINDOW";
}

interface RequirementWithOptionalSear {
  readonly ingredientId: string;
  readonly searTarget?: SearTarget;
}

/** Returns the sear target declared by a recipe for `ingredientId`, or `null` when none is required. */
export function recipeSearTarget(
  recipe: { readonly requiredIngredients: readonly RequirementWithOptionalSear[] } | null | undefined,
  ingredientId: string | null | undefined,
): SearTarget | null {
  if (!recipe || !ingredientId) return null;
  const req = recipe.requiredIngredients.find((r) => r.ingredientId === ingredientId);
  return req?.searTarget ?? null;
}

/** Midpoint of each sear-required ingredient's window, or `undefined` if the recipe has none. */
export function defaultSearLookForRecipe(
  recipe: { readonly requiredIngredients: readonly RequirementWithOptionalSear[] } | null | undefined,
): Readonly<Record<string, number>> | undefined {
  if (!recipe) return undefined;
  let result: Record<string, number> | undefined;
  for (const req of recipe.requiredIngredients) {
    if (!req.searTarget || !isValidSearTarget(req.searTarget)) continue;
    if (!result) result = {};
    result[req.ingredientId] = (req.searTarget.min + req.searTarget.max) / 2;
  }
  return result;
}
