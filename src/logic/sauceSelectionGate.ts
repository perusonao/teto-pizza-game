import { isFreeCookRecipe } from "../data/freeCook";
import { recipeMaterials } from "../data/recipeMaterials";
import type { Recipe } from "../data/recipes";
import type { PizzaState } from "../state/pizzaState";
import type { RoundKind } from "../state/roundKind";

/**
 * 「ソース未選択のまま次の工程へ進める」問題の対象条件（メニュー開発・特別注文のみ）。
 *
 * - 特別注文（`DINNER`）: ラウンドのレシピは実物なので、材料表（`recipeMaterials`）に焼く前のソースがあれば必要。
 *   ターゲット選択ラウンドの汎用レシピ（`free-cook`）にはソースの要求が無いので止めない。
 * - メニュー開発（`FREE_COOK`）: ラウンドのレシピは汎用の `free-cook` で、開発対象の中身は伏せられている。
 *   なので「ソースが必要」はヒントですでに開示された分（`disclosedSauceIds`）だけを根拠にする。
 *   開示前に出すと、ソースの要否というレシピの手がかりを漏らしてしまう。
 * - それ以外（通常注文・ランチラッシュ・練習）は対象外。
 *
 * 警告するのは SAUCE 工程を出ようとした時で、ソースが 1 つも選ばれていない（`sauceIds` も `sauceDeposits` も空）場合だけ。
 * 返すのは必要なソースの材料 id（空にならない）か、警告不要の `null`。
 */
export function missingSauceWarning(input: {
  roundKind: RoundKind;
  recipe: Pick<Recipe, "id" | "requiredIngredients">;
  makingStep: string;
  pizza: Pick<PizzaState, "sauceIds" | "sauceDeposits">;
  disclosedSauceIds?: readonly string[];
}): string[] | null {
  if (input.makingStep !== "SAUCE") return null;
  if (input.pizza.sauceIds.length > 0 || (input.pizza.sauceDeposits?.length ?? 0) > 0) return null;
  let needed: string[];
  if (input.roundKind === "DINNER") {
    if (isFreeCookRecipe(input.recipe)) return null;
    needed = recipeMaterials(input.recipe as Recipe)
      .filter((m) => m.category === "sauce" && m.phase === "PRE_BAKE")
      .map((m) => m.ingredientId);
  } else if (input.roundKind === "FREE_COOK") {
    needed = [...(input.disclosedSauceIds ?? [])];
  } else {
    return null;
  }
  return needed.length > 0 ? needed : null;
}
