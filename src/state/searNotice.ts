/**
 * Cooking Sear (Issue #941): the RESULT's recipe-independent cooking-method notice for Free Cooking
 * (メニュー開発) ORIGINAL cards.
 *
 * Mirrors `./panShapeNotice.ts` and `./executionAdvice.ts` (Anti-Oracle Contract 2.1):
 * - A pure function of the player's own pizza (`pizza.toppings` and `searedLook`) ONLY.
 * - Never reads `discovery` (`ORIGINAL` / `AMBIGUOUS` / `INCOMPLETE_MATCH`), a recipe, a hint,
 *   the Dex, or a Research target, so the three unidentified kinds render byte-identically.
 * - Returns `null` when the pizza contains no searable ingredient (`SEAR_TARGET_INGREDIENT_IDS`),
 *   so pizzas without sausage are completely untouched.
 * - Names no recipe, ingredient, count, or distance; gives an actionable cooking-method clue so
 *   players researching a sear-gated pizza know that sear / cooking method matters alongside
 *   the ingredient ○× feedback.
 */
import { SEAR_TARGET_INGREDIENT_IDS } from "../data/searIngredients";
import { sanitizeToppings } from "../logic/scoringV2/boundary";
import { evaluateSearAmount, SAUSAGE_SEAR_WINDOW } from "../logic/sear/searWindow";
import { getIngredient } from "../data/ingredients";
import type { Recipe } from "../data/recipes";
import { searExperienceEnabled } from "../data/searExperienceGate";
import { countUsedIngredient } from "../logic/scoring";
import type { PizzaState } from "./pizzaState";
import { isRecipeFirstRound, type HasRoundKind } from "./roundKind";
import { t } from "../i18n";

export const SEAR_UNSEARED_NOTICE_JA = t("stateCopy.sear.unseared");
export const SEAR_UNDERSEARED_NOTICE_JA = t("stateCopy.sear.underseared");
export const SEAR_OVERSEARED_NOTICE_JA = t("stateCopy.sear.overseared");
export const SEAR_METHOD_NOTICE_JA = t("stateCopy.sear.method");

/** Pure cooking-method notice for a Free Cooking ORIGINAL pizza, or `null` when no searable ingredient was used. */
export function searNoticeJa(
  pizza: PizzaState | null | undefined,
  searedLook?: Readonly<Record<string, number>>,
): string | null {
  if (!pizza) return null;
  const placed = new Set(sanitizeToppings(pizza.toppings).map((t) => t.ingredientId));
  const usedTarget = SEAR_TARGET_INGREDIENT_IDS.find((id) => placed.has(id));
  if (!usedTarget) return null;

  const look = searedLook ?? pizza.searedLook;
  const amount = look?.[usedTarget];
  if (amount === undefined || !Number.isFinite(amount) || amount <= 0) {
    return SEAR_UNSEARED_NOTICE_JA;
  }
  const verdict = evaluateSearAmount(amount, SAUSAGE_SEAR_WINDOW);
  if (verdict === "UNDERSEARED") return SEAR_UNDERSEARED_NOTICE_JA;
  if (verdict === "OVERSEARED") return SEAR_OVERSEARED_NOTICE_JA;
  return SEAR_METHOD_NOTICE_JA;
}

/** Issue #1375: the order card lines for a sear-gated ingredient outside its window (text in ../i18n/ja/stateCopy.ts). */
export const searNeededHint = (name: string) => t("stateCopy.sear.cardNeeded", { name });
export const searShallowHint = (name: string) => t("stateCopy.sear.cardShallow", { name });
export const searBurntHint = (name: string) => t("stateCopy.sear.cardBurnt", { name });

/** Issue #1375: the line for the first placed ingredient the Completion Gate's sear check would refuse, or `null`. Only a
 *  recipe-first round with the sear experience on is ever told (Lunch Rush / Dinner have no sear gate; Free Cooking never
 *  reveals a target). */
export function searHintJa(
  state: HasRoundKind & { readonly recipe: Recipe; readonly searedLook?: Readonly<Record<string, number>> },
  pizza: PizzaState,
): string | null {
  if (!searExperienceEnabled() || !isRecipeFirstRound(state)) return null;
  for (const req of state.recipe.requiredIngredients) {
    if (!req.searTarget || countUsedIngredient(pizza, req.ingredientId) === 0) continue;
    const amount = state.searedLook?.[req.ingredientId];
    const verdict = evaluateSearAmount(amount, req.searTarget);
    if (verdict === "IN_WINDOW") continue;
    const name = getIngredient(req.ingredientId)?.nameJa ?? t("stateCopy.sear.cardFallbackName");
    if (verdict === "OVERSEARED") return searBurntHint(name);
    return amount === undefined ? searNeededHint(name) : searShallowHint(name);
  }
  return null;
}
